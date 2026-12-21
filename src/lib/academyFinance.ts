/** Cuentas de la academia: lo cobrado, MRR bruto y neto, comisiones, gastos y proyección. Todo en USD (y COP para mostrar). */
import {
  addMonths, CHANNELS, daysBetween, isDate, memberState, monthsOf, todayBogota, type AcademyMember, type Channel,
} from "@/lib/academyMembers";

export interface Fee { pct: number; fixed_usd: number }
export interface FixedCost { name: string; usd: number }
export interface FinanceSettings {
  fees: Partial<Record<Channel, Fee>>;
  fixed_costs: FixedCost[];
  growth_pct: number;
  churn_pct: number;
}

export const DEFAULT_FINANCE: FinanceSettings = {
  fees: {
    skool: { pct: 10, fixed_usd: 0.3 },
    whop: { pct: 6.48, fixed_usd: 0 },
    wompi: { pct: 2.65, fixed_usd: 0.2 },
  },
  fixed_costs: [{ name: "Plan Skool (Hobby)", usd: 9 }],
  growth_pct: 15,
  churn_pct: 10,
};

const toUsd = (amount: number, currency: string, copPerUsd: number) => (currency === "COP" ? amount / copPerUsd : amount);

export function feeFor(channel: string, amountUsd: number, s: FinanceSettings) {
  const f = s.fees[channel as Channel];
  if (!f || amountUsd <= 0) return 0;
  return (amountUsd * Number(f.pct)) / 100 + Number(f.fixed_usd);
}

export const fixedCostsTotal = (s: FinanceSettings) => s.fixed_costs.reduce((sum, c) => sum + (Number(c.usd) || 0), 0);

/**
 * Cada periodo que el alumno ya pagó, según sus fechas: desde que se unió, un cobro por periodo
 * hasta «pagado hasta». Así sale lo cobrado aunque el pago se haya hecho fuera de la plataforma.
 */
export function paidPeriods(m: AcademyMember) {
  if (Number(m.price) <= 0 || !isDate(m.paid_until)) return [];
  const step = monthsOf(m.interval_days);
  const start = isDate(m.joined_on) ? m.joined_on : addMonths(m.paid_until, -step);
  const out: string[] = [];
  for (let d = start, i = 0; daysBetween(d, m.paid_until) > 2 && i < 120; d = addMonths(d, step), i++) out.push(d);
  return out;
}

export interface ChannelRow { channel: Channel; label: string; people: number; grossUsd: number; feeUsd: number; netUsd: number }
export interface MonthRow { month: string; grossUsd: number; feeUsd: number; netUsd: number; payments: number }
export interface ProjectionRow { month: string; people: number; mrrUsd: number; netUsd: number; cumulativeNetUsd: number }

export function computeFinance(members: AcademyMember[], s: FinanceSettings, copPerUsd: number, today = todayBogota()) {
  const withState = members.map((m) => ({ ...m, ...memberState(m, today) }));
  const paying = withState.filter((m) => m.state !== "cancelado" && Number(m.price) > 0);
  const current = paying.filter((m) => m.state !== "vencido");
  const overdue = paying.filter((m) => m.state === "vencido" || m.state === "gracia");
  const free = withState.filter((m) => m.state !== "cancelado" && Number(m.price) <= 0);

  // MRR: valor mensual de cada plan vigente, y su comisión mensual.
  const monthly = (m: AcademyMember) => {
    const months = monthsOf(m.interval_days);
    const perPayment = toUsd(Number(m.price), m.currency, copPerUsd);
    return { gross: perPayment / months, fee: feeFor(m.channel, perPayment, s) / months };
  };
  const byChannel = new Map<Channel, ChannelRow>();
  let mrrGross = 0;
  let mrrFees = 0;
  for (const m of current) {
    const v = monthly(m);
    mrrGross += v.gross;
    mrrFees += v.fee;
    const row = byChannel.get(m.channel) ?? { channel: m.channel, label: CHANNELS.find((c) => c.id === m.channel)?.label ?? m.channel, people: 0, grossUsd: 0, feeUsd: 0, netUsd: 0 };
    row.people++;
    row.grossUsd += v.gross;
    row.feeUsd += v.fee;
    row.netUsd += v.gross - v.fee;
    byChannel.set(m.channel, row);
  }
  const grace = paying.filter((m) => m.state === "gracia");
  const expired = paying.filter((m) => m.state === "vencido");
  // En riesgo: en gracia (todavía cuentan en el MRR). Fuera del MRR: vencidos hace más de 3 días.
  const atRiskUsd = grace.reduce((sum, m) => sum + monthly(m).gross, 0);
  const expiredUsd = expired.reduce((sum, m) => sum + monthly(m).gross, 0);
  const costs = fixedCostsTotal(s);
  const mrrNet = mrrGross - mrrFees - costs;

  // Lo ya cobrado, mes por mes (incluye cancelados: lo que pagaron, se cobró).
  const months = new Map<string, MonthRow>();
  for (const m of withState) {
    const amountUsd = toUsd(Number(m.price), m.currency, copPerUsd);
    for (const d of paidPeriods(m)) {
      if (daysBetween(d, today) < 0) continue; // solo los periodos que ya empezaron
      const key = d.slice(0, 7);
      const row = months.get(key) ?? { month: key, grossUsd: 0, feeUsd: 0, netUsd: 0, payments: 0 };
      const fee = feeFor(m.channel, amountUsd, s);
      row.grossUsd += amountUsd;
      row.feeUsd += fee;
      row.netUsd += amountUsd - fee;
      row.payments++;
      months.set(key, row);
    }
  }
  const history = [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
  const collected = history.reduce((acc, r) => ({ gross: acc.gross + r.grossUsd, fee: acc.fee + r.feeUsd, net: acc.net + r.netUsd, payments: acc.payments + r.payments }), { gross: 0, fee: 0, net: 0, payments: 0 });
  const thisMonth = months.get(today.slice(0, 7)) ?? { month: today.slice(0, 7), grossUsd: 0, feeUsd: 0, netUsd: 0, payments: 0 };

  // Lo que falta por entrar este mes: cobros con fecha entre hoy y fin de mes.
  const monthEnd = addMonths(`${today.slice(0, 7)}-01`, 1);
  const pending = current.filter((m) => isDate(m.paid_until) && daysBetween(today, m.paid_until) >= 0 && daysBetween(m.paid_until, monthEnd) > 0);
  const pendingUsd = pending.reduce((sum, m) => sum + toUsd(Number(m.price), m.currency, copPerUsd), 0);

  // Proyección: cada mes entran growth% personas nuevas y se van churn%.
  const g = Number(s.growth_pct) / 100;
  const c = Number(s.churn_pct) / 100;
  const arpu = current.length ? mrrGross / current.length : 0;
  const feeRate = mrrGross ? mrrFees / mrrGross : 0;
  const projection: ProjectionRow[] = [];
  let people = current.length;
  let cumulative = 0;
  for (let i = 1; i <= 12; i++) {
    people = people * (1 + g - c);
    const mrr = people * arpu;
    const net = mrr * (1 - feeRate) - costs;
    cumulative += net;
    projection.push({ month: addMonths(`${today.slice(0, 7)}-01`, i).slice(0, 7), people, mrrUsd: mrr, netUsd: net, cumulativeNetUsd: cumulative });
  }
  const ltvNet = c > 0 ? (arpu * (1 - feeRate)) / c : null;

  return {
    counts: { active: paying.length + free.length, paying: paying.length, upToDate: paying.length - overdue.length, grace: grace.length, expired: expired.length, current: current.length, overdue: overdue.length, free: free.length },
    mrr: { gross: mrrGross, fees: mrrFees, costs, net: mrrNet, atRisk: atRiskUsd, expired: expiredUsd, arpu },
    collected,
    thisMonth,
    pending: { count: pending.length, usd: pendingUsd },
    channels: [...byChannel.values()].sort((a, b) => b.grossUsd - a.grossUsd),
    history,
    projection,
    ltvNet,
  };
}

export const usd = (n: number) => `US$${Math.round(n).toLocaleString("es-CO")}`;
export const cop = (n: number, rate: number) => `$${Math.round(n * rate).toLocaleString("es-CO")} COP`;

export function monthLabel(key: string) {
  return new Date(`${key}-15T12:00:00Z`).toLocaleDateString("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
}
