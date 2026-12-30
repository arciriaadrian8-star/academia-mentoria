/** Dashboard financiero: periodos, agrupación diaria/semanal/mensual y utilidad neta real. Lógica pura. */
import { daysAgo, normalizeText, summarize, type OrderRow } from "@/lib/orders";

export type SpendRow = { day: string; platform: string; amount: number };
export type ExpenseRow = { id: string; day: string; concept: string; amount: number };
export type Grain = "dia" | "semana" | "mes";

export const PLATFORM_LABEL: Record<string, string> = { manual: "Registrado a mano", meta: "Meta", tiktok: "TikTok", otros: "Otros" };

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const PERIODS = [
  { id: "hoy", label: "Hoy" },
  { id: "ayer", label: "Ayer" },
  { id: "7", label: "7 días" },
  { id: "mes", label: "Este mes" },
  { id: "mes-anterior", label: "Mes anterior" },
  { id: "30", label: "30 días" },
  { id: "90", label: "90 días" },
  { id: "total", label: "Total" },
  { id: "custom", label: "Personalizado" },
] as const;
export type PeriodId = (typeof PERIODS)[number]["id"];

/** Rango [desde, hasta] en YYYY-MM-DD; null = sin límite. */
export function periodRange(id: PeriodId, custom: { from: string; to: string }): { from: string | null; to: string | null } {
  const now = new Date();
  switch (id) {
    case "hoy": return { from: daysAgo(0), to: daysAgo(0) };
    case "ayer": return { from: daysAgo(1), to: daysAgo(1) };
    case "7": return { from: daysAgo(6), to: daysAgo(0) };
    case "30": return { from: daysAgo(29), to: daysAgo(0) };
    case "90": return { from: daysAgo(89), to: daysAgo(0) };
    case "mes": return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: daysAgo(0) };
    case "mes-anterior": return { from: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: iso(new Date(now.getFullYear(), now.getMonth(), 0)) };
    case "custom": return { from: custom.from || null, to: custom.to || null };
    default: return { from: null, to: null };
  }
}

export const inRange = (day: string | null, r: { from: string | null; to: string | null }) =>
  !!day && (!r.from || day >= r.from) && (!r.to || day <= r.to);

/** Clave del grupo: el día, el lunes de la semana o el mes. */
export function bucketOf(day: string, grain: Grain) {
  if (grain === "dia") return day;
  if (grain === "mes") return day.slice(0, 7);
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function bucketLabel(key: string, grain: Grain) {
  if (grain === "mes") { const [y, m] = key.split("-"); return `${MONTHS[Number(m) - 1]} ${y}`; }
  const d = new Date(`${key}T12:00:00`);
  const f = (x: Date) => `${x.getDate()} ${MONTHS[x.getMonth()]}`;
  if (grain === "dia") return `${["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][d.getDay()]} ${f(d)}`;
  const end = new Date(d); end.setDate(d.getDate() + 6);
  return `${f(d)} – ${f(end)}`;
}

export type Filters = { city: string; carrier: string; product: string };
export const matches = (o: OrderRow, f: Filters) =>
  (!f.city || normalizeText(o.city ?? "") === normalizeText(f.city)) &&
  (!f.carrier || normalizeText(o.carrier ?? "") === normalizeText(f.carrier)) &&
  (!f.product || normalizeText(o.product ?? "") === normalizeText(f.product));

/** Todos los números del tablero para un grupo de pedidos + su pauta y gastos. */
export function finance(orders: OrderRow[], adSpend: number, expenses: number) {
  const t = summarize(orders, adSpend);
  const pendingOrders = orders.filter((o) => o.status_group === "en_camino" || o.status_group === "novedad");
  const pendingValue = pendingOrders.reduce((s, o) => s + o.total, 0);
  const pendingProfit = pendingOrders.reduce((s, o) => s + o.total - o.product_cost - o.ship_cost, 0);
  const deliveredProfit = t.revenue - t.productCost - t.shipping;
  const net = t.beforeAds - adSpend - expenses;
  const resolved = t.delivered + t.returned;
  return {
    ...t,
    expenses,
    deliveredProfit,
    pendingValue,
    pendingProfit,
    net,
    projectedNet: t.projected - expenses,
    returnRate: resolved > 0 ? t.returned / resolved : NaN,
    cpaOrders: t.generated > 0 && adSpend > 0 ? adSpend / t.generated : NaN,
    adShareSales: t.revenue > 0 ? adSpend / t.revenue : NaN,
  };
}
export type Finance = ReturnType<typeof finance>;

export type Scenario = { deliveryPct: number; cancelPct: number; returnCost: number };

/**
 * Cómo cierra un día si los pedidos aún abiertos se comportan según el escenario.
 * Lo ya entregado, devuelto o cancelado cuenta con sus números reales; la cancelación es
 * sobre todos los pedidos generados y la entrega sobre los que sí se despachan.
 */
export function scenario(f: Finance, s: Scenario) {
  const rate = (n: number) => Math.min(Math.max(n, 0), 100) / 100;
  const extraCancelled = Math.min(Math.max(rate(s.cancelPct) * f.generated - f.cancelled, 0), f.pending);
  const open = f.pending - extraCancelled;
  const newDelivered = open * rate(s.deliveryPct);
  const newReturned = open - newDelivered;
  const avgProfit = f.pending > 0 ? f.pendingProfit / f.pending : 0;
  const avgValue = f.pending > 0 ? f.pendingValue / f.pending : 0;
  const deliveredProfit = f.deliveredProfit + newDelivered * avgProfit;
  const returns = f.returns + newReturned * Math.max(s.returnCost, 0);
  return {
    generated: f.generated,
    cancelled: f.cancelled + extraCancelled,
    delivered: f.delivered + newDelivered,
    returned: f.returned + newReturned,
    revenue: f.revenue + newDelivered * avgValue,
    /** Ganancia si se entregara todo lo que sigue abierto, antes de pauta y gastos. */
    potential: f.deliveredProfit + f.pendingProfit,
    lostCancelled: extraCancelled * avgProfit,
    lostReturned: newReturned * avgProfit,
    deliveredProfit,
    returns,
    adSpend: f.adSpend,
    expenses: f.expenses,
    beforeAds: deliveredProfit - returns,
    net: deliveredProfit - returns - f.adSpend - f.expenses,
  };
}
export type Projection = ReturnType<typeof scenario>;

/** Suma los días de un periodo y saca los indicadores del total. */
export function sumProjections(days: Projection[]) {
  const t = scenario(finance([], 0, 0), { deliveryPct: 0, cancelPct: 0, returnCost: 0 });
  for (const d of days) for (const k of Object.keys(t) as (keyof Projection)[]) t[k] += d[k];
  return {
    ...t,
    /** Lo máximo que se puede pagar de pauta por pedido generado sin perder (antes de gastos del negocio). */
    maxCpa: t.generated > 0 ? t.beforeAds / t.generated : NaN,
    cpaOrders: t.generated > 0 && t.adSpend > 0 ? t.adSpend / t.generated : NaN,
    cpaDelivered: t.delivered > 0 && t.adSpend > 0 ? t.adSpend / t.delivered : NaN,
    roas: t.adSpend > 0 ? t.revenue / t.adSpend : NaN,
    margin: t.revenue > 0 ? t.net / t.revenue : NaN,
  };
}

/** Detecta columnas de fecha y gasto en un reporte de Meta Ads, TikTok Ads u otra plataforma. */
export function detectSpendColumns(headers: string[]) {
  const n = headers.map(normalizeText);
  const find = (names: string[], avoid: string[] = []) => n.findIndex((h) => names.some((a) => h === a || h.includes(a)) && !avoid.some((x) => h.includes(x)));
  return {
    day: find(["dia", "day", "fecha", "date", "inicio del informe", "reporting starts", "by day"], ["fin", "ends"]),
    amount: find(["importe gastado", "amount spent", "gasto", "spend", "cost", "costo", "importe"], ["por", "per", "cpm", "cpc", "cpa"]),
  };
}
