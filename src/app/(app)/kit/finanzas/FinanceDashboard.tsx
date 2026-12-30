"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, CircleDollarSign, Megaphone, PackageCheck, Percent, Receipt, RotateCcw, TrendingDown, TrendingUp, Truck, Upload, Wallet, XCircle } from "lucide-react";
import { moneyFormatter } from "@/lib/kit";
import { COUNTRY_CODES, groupBy, type OrderRow } from "@/lib/orders";
import { PERIODS, PLATFORM_LABEL, bucketLabel, bucketOf, finance, inRange, matches, periodRange, type ExpenseRow, type Filters, type Finance, type Grain, type PeriodId, type SpendRow } from "@/lib/finance";
import { cn } from "@/lib/utils";
import { ScenarioDashboard } from "./ScenarioDashboard";
import { ExpensesPanel, MetaPanel, SpendPanel } from "./Panels";

export type MetaLink = { ad_account_id: string; account_name: string | null; account_currency: string | null; fx_rate: number; last_sync_at: string | null; last_error: string | null };
type Money = (n: number) => string;

const pct = (n: number) => (Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : "—");
const COUNTRY_KEY = "pedidos-pais";

function Kpi({ label, value, sub, tone = "zinc", icon: Icon, hint }: { label: string; value: string; sub?: string; tone?: "green" | "red" | "amber" | "blue" | "zinc" | "violet"; icon: typeof Wallet; hint?: string }) {
  const tones = {
    green: "border-l-emerald-500 text-emerald-600",
    red: "border-l-red-500 text-red-600",
    amber: "border-l-amber-500 text-amber-600",
    blue: "border-l-blue-500 text-blue-600",
    violet: "border-l-violet-500 text-violet-600",
    zinc: "border-l-zinc-300 text-zinc-900",
  };
  return (
    <div className={cn("card border-l-4 p-4", tones[tone].split(" ")[0])} title={hint}>
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
        {label}
        <Icon className={cn("size-4", tones[tone].split(" ")[1])} />
      </div>
      <p className={cn("mt-2 text-2xl font-bold tabular-nums", tones[tone].split(" ")[1])}>{value}</p>
      {sub && <p className="mt-1 text-xs text-zinc-500">{sub}</p>}
    </div>
  );
}

function NetHero({ f, money, filtered }: { f: Finance; money: Money; filtered: boolean }) {
  const positive = f.net >= 0;
  return (
    <div className={cn("card overflow-hidden p-0 text-white", positive ? "bg-gradient-to-br from-emerald-600 to-teal-700" : "bg-gradient-to-br from-red-600 to-rose-700")}>
      <div className="grid gap-4 p-5 sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-white/80">{filtered ? "Utilidad antes de pauta y gastos" : "Utilidad neta real"}</p>
          <p className="mt-1 text-4xl font-bold tabular-nums">{money(filtered ? f.beforeAds : f.net)}</p>
          <p className="mt-1 text-xs text-white/80">
            {filtered ? "Con filtros activos la pauta y los gastos (que son de toda la tienda) no se restan." : "Ganancia de entregados − devoluciones − pauta − gastos."}
          </p>
        </div>
        <div><p className="text-xs text-white/80">Ventas entregadas</p><p className="text-lg font-semibold tabular-nums">{money(f.revenue)}</p></div>
        <div><p className="text-xs text-white/80">Margen neto</p><p className="text-lg font-semibold tabular-nums">{pct(f.revenue > 0 ? (filtered ? f.beforeAds : f.net) / f.revenue : NaN)}</p></div>
        <div>
          <p className="text-xs text-white/80">Proyección al cerrar en tránsito</p>
          <p className="text-lg font-semibold tabular-nums">{filtered ? "—" : money(f.projectedNet)}</p>
        </div>
      </div>
    </div>
  );
}

function Chart({ rows, money }: { rows: { key: string; label: string; f: Finance }[]; money: Money }) {
  const data = [...rows].reverse().slice(-31);
  if (data.length < 2) return null;
  const max = Math.max(1, ...data.map((r) => Math.abs(r.f.net)), ...data.map((r) => r.f.adSpend));
  const H = 160, mid = H / 2, w = 100 / data.length;
  return (
    <section className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Utilidad neta vs pauta</h2>
        <div className="flex gap-3 text-xs text-zinc-500">
          <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-emerald-500" /> Utilidad</span>
          <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-red-500" /> Pérdida</span>
          <span className="flex items-center gap-1"><i className="h-0.5 w-3 bg-blue-500" /> Pauta</span>
        </div>
      </div>
      <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="h-44 w-full">
        <line x1="0" x2="100" y1={mid} y2={mid} stroke="#e4e4e7" strokeWidth="0.3" />
        {data.map((r, i) => {
          const h = (Math.abs(r.f.net) / max) * (mid - 4);
          return (
            <rect key={r.key} x={i * w + w * 0.15} width={w * 0.7} y={r.f.net >= 0 ? mid - h : mid} height={Math.max(h, 0.4)} className={r.f.net >= 0 ? "fill-emerald-500" : "fill-red-500"}>
              <title>{`${r.label}: utilidad ${money(r.f.net)} · pauta ${money(r.f.adSpend)}`}</title>
            </rect>
          );
        })}
        <polyline fill="none" stroke="#3b82f6" strokeWidth="0.6" vectorEffect="non-scaling-stroke" points={data.map((r, i) => `${i * w + w / 2},${mid - (r.f.adSpend / max) * (mid - 4)}`).join(" ")} />
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-zinc-400"><span>{data[0].label}</span><span>{data[data.length - 1].label}</span></div>
    </section>
  );
}

export function FinanceDashboard({ orders, spend, expenses, meta }: { orders: OrderRow[]; spend: SpendRow[]; expenses: ExpenseRow[]; meta: MetaLink | null }) {
  const [country, setCountry] = useState("Colombia");
  const [period, setPeriod] = useState<PeriodId>("mes");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [grain, setGrain] = useState<Grain>("dia");
  const [view, setView] = useState<"real" | "suposicion">("real");
  const [filters, setFilters] = useState<Filters>({ city: "", carrier: "", product: "" });

  useEffect(() => {
    try { const c = localStorage.getItem(COUNTRY_KEY); if (c) setCountry(c); } catch { /* sin almacenamiento */ }
  }, []);
  const changeCountry = (c: string) => { setCountry(c); try { localStorage.setItem(COUNTRY_KEY, c); } catch { /* */ } };

  const currency = COUNTRY_CODES.find((c) => c.country === country)?.currency ?? "COP";
  const money = useMemo(() => moneyFormatter(currency), [currency]);
  const range = periodRange(period, custom);
  const filtered = Boolean(filters.city || filters.carrier || filters.product);

  const options = useMemo(() => ({
    city: groupBy(orders, "city").sort((a, b) => b.orders - a.orders).map((g) => g.name),
    carrier: groupBy(orders, "carrier").sort((a, b) => b.orders - a.orders).map((g) => g.name),
    product: groupBy(orders, "product").sort((a, b) => b.orders - a.orders).map((g) => g.name),
  }), [orders]);

  const { total, rows, days, spendByPlatform, periodExpenses } = useMemo(() => {
    const os = orders.filter((o) => inRange(o.order_date, range) && matches(o, filters));
    const sp = spend.filter((s) => inRange(s.day, range));
    const ex = expenses.filter((e) => inRange(e.day, range));
    const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);
    const adSpend = filtered ? 0 : sum(sp, (s) => s.amount);
    const exp = filtered ? 0 : sum(ex, (e) => e.amount);

    const buckets = (by: Grain) => {
      const keys = new Set<string>();
      os.forEach((o) => keys.add(bucketOf(o.order_date!, by)));
      if (!filtered) { sp.forEach((s) => keys.add(bucketOf(s.day, by))); ex.forEach((e) => keys.add(bucketOf(e.day, by))); }
      return [...keys].sort().reverse().map((key) => {
        const bo = os.filter((o) => bucketOf(o.order_date!, by) === key);
        const bs = filtered ? 0 : sum(sp.filter((s) => bucketOf(s.day, by) === key), (s) => s.amount);
        const be = filtered ? 0 : sum(ex.filter((e) => bucketOf(e.day, by) === key), (e) => e.amount);
        return { key, label: bucketLabel(key, by), f: finance(bo, bs, be) };
      });
    };
    const rows = buckets(grain);
    const days = grain === "dia" ? rows : buckets("dia");
    const byPlat = new Map<string, number>();
    sp.forEach((s) => byPlat.set(s.platform, (byPlat.get(s.platform) ?? 0) + s.amount));
    return { total: finance(os, adSpend, exp), rows, days, spendByPlatform: [...byPlat], periodExpenses: ex };
  }, [orders, spend, expenses, range.from, range.to, filters, grain, filtered]); // eslint-disable-line react-hooks/exhaustive-deps

  const f = total;
  const showDay = (key: string) => {
    if (grain !== "dia") return;
    setCustom({ from: key, to: key });
    setPeriod("custom");
  };

  return (
    <div className="space-y-5">
      {orders.length === 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-amber-200 bg-amber-50 p-4 text-sm">
          <p className="flex items-center gap-2"><Upload className="size-4 text-amber-600" /> Aún no has subido pedidos. Descarga el reporte de órdenes de Dropi y súbelo en el Centro de pedidos.</p>
          <Link href="/kit/pedidos" className="btn btn-primary btn-sm">Subir reporte de Dropi</Link>
        </div>
      )}

      <div className="flex w-full rounded-xl border border-zinc-200 bg-white p-1 text-sm sm:w-fit" role="tablist">
        {([["real", "Real"], ["suposicion", "Suposición"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={cn("flex-1 rounded-lg px-5 py-1.5 font-medium sm:flex-none", view === id ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-50")}>
            {label}
          </button>
        ))}
      </div>

      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays className="size-4 text-zinc-400" />
          {PERIODS.map((p) => (
            <button key={p.id} type="button" onClick={() => setPeriod(p.id)} className={cn("rounded-lg border px-2.5 py-1 text-xs font-medium", period === p.id ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 hover:bg-zinc-50")}>
              {p.label}
            </button>
          ))}
          <select value={country} onChange={(e) => changeCountry(e.target.value)} className="input ml-auto w-auto py-1 text-xs">
            {COUNTRY_CODES.map((c) => <option key={c.country} value={c.country}>{c.country} ({c.currency})</option>)}
          </select>
        </div>
        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="input w-auto py-1 text-xs" />
            <span>→</span>
            <input type="date" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="input w-auto py-1 text-xs" />
          </div>
        )}
        <p className="text-xs text-zinc-400">Mostrando: {range.from ?? "inicio"} → {range.to ?? "hoy"} · por fecha del pedido</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["city", "carrier", "product"] as const).map((k) => (
            <select key={k} value={filters[k]} onChange={(e) => setFilters({ ...filters, [k]: e.target.value })} className="input py-1.5 text-sm">
              <option value="">{k === "city" ? "Todas las ciudades" : k === "carrier" ? "Todas las transportadoras" : "Todos los productos"}</option>
              {options[k].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          ))}
        </div>
      </section>

      {view === "suposicion" ? (
        <ScenarioDashboard key={country} days={days} grain={grain} setGrain={setGrain} country={country} money={money} filtered={filtered} />
      ) : (
      <>
      <NetHero f={f} money={money} filtered={filtered} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Ganancia entregados" value={money(f.deliveredProfit)} sub={`${f.delivered} pedidos entregados`} tone="green" icon={TrendingUp} hint="Ventas entregadas − costo del producto − flete" />
        <Kpi label="Pérdida por devolución" value={money(f.returns ? -f.returns : 0)} sub={`${f.returned} devoluciones`} tone="red" icon={TrendingDown} hint="Flete de devolución pagado" />
        <Kpi label="Pendiente por entregar" value={money(f.pendingProfit)} sub={`${f.pending} pedidos en camino · ${money(f.pendingValue)} por recaudar`} tone="amber" icon={Truck} hint="Ganancia potencial de los pedidos en tránsito o con novedad" />
        <Kpi label="Pauta publicitaria" value={money(f.adSpend)} sub={spendByPlatform.length ? spendByPlatform.map(([p, a]) => `${PLATFORM_LABEL[p] ?? p} ${money(a)}`).join(" · ") : "Sin pauta registrada"} tone="blue" icon={Megaphone} />
        <Kpi label="Gastos del negocio" value={money(f.expenses)} sub={`${periodExpenses.length} gastos en el periodo`} tone="violet" icon={Receipt} />
        <Kpi label="Total despachados" value={String(f.shipped)} sub={`${f.delivered} entregados · ${f.returned} devueltos · ${f.pending} en tránsito`} icon={PackageCheck} />
        <Kpi label="Efectividad de entrega" value={pct(f.deliveryRate)} sub="Sobre pedidos ya resueltos" tone={f.deliveryRate >= 0.75 ? "green" : "amber"} icon={Percent} />
        <Kpi label="% Devolución" value={pct(f.returnRate)} sub={`${f.returned} de ${f.delivered + f.returned} resueltos`} tone="red" icon={RotateCcw} />
        <Kpi label="Tasa de cancelación" value={pct(f.cancelRate)} sub={`${f.cancelled} cancelados de ${f.generated}`} tone="red" icon={XCircle} />
        <Kpi label="CPA por pedido" value={money(f.cpaOrders)} sub="Pauta ÷ pedidos generados" tone="blue" icon={CircleDollarSign} />
        <Kpi label="CPA real (entregado)" value={money(f.cpaReal)} sub={`Máximo que puedes pagar: ${money(f.maxCpaReal)}`} tone={f.cpaReal > f.maxCpaReal ? "red" : "blue"} icon={AlertTriangle} />
        <Kpi label="ROAS real" value={Number.isFinite(f.roasReal) ? `${f.roasReal.toFixed(2)}x` : "—"} sub={`Pauta = ${pct(f.adShareSales)} de las ventas entregadas`} tone="blue" icon={Wallet} />
      </div>

      <Chart rows={rows} money={money} />

      <section className="card overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <h2 className="font-semibold">Detalle por {grain === "dia" ? "día" : grain === "semana" ? "semana" : "mes"}</h2>
          <div className="flex rounded-lg border border-zinc-200 p-0.5 text-xs">
            {(["dia", "semana", "mes"] as const).map((g) => (
              <button key={g} type="button" onClick={() => setGrain(g)} className={cn("rounded-md px-3 py-1 font-medium", grain === g ? "bg-zinc-900 text-white" : "text-zinc-600")}>
                {g === "dia" ? "Diario" : g === "semana" ? "Semanal" : "Mensual"}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-zinc-50 text-left text-[11px] uppercase tracking-wide text-zinc-500">
              <tr>
                {["Fecha", "Pedidos", "Entregados", "Devueltos", "En camino", "Ventas entregadas", "Ganancia entregados", "Devoluciones", "Pauta", "Gastos", "Utilidad neta", "Efectividad"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 tabular-nums">
              {rows.length === 0 && <tr><td colSpan={12} className="px-3 py-6 text-center text-zinc-400">Sin datos en este periodo.</td></tr>}
              {rows.map(({ key, label, f: r }) => (
                <tr key={key} onClick={() => showDay(key)} className={cn(grain === "dia" && "cursor-pointer hover:bg-zinc-50")}>
                  <td className="whitespace-nowrap px-3 py-2 font-medium">{label}</td>
                  <td className="px-3 py-2">{r.generated}</td>
                  <td className="px-3 py-2 text-emerald-600">{r.delivered}</td>
                  <td className="px-3 py-2 text-red-600">{r.returned}</td>
                  <td className="px-3 py-2 text-amber-600">{r.pending}</td>
                  <td className="px-3 py-2">{money(r.revenue)}</td>
                  <td className="px-3 py-2 text-emerald-600">{money(r.deliveredProfit)}</td>
                  <td className="px-3 py-2 text-red-600">{money(r.returns ? -r.returns : 0)}</td>
                  <td className="px-3 py-2 text-blue-600">{money(r.adSpend)}</td>
                  <td className="px-3 py-2 text-violet-600">{money(r.expenses)}</td>
                  <td className={cn("px-3 py-2 font-semibold", r.net >= 0 ? "text-emerald-700" : "text-red-600")}>{money(filtered ? r.beforeAds : r.net)}</td>
                  <td className="px-3 py-2">{pct(r.deliveryRate)}</td>
                </tr>
              ))}
            </tbody>
            {rows.length > 1 && (
              <tfoot className="bg-zinc-50 font-semibold tabular-nums">
                <tr>
                  <td className="px-3 py-2">Total</td><td className="px-3 py-2">{f.generated}</td><td className="px-3 py-2">{f.delivered}</td><td className="px-3 py-2">{f.returned}</td><td className="px-3 py-2">{f.pending}</td>
                  <td className="px-3 py-2">{money(f.revenue)}</td><td className="px-3 py-2">{money(f.deliveredProfit)}</td><td className="px-3 py-2">{money(f.returns ? -f.returns : 0)}</td><td className="px-3 py-2">{money(f.adSpend)}</td>
                  <td className="px-3 py-2">{money(f.expenses)}</td><td className={cn("px-3 py-2", f.net >= 0 ? "text-emerald-700" : "text-red-600")}>{money(filtered ? f.beforeAds : f.net)}</td><td className="px-3 py-2">{pct(f.deliveryRate)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        {grain === "dia" && rows.length > 0 && <p className="px-4 pb-3 text-xs text-zinc-400">Toca un día para ver solo esa fecha.</p>}
      </section>

      </>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <MetaPanel meta={meta} />
        <SpendPanel spend={spend} money={money} />
        <ExpensesPanel expenses={expenses} money={money} />
      </div>
    </div>
  );
}
