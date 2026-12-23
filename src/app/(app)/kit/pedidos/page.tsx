import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireKit } from "@/lib/auth";
import type { OrderRow } from "@/lib/orders";
import { PageHeader } from "@/components/PageHeader";
import { OrdersCenter, type RadarData, type SpendDay } from "./OrdersCenter";

const COLUMNS = "external_id, country, order_date, status_group, status_raw, department, city, carrier, product, quantity, total, product_cost, ship_cost, return_cost, has_novelty";
const MAX_ROWS = 20000;

export default async function OrdersPage() {
  const { supabase, user } = await requireKit();

  const orders: OrderRow[] = [];
  let missing = false;
  // Supabase devuelve máximo 1000 filas por consulta: se piden por páginas.
  for (let from = 0; from < MAX_ROWS; from += 1000) {
    const { data, error } = await supabase
      .from("cod_orders")
      .select(COLUMNS)
      .eq("user_id", user.id)
      .order("order_date", { ascending: false, nullsFirst: false })
      .range(from, from + 999);
    if (error) {
      missing = true;
      break;
    }
    for (const r of data ?? []) {
      orders.push({
        ...(r as OrderRow),
        total: Number(r.total ?? 0),
        product_cost: Number(r.product_cost ?? 0),
        ship_cost: Number(r.ship_cost ?? 0),
        return_cost: Number(r.return_cost ?? 0),
      });
    }
    if ((data ?? []).length < 1000) break;
  }

  let spend: SpendDay[] = [];
  let radar: RadarData | null = null;
  if (!missing) {
    const { data: s } = await supabase.from("cod_ad_spend").select("day, amount").eq("user_id", user.id).order("day", { ascending: false }).limit(3000);
    // Un día puede tener gasto de varias plataformas (manual, Meta, TikTok): se suma por día.
    const byDay = new Map<string, number>();
    for (const r of s ?? []) byDay.set(r.day as string, (byDay.get(r.day as string) ?? 0) + Number(r.amount ?? 0));
    spend = [...byDay].map(([day, amount]) => ({ day, amount }));

    // Radar del país donde más vende el alumno (o de todos si aún no tiene pedidos).
    const counts = new Map<string, number>();
    for (const o of orders) counts.set(o.country, (counts.get(o.country) ?? 0) + 1);
    const country = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const { data: r, error } = await supabase.rpc("community_radar", { p_country: country, p_days: 30 });
    radar = error ? null : { ...(r as Omit<RadarData, "country">), country };
  }

  return (
    <>
      <Link href="/kit" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Kit COD
      </Link>
      <PageHeader
        title="Centro de pedidos"
        description="Sube el reporte de pedidos de Dropi y mira tu utilidad real, qué ciudades y transportadoras te entregan, y qué pedidos salvar hoy por WhatsApp."
      />
      <OrdersCenter orders={orders} spend={spend} radar={radar} missing={missing} />
    </>
  );
}
