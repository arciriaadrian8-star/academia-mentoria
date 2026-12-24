import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireKit } from "@/lib/auth";
import type { OrderRow } from "@/lib/orders";
import type { ExpenseRow, SpendRow } from "@/lib/finance";
import { PageHeader } from "@/components/PageHeader";
import { FinanceDashboard, type MetaLink } from "./FinanceDashboard";

export const metadata = { title: "Dashboard financiero" };

const COLUMNS = "external_id, country, order_date, status_group, status_raw, department, city, carrier, product, quantity, total, product_cost, ship_cost, return_cost, has_novelty";

export default async function FinancePage() {
  const { supabase, user } = await requireKit();

  const orders: OrderRow[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data } = await supabase.from("cod_orders").select(COLUMNS).eq("user_id", user.id).order("order_date", { ascending: false, nullsFirst: false }).range(from, from + 999);
    for (const r of data ?? []) {
      orders.push({ ...(r as OrderRow), total: Number(r.total ?? 0), product_cost: Number(r.product_cost ?? 0), ship_cost: Number(r.ship_cost ?? 0), return_cost: Number(r.return_cost ?? 0) });
    }
    if ((data ?? []).length < 1000) break;
  }

  const [{ data: s }, { data: e }, { data: m }] = await Promise.all([
    supabase.from("cod_ad_spend").select("day, platform, amount").eq("user_id", user.id).order("day", { ascending: false }).limit(5000),
    supabase.from("cod_expenses").select("id, day, concept, amount").eq("user_id", user.id).order("day", { ascending: false }).limit(2000),
    supabase.from("cod_meta_link").select("ad_account_id, account_name, account_currency, fx_rate, last_sync_at, last_error").eq("user_id", user.id).maybeSingle(),
  ]);
  const spend: SpendRow[] = (s ?? []).map((r) => ({ day: r.day as string, platform: r.platform as string, amount: Number(r.amount ?? 0) }));
  const expenses: ExpenseRow[] = (e ?? []).map((r) => ({ id: r.id as string, day: r.day as string, concept: r.concept as string, amount: Number(r.amount ?? 0) }));

  return (
    <>
      <Link href="/kit" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Kit COD
      </Link>
      <PageHeader
        title="Dashboard financiero"
        description="Tu utilidad real por día, semana y mes: pedidos de Dropi, pauta en Meta y TikTok, y tus gastos del negocio."
      />
      <FinanceDashboard orders={orders} spend={spend} expenses={expenses} meta={(m as MetaLink | null) ?? null} />
    </>
  );
}
