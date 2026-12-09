"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { COUNTRIES } from "@/lib/kit";
import { safeUrl, str, strOrNull } from "@/lib/utils";
import { parseWinningImport } from "@/lib/winningImport";

const country = (raw: string) => (COUNTRIES.includes(raw as (typeof COUNTRIES)[number]) ? raw : "Colombia");
const money = (raw: string | null) => {
  if (!raw) return null;
  const n = Number(raw.replace(/[^\d.,]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};
const int = (raw: string | null, max: number) => {
  if (!raw) return null;
  const n = parseInt(raw.replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : null;
};
const TRENDS = ["subiendo", "estable", "bajando"];
const SOURCES = ["manual", "dropkiller", "dropi", "hoja"];

function refresh(dropId?: string) {
  revalidatePath("/kit/ganadores");
  revalidatePath("/kit/ganadores/admin");
  if (dropId) revalidatePath(`/kit/ganadores/admin/${dropId}`);
}

export async function createDrop(formData: FormData) {
  const { supabase } = await requireStaff();
  const title = str(formData, "title") || `Semana del ${new Date().toLocaleDateString("es", { day: "numeric", month: "long" })}`;
  const { data, error } = await supabase
    .from("winning_drops")
    .insert({ title: title.slice(0, 120), country: country(str(formData, "country")), notes: strOrNull(formData, "notes")?.slice(0, 2000) ?? null })
    .select("id")
    .single();
  if (error) throw new Error(`No se pudo crear la tanda: ${error.message}`);
  refresh();
  redirect(`/kit/ganadores/admin/${data.id}`);
}

export async function updateDrop(formData: FormData) {
  const { supabase } = await requireStaff();
  const id = str(formData, "id");
  await supabase
    .from("winning_drops")
    .update({ title: str(formData, "title").slice(0, 120) || "Productos de la semana", country: country(str(formData, "country")), notes: strOrNull(formData, "notes")?.slice(0, 2000) ?? null })
    .eq("id", id);
  refresh(id);
}

export async function setPublished(formData: FormData) {
  const { supabase } = await requireStaff();
  const id = str(formData, "id");
  const published = str(formData, "published") === "1";
  await supabase.from("winning_drops").update({ published, published_at: published ? new Date().toISOString() : null }).eq("id", id);
  refresh(id);
}

export async function deleteDrop(formData: FormData) {
  const { supabase } = await requireStaff();
  const id = str(formData, "id");
  const { data: products } = await supabase.from("winning_products").select("image_path").eq("drop_id", id);
  const paths = (products ?? []).map((p) => p.image_path).filter((p): p is string => Boolean(p));
  if (paths.length) await supabase.storage.from("winning-products").remove(paths);
  await supabase.from("winning_drops").delete().eq("id", id);
  refresh();
  redirect("/kit/ganadores/admin");
}

function productFields(formData: FormData) {
  const trend = str(formData, "trend");
  return {
    name: str(formData, "name").slice(0, 120),
    position: int(strOrNull(formData, "position"), 999) ?? 0,
    image_url: safeUrl(strOrNull(formData, "image_url"))?.slice(0, 600) ?? null,
    image_path: strOrNull(formData, "image_path")?.slice(0, 300) ?? null,
    category: strOrNull(formData, "category")?.slice(0, 60) ?? null,
    country: strOrNull(formData, "country") ? country(str(formData, "country")) : null,
    supplier_cost: money(strOrNull(formData, "supplier_cost")),
    suggested_price: money(strOrNull(formData, "suggested_price")),
    compare_price: money(strOrNull(formData, "compare_price")),
    est_sales: strOrNull(formData, "est_sales")?.slice(0, 80) ?? null,
    active_ads: int(strOrNull(formData, "active_ads"), 1000000),
    days_running: int(strOrNull(formData, "days_running"), 10000),
    trend: TRENDS.includes(trend) ? trend : null,
    supplier_url: safeUrl(strOrNull(formData, "supplier_url"))?.slice(0, 600) ?? null,
    reference_url: safeUrl(strOrNull(formData, "reference_url"))?.slice(0, 600) ?? null,
    mentor_notes: strOrNull(formData, "mentor_notes")?.slice(0, 3000) ?? null,
  };
}

export async function saveProduct(formData: FormData) {
  const { supabase } = await requireStaff();
  const dropId = str(formData, "drop_id");
  const id = strOrNull(formData, "id");
  const fields = productFields(formData);
  if (fields.name.length < 2) return;
  if (id) {
    const { data: before } = await supabase.from("winning_products").select("image_path").eq("id", id).maybeSingle();
    await supabase.from("winning_products").update(fields).eq("id", id);
    if (before?.image_path && before.image_path !== fields.image_path) await supabase.storage.from("winning-products").remove([before.image_path]);
  } else {
    const { count } = await supabase.from("winning_products").select("id", { count: "exact", head: true }).eq("drop_id", dropId);
    await supabase.from("winning_products").insert({ ...fields, drop_id: dropId, position: fields.position || (count ?? 0) + 1 });
  }
  refresh(dropId);
}

/**
 * «Importar»: filas copiadas o exportadas de DropKiller, Dropi o una hoja de cálculo.
 * Reconoce las columnas por su nombre; sin encabezados usa Nombre | costo | precio | url.
 */
export async function bulkAdd(formData: FormData) {
  const { supabase } = await requireStaff();
  const dropId = str(formData, "drop_id");
  const source = SOURCES.includes(str(formData, "source")) ? str(formData, "source") : "manual";
  const { count } = await supabase.from("winning_products").select("id", { count: "exact", head: true }).eq("drop_id", dropId);
  const { products } = parseWinningImport(str(formData, "lines"), 50);
  const rows = products.map((p, i) => ({
    ...p,
    drop_id: dropId,
    position: (count ?? 0) + i + 1,
    source,
    est_sales: p.units_sold ? `${p.units_sold.toLocaleString("es")} ventas` : null,
  }));
  if (rows.length) {
    const { error } = await supabase.from("winning_products").insert(rows);
    if (error) throw new Error(`No se pudieron importar los productos: ${error.message}`);
  }
  refresh(dropId);
}

export async function deleteProduct(formData: FormData) {
  const { supabase } = await requireStaff();
  const id = str(formData, "id");
  const dropId = str(formData, "drop_id");
  const { data } = await supabase.from("winning_products").select("image_path").eq("id", id).maybeSingle();
  if (data?.image_path) await supabase.storage.from("winning-products").remove([data.image_path]);
  await supabase.from("winning_products").delete().eq("id", id);
  refresh(dropId);
}

export type StrategyState = { error?: string; ok?: string } | null;

/** Pide a la IA la estrategia de toda la tanda (o de un producto con product_id). */
export async function generateStrategies(_prev: StrategyState, formData: FormData): Promise<StrategyState> {
  const { supabase } = await requireStaff();
  const dropId = str(formData, "drop_id");
  const productId = strOrNull(formData, "product_id");
  const { data, error } = await supabase.functions.invoke("estrategia-producto", { body: productId ? { id: productId } : { drop_id: dropId } });
  refresh(dropId);
  if (error) {
    let message = "No se pudo conectar con la IA. Revisa que la función estrategia-producto esté desplegada.";
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      const body = await ctx.json().catch(() => null);
      if (typeof body?.error === "string") message = body.error;
    }
    return { error: message };
  }
  const count = Number((data as { count?: number } | null)?.count ?? 0);
  return { ok: count ? `Generando ${count} ${count === 1 ? "estrategia" : "estrategias"}… tarda menos de 1 minuto.` : "Todos los productos ya tienen estrategia." };
}
