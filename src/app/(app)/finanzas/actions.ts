"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { isDate, todayBogota } from "@/lib/academyMembers";
import { AREAS, isMonthKey } from "@/lib/adminFinance";
import { str } from "@/lib/utils";

/** Acepta "50.000", "19,99", "$59.900". */
function parseAmount(raw: string) {
  let s = raw.replace(/[^\d.,]/g, "");
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  else if (/^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
}

const back = (m: string, q: string) => redirect(`/finanzas?${m ? `m=${m}&` : ""}${q}`);

export async function addEntry(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const m = isMonthKey(str(formData, "m")) ? str(formData, "m") : "";
  const kind = str(formData, "kind") === "ingreso" ? "ingreso" : "gasto";
  const area = AREAS.some((a) => a.id === str(formData, "area")) ? str(formData, "area") : "general";
  const amount = parseAmount(str(formData, "amount"));
  const fee = str(formData, "fee") ? parseAmount(str(formData, "fee")) : 0;
  const date = str(formData, "entry_date");
  if (!Number.isFinite(amount) || amount <= 0) back(m, "error=" + encodeURIComponent("Escribe un valor mayor que cero."));
  if (!Number.isFinite(fee)) back(m, "error=" + encodeURIComponent("La comisión no es un número."));
  const { error } = await supabase.from("admin_finance_entries").insert({
    kind,
    area,
    category: (str(formData, "category") || (kind === "ingreso" ? "Otro ingreso" : "Otro gasto")).slice(0, 60),
    description: str(formData, "description").slice(0, 200) || null,
    amount,
    currency: str(formData, "currency") === "COP" ? "COP" : "USD",
    fee: kind === "ingreso" ? fee : 0,
    channel: str(formData, "channel").slice(0, 40) || null,
    recurring: formData.get("recurring") === "on",
    entry_date: isDate(date) ? date : todayBogota(),
    created_by: user.id,
  });
  revalidatePath("/finanzas");
  back(m, error ? `error=${encodeURIComponent(error.message)}` : "ok=1");
}

export async function deleteEntry(formData: FormData) {
  const { supabase } = await requireAdmin();
  const m = isMonthKey(str(formData, "m")) ? str(formData, "m") : "";
  const { error } = await supabase.from("admin_finance_entries").delete().eq("id", str(formData, "id"));
  revalidatePath("/finanzas");
  back(m, error ? `error=${encodeURIComponent(error.message)}` : "ok=borrado");
}

/** Deja de repetir un gasto o ingreso mensual desde hoy (lo ya contado se queda). */
export async function stopRecurring(formData: FormData) {
  const { supabase } = await requireAdmin();
  const m = isMonthKey(str(formData, "m")) ? str(formData, "m") : "";
  const { error } = await supabase
    .from("admin_finance_entries")
    .update({ ends_on: todayBogota(), updated_at: new Date().toISOString() })
    .eq("id", str(formData, "id"));
  revalidatePath("/finanzas");
  back(m, error ? `error=${encodeURIComponent(error.message)}` : "ok=1");
}
