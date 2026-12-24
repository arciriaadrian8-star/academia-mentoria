"use server";

import { revalidatePath } from "next/cache";
import { requireKit } from "@/lib/auth";
import { COUNTRIES } from "@/lib/kit";
import { STATUS_GROUPS, type OrderRow } from "@/lib/orders";

const MISSING = "El Centro de pedidos aún no está activado. Avísale a tu mentor.";
const isMissingTable = (e: { code?: string; message?: string } | null) =>
  Boolean(e && (e.code === "42P01" || e.code === "PGRST205" || /cod_orders|cod_ad_spend/.test(e.message ?? "")));

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const money = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n * 100) / 100, 999_999_999_999) : 0;
};

/** Guarda (o actualiza) un lote de pedidos. Solo datos sin información personal. */
export async function saveOrders(rows: OrderRow[]): Promise<{ saved: number; error?: string }> {
  const { supabase, user } = await requireKit();
  if (!Array.isArray(rows) || rows.length === 0) return { saved: 0 };
  if (rows.length > 1000) return { saved: 0, error: "Lote demasiado grande." };

  const clean = rows
    .filter((r) => r && typeof r.external_id === "string" && STATUS_GROUPS.includes(r.status_group))
    .map((r) => ({
      user_id: user.id,
      external_id: r.external_id.slice(0, 120),
      country: COUNTRIES.includes(r.country as (typeof COUNTRIES)[number]) ? r.country : "Colombia",
      order_date: typeof r.order_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.order_date) ? r.order_date : null,
      status_group: r.status_group,
      status_raw: text(r.status_raw, 120),
      department: text(r.department, 80),
      city: text(r.city, 80),
      carrier: text(r.carrier, 80),
      product: text(r.product, 200),
      quantity: Number.isInteger(r.quantity) && (r.quantity as number) >= 0 ? Math.min(r.quantity as number, 100000) : null,
      total: money(r.total),
      product_cost: money(r.product_cost),
      ship_cost: money(r.ship_cost),
      return_cost: money(r.return_cost),
      has_novelty: Boolean(r.has_novelty),
      imported_at: new Date().toISOString(),
    }));

  const { error } = await supabase.from("cod_orders").upsert(clean, { onConflict: "user_id,external_id" });
  if (error) return { saved: 0, error: isMissingTable(error) ? MISSING : `No se pudieron guardar los pedidos: ${error.message}` };
  return { saved: clean.length };
}

export async function finishImport() {
  revalidatePath("/kit/pedidos");
}

/** Registra el gasto en publicidad de un día o de un rango (se reparte por igual entre los días). */
export async function saveSpend(from: string, to: string, amount: number): Promise<{ error?: string }> {
  const { supabase, user } = await requireKit();
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(from) || !iso.test(to || from)) return { error: "Elige las fechas." };
  const start = new Date(`${from}T12:00:00Z`);
  const end = new Date(`${to || from}T12:00:00Z`);
  if (end < start) return { error: "La fecha final va después de la inicial." };
  const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  if (days > 366) return { error: "Registra máximo un año a la vez." };
  const total = Number(amount);
  if (!Number.isFinite(total) || total < 0) return { error: "Escribe cuánto gastaste." };

  const perDay = Math.round((total / days) * 100) / 100;
  const rows = Array.from({ length: days }, (_, i) => ({
    user_id: user.id,
    day: new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10),
    amount: perDay,
  }));
  const { error } = await supabase.from("cod_ad_spend").upsert(rows, { onConflict: "user_id,day,platform" });
  if (error) return { error: isMissingTable(error) ? MISSING : `No se pudo guardar el gasto: ${error.message}` };
  revalidatePath("/kit/pedidos");
  return {};
}

export async function deleteSpend(from: string, to: string) {
  const { supabase, user } = await requireKit();
  await supabase.from("cod_ad_spend").delete().eq("user_id", user.id).eq("platform", "manual").gte("day", from).lte("day", to || from);
  revalidatePath("/kit/pedidos");
}

/** Borra todos los pedidos guardados del alumno (para empezar de cero). */
export async function deleteAllOrders() {
  const { supabase, user } = await requireKit();
  await supabase.from("cod_orders").delete().eq("user_id", user.id);
  revalidatePath("/kit/pedidos");
}
