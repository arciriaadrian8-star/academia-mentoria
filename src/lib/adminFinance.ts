/** Contabilidad del admin: academia, mentoría 1 a 1, negocio general y personal. Todo se suma en USD. */
import { addMonths, isDate, todayBogota, type Currency } from "@/lib/academyMembers";

export type EntryKind = "ingreso" | "gasto";
export type Area = "academia" | "mentoria" | "general" | "personal";

export interface FinanceEntry {
  id: string;
  entry_date: string;
  kind: EntryKind;
  area: Area;
  category: string;
  description: string | null;
  amount: number;
  currency: Currency;
  fee: number;
  channel: string | null;
  recurring: boolean;
  ends_on: string | null;
  created_at: string;
}

export const AREAS: { id: Area; label: string; hint: string }[] = [
  { id: "academia", label: "Academia", hint: "MakeDrop IA en Skool, Whop, Nequi" },
  { id: "mentoria", label: "Mentoría 1 a 1", hint: "Pagos de tus mentorías" },
  { id: "general", label: "Negocio general", hint: "Gastos que sirven a los dos: Claude, herramientas, anuncios de marca" },
  { id: "personal", label: "Personal", hint: "Comida, casa, transporte, salidas" },
];
export const areaLabel = (a: string) => AREAS.find((x) => x.id === a)?.label ?? a;

export const INCOME_CATEGORIES = ["Membresía", "Mentoría", "Masterclass / evento", "Venta de producto", "Afiliados", "Otro ingreso"];
export const EXPENSE_CATEGORIES = [
  "Claude / IA", "Anuncios", "Herramientas y apps", "Plataforma (Skool, Whop…)", "Equipo y freelancers", "Comisiones bancarias",
  "Comida", "Vivienda y servicios", "Transporte", "Salud", "Ocio y salidas", "Familia", "Otro gasto",
];

const toUsd = (amount: number, currency: string, copPerUsd: number) => (currency === "COP" ? amount / copPerUsd : amount);

/** Mes "AAAA-MM" en el que cae cada movimiento. Los mensuales se repiten desde su fecha hasta ends_on (o hoy). */
export function monthsOfEntry(e: FinanceEntry, untilMonth: string) {
  if (!isDate(e.entry_date)) return [];
  const first = e.entry_date.slice(0, 7);
  if (!e.recurring) return [first];
  const last = isDate(e.ends_on) && e.ends_on.slice(0, 7) < untilMonth ? e.ends_on.slice(0, 7) : untilMonth;
  const out: string[] = [];
  for (let d = `${first}-01`, i = 0; d.slice(0, 7) <= last && i < 240; d = addMonths(d, 1), i++) out.push(d.slice(0, 7));
  return out;
}

export interface AreaTotals { income: number; fees: number; expenses: number; net: number }
const zero = (): AreaTotals => ({ income: 0, fees: 0, expenses: 0, net: 0 });

/** Cobros de la academia que vienen del Control de membresías, por mes (bruto y comisión en USD). */
export interface AcademyMonth { month: string; grossUsd: number; feeUsd: number; confirmedUsd: number; estimatedUsd: number }

export function computeLedger(
  entries: FinanceEntry[],
  academy: AcademyMonth[],
  academyFixedCostsUsd: number,
  copPerUsd: number,
  month: string | null, // null = todo el historial
  today = todayBogota(),
) {
  const thisMonth = today.slice(0, 7);
  const inRange = (m: string) => (month ? m === month : m <= thisMonth);
  const areas: Record<Area, AreaTotals> = { academia: zero(), mentoria: zero(), general: zero(), personal: zero() };
  const categories = new Map<string, { kind: EntryKind; usd: number; area: Area }>();
  const rows: { entry: FinanceEntry; usd: number; feeUsd: number; months: number }[] = [];
  const byMonth = new Map<string, { income: number; fees: number; business: number; personal: number }>();
  const bump = (m: string, k: "income" | "fees" | "business" | "personal", v: number) => {
    const r = byMonth.get(m) ?? { income: 0, fees: 0, business: 0, personal: 0 };
    r[k] += v;
    byMonth.set(m, r);
  };

  // Academia automática: lo cobrado (confirmado + estimado) y sus comisiones, más gastos fijos de la academia.
  let academyConfirmed = 0;
  let academyEstimated = 0;
  const academyMonths = new Set<string>();
  for (const a of academy) {
    if (!inRange(a.month)) continue;
    academyMonths.add(a.month);
    areas.academia.income += a.grossUsd;
    areas.academia.fees += a.feeUsd;
    academyConfirmed += a.confirmedUsd;
    academyEstimated += a.estimatedUsd;
    bump(a.month, "income", a.grossUsd);
    bump(a.month, "fees", a.feeUsd);
  }
  for (const m of academyMonths) {
    areas.academia.expenses += academyFixedCostsUsd;
    bump(m, "business", academyFixedCostsUsd);
  }
  if (academyFixedCostsUsd > 0 && academyMonths.size) {
    const c = categories.get("Plataforma (Skool, Whop…)") ?? { kind: "gasto" as const, usd: 0, area: "academia" as Area };
    c.usd += academyFixedCostsUsd * academyMonths.size;
    categories.set("Plataforma (Skool, Whop…)", c);
  }

  for (const e of entries) {
    const ms = monthsOfEntry(e, thisMonth).filter(inRange);
    if (!ms.length) continue;
    const usd = toUsd(Number(e.amount), e.currency, copPerUsd);
    const feeUsd = toUsd(Number(e.fee), e.currency, copPerUsd);
    const t = areas[e.area];
    for (const m of ms) {
      if (e.kind === "ingreso") {
        t.income += usd;
        t.fees += feeUsd;
        bump(m, "income", usd);
        bump(m, "fees", feeUsd);
      } else {
        t.expenses += usd;
        bump(m, e.area === "personal" ? "personal" : "business", usd);
      }
    }
    const c = categories.get(e.category) ?? { kind: e.kind, usd: 0, area: e.area };
    c.usd += usd * ms.length;
    categories.set(e.category, c);
    rows.push({ entry: e, usd, feeUsd, months: ms.length });
  }
  for (const a of Object.values(areas)) a.net = a.income - a.fees - a.expenses;

  const business = { income: 0, fees: 0, expenses: 0, net: 0 };
  for (const id of ["academia", "mentoria", "general"] as Area[]) {
    business.income += areas[id].income;
    business.fees += areas[id].fees;
    business.expenses += areas[id].expenses;
    business.net += areas[id].net;
  }
  const personal = areas.personal;
  const leftover = business.net + personal.income - personal.expenses;

  return {
    areas,
    business,
    personal,
    leftover,
    academy: { confirmed: academyConfirmed, estimated: academyEstimated },
    expenseCategories: [...categories.entries()].filter(([, c]) => c.kind === "gasto").map(([name, c]) => ({ name, ...c })).sort((a, b) => b.usd - a.usd),
    incomeCategories: [...categories.entries()].filter(([, c]) => c.kind === "ingreso").map(([name, c]) => ({ name, ...c })).sort((a, b) => b.usd - a.usd),
    rows: rows.sort((a, b) => b.entry.entry_date.localeCompare(a.entry.entry_date) || b.entry.created_at.localeCompare(a.entry.created_at)),
    months: [...byMonth.entries()].map(([m, v]) => ({ month: m, ...v, net: v.income - v.fees - v.business, leftover: v.income - v.fees - v.business - v.personal })).sort((a, b) => b.month.localeCompare(a.month)),
  };
}

export function isMonthKey(v: string | undefined): v is string {
  return !!v && /^\d{4}-\d{2}$/.test(v);
}
