import { MAKEDROP } from "@/lib/makedrop";

/** Control de membresías de la academia (tabla academy_members): quién paga, cuánto, por dónde y hasta cuándo. */

export type Channel = "skool" | "whop" | "nequi" | "wompi" | "nubank" | "transferencia" | "gratis" | "otro";
export type Currency = "USD" | "COP";

export interface AcademyMember {
  id: string;
  full_name: string;
  email: string | null;
  whatsapp: string | null;
  skool_name: string | null;
  channel: Channel;
  price: number;
  currency: Currency;
  interval_days: number;
  joined_on: string | null;
  paid_until: string | null;
  status: "activo" | "cancelado";
  profile_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AcademyMemberPayment {
  id: string;
  member_id: string;
  paid_on: string;
  amount: number;
  currency: Currency;
  channel: string | null;
  from_date: string | null;
  to_date: string | null;
  note: string | null;
  created_at: string;
}

export const CHANNELS: { id: Channel; label: string; auto: boolean }[] = [
  { id: "skool", label: "Skool", auto: true },
  { id: "whop", label: "Whop", auto: true },
  { id: "wompi", label: "Wompi", auto: true },
  { id: "nequi", label: "Nequi", auto: false },
  { id: "nubank", label: "Nubank", auto: false },
  { id: "transferencia", label: "Transferencia", auto: false },
  { id: "gratis", label: "Gratis / invitado", auto: false },
  { id: "otro", label: "Otro", auto: false },
];

export const channelLabel = (c: string) => CHANNELS.find((x) => x.id === c)?.label ?? c;
/** ¿El cobro se hace solo (tarjeta guardada en Skool/Whop/Wompi) o hay que cobrar a mano? */
export const isAutoChannel = (c: string) => CHANNELS.find((x) => x.id === c)?.auto ?? false;

export const PLAN_LENGTHS = [
  { days: 30, label: "Mensual" },
  { days: 90, label: "Trimestral" },
  { days: 180, label: "Semestral" },
  { days: 365, label: "Anual" },
] as const;

export const planLabel = (days: number) => PLAN_LENGTHS.find((p) => p.days === days)?.label ?? `Cada ${days} días`;

/** Días de gracia después de la fecha de pago antes de cortar el acceso. */
export const GRACE_DAYS = 3;

/** Hoy en Colombia (YYYY-MM-DD). */
export function todayBogota() {
  return new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
}

export function isDate(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()));
}

/** Diferencia en días entre dos fechas YYYY-MM-DD (b - a). */
export function daysBetween(a: string, b: string) {
  return Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000);
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Suma meses respetando el día de cobro (31 ene + 1 mes = 28/29 feb). */
export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

/** Meses que cubre un plan (30 días = 1 mes, 365 = 12). */
export const monthsOf = (intervalDays: number) => (intervalDays >= 365 ? 12 : Math.max(1, Math.round(intervalDays / 30)));

/**
 * Desde qué fecha se cuenta una renovación: desde su fecha de pago (así conserva su día de cobro),
 * salvo que ya haya pasado la gracia hace rato; entonces desde hoy.
 */
export function renewalBase(paidUntil: string | null, today = todayBogota()) {
  if (!isDate(paidUntil)) return today;
  return daysBetween(paidUntil, today) > GRACE_DAYS ? today : paidUntil;
}

/** Acceso del Kit COD para una fecha de pago: fin del día (Bogotá) de la fecha + días de gracia. */
export function kitAccessUntil(paidUntil: string) {
  return new Date(`${addDays(paidUntil, GRACE_DAYS)}T23:59:59-05:00`).toISOString();
}

export type MemberState = "al_dia" | "pronto" | "hoy" | "gracia" | "vencido" | "sin_fecha" | "cancelado";

export const STATE_INFO: Record<MemberState, { label: string; className: string }> = {
  al_dia: { label: "Al día", className: "bg-emerald-100 text-emerald-800" },
  pronto: { label: "Vence pronto", className: "bg-yellow-100 text-yellow-800" },
  hoy: { label: "Vence hoy", className: "bg-amber-100 text-amber-800" },
  gracia: { label: "En gracia", className: "bg-orange-100 text-orange-800" },
  vencido: { label: "Vencido: cortar acceso", className: "bg-red-100 text-red-700" },
  sin_fecha: { label: "Sin fecha", className: "bg-zinc-100 text-zinc-600" },
  cancelado: { label: "Cancelado", className: "bg-zinc-200 text-zinc-600" },
};

export function memberState(m: Pick<AcademyMember, "status" | "paid_until" | "channel">, today = todayBogota()) {
  if (m.status === "cancelado") return { state: "cancelado" as const, days: null };
  if (!isDate(m.paid_until)) return { state: (m.channel === "gratis" ? "al_dia" : "sin_fecha") as MemberState, days: null };
  const days = daysBetween(today, m.paid_until);
  const state: MemberState = days > 7 ? "al_dia" : days > 0 ? "pronto" : days === 0 ? "hoy" : days >= -GRACE_DAYS ? "gracia" : "vencido";
  return { state, days };
}

/** «vence en 5 días», «venció hace 2 días (gracia 2 de 3)»… */
export function stateDetail(state: MemberState, days: number | null) {
  if (days === null) return "";
  if (state === "al_dia" || state === "pronto") return `en ${days} ${days === 1 ? "día" : "días"}`;
  if (state === "hoy") return "hoy";
  if (state === "gracia") return `día ${-days} de ${GRACE_DAYS} de gracia`;
  if (state === "vencido") return `hace ${-days} días`;
  return "";
}

export function formatDay(date: string | null | undefined) {
  if (!isDate(date)) return "—";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function formatMoney(amount: number, currency: Currency) {
  return currency === "COP"
    ? `$${Math.round(amount).toLocaleString("es-CO")} COP`
    : `US$${amount.toLocaleString("es-CO", { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** Valor mensual del plan en USD y COP (con la tasa del día). */
export function monthlyValue(m: Pick<AcademyMember, "price" | "currency" | "interval_days">, copPerUsd: number) {
  const perMonth = (Number(m.price) * 30) / m.interval_days;
  return m.currency === "USD" ? { usd: perMonth, cop: perMonth * copPerUsd } : { usd: perMonth / copPerUsd, cop: perMonth };
}

/** Solo números para wa.me (agrega 57 si es un celular colombiano de 10 dígitos). */
export function whatsappDigits(raw: string | null | undefined) {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (!digits) return null;
  return digits.length === 10 && digits.startsWith("3") ? `57${digits}` : digits;
}

/** ¿Ya pasó su fecha y no se ha registrado el pago? */
export const isOverdue = (state: MemberState) => state === "gracia" || state === "vencido";

/**
 * Mensaje listo para WhatsApp: recordatorio antes de la fecha, o aviso de cobro cuando ya pasó
 * (en Skool/Whop/Wompi: «tu pago no pasó»; por Nequi/transferencia: «tu mensualidad está pendiente»).
 */
export function reminderMessage(m: AcademyMember, state: MemberState = memberState(m).state) {
  const first = m.full_name.split(/\s+/)[0];
  const amount = formatMoney(Number(m.price), m.currency);
  const date = formatDay(m.paid_until);
  const nequi = MAKEDROP.whatsapp.replace(/^57/, "");
  const auto = isAutoChannel(m.channel);
  if (isOverdue(state)) {
    return auto
      ? `Hola ${first} 👋 Te escribo porque el cobro de tu membresía de MakeDrop IA (${amount}) por ${channelLabel(m.channel)} no pasó el ${date}. Para no perder el acceso a la academia y al Kit COD, actualiza tu tarjeta en ${channelLabel(m.channel)} o, si prefieres, puedes pagar por Nequi al ${nequi} y enviarme el comprobante. Si ya pagaste, ignora este mensaje. ¡Gracias!`
      : `Hola ${first} 👋 Tu mensualidad de MakeDrop IA (${amount}) venció el ${date} y aún no veo el pago. Para no perder el acceso a la academia y al Kit COD, puedes pagar por Nequi al ${nequi} y enviarme el comprobante por aquí. Si ya pagaste, ignora este mensaje. ¡Gracias!`;
  }
  return auto
    ? `Hola ${first} 👋 Tu renovación de MakeDrop IA (${amount}) se cobra el ${date} por ${channelLabel(m.channel)}. Revisa que tu tarjeta tenga saldo para no perder el acceso. Si ya pagaste, ignora este mensaje. ¡Gracias!`
    : `Hola ${first} 👋 Te recuerdo que tu mensualidad de MakeDrop IA (${amount}) vence el ${date}. Puedes pagar por Nequi al ${nequi} y enviarme el comprobante por aquí. Si ya pagaste, ignora este mensaje. ¡Gracias!`;
}

export function whatsappLink(m: AcademyMember, state?: MemberState) {
  const wa = whatsappDigits(m.whatsapp);
  return wa ? `https://wa.me/${wa}?text=${encodeURIComponent(reminderMessage(m, state))}` : null;
}
