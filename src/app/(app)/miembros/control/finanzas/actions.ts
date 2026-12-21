"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { CHANNELS } from "@/lib/academyMembers";
import { str } from "@/lib/utils";

const num = (raw: string, max = 1_000_000) => {
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n * 100) / 100, max) : 0;
};

export async function saveFinanceSettings(formData: FormData) {
  const { supabase } = await requireAdmin();
  const fees = Object.fromEntries(
    CHANNELS.map((c) => [c.id, { pct: num(str(formData, `fee_pct_${c.id}`), 100), fixed_usd: num(str(formData, `fee_fixed_${c.id}`), 1000) }]),
  );
  const names = formData.getAll("cost_name").map(String);
  const amounts = formData.getAll("cost_usd").map(String);
  const fixed_costs = names
    .map((name, i) => ({ name: name.trim().slice(0, 60), usd: num(amounts[i] ?? "") }))
    .filter((c) => c.name && c.usd > 0);
  const { error } = await supabase.from("academy_finance_settings").upsert({
    id: 1,
    fees,
    fixed_costs,
    growth_pct: num(str(formData, "growth_pct"), 500),
    churn_pct: num(str(formData, "churn_pct"), 100),
    updated_at: new Date().toISOString(),
  });
  revalidatePath("/miembros/control/finanzas");
  redirect(`/miembros/control/finanzas?${error ? `error=${encodeURIComponent(error.message)}` : "ok=1"}`);
}
