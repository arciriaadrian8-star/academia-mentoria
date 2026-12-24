"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  addMonths, CHANNELS, isDate, kitAccessUntil, monthsOf, renewalBase, todayBogota,
  type AcademyMember, type Channel, type Currency,
} from "@/lib/academyMembers";
import { str, strOrNull } from "@/lib/utils";

const BASE = "/miembros/control";

function back(path: string, msg: { ok?: string; error?: string }): never {
  const qs = new URLSearchParams(msg as Record<string, string>).toString();
  redirect(`${path}${path.includes("?") ? "&" : "?"}${qs}`);
}

/** A dónde volver después de una acción (la lista con sus filtros, o la ficha). */
function returnTo(formData: FormData) {
  const r = str(formData, "return_to");
  return r.startsWith(BASE) ? r : BASE;
}

function parseAmount(raw: string) {
  const n = Number(raw.replace(/[\s$]/g, "").replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

function readFields(formData: FormData) {
  const channel = str(formData, "channel") as Channel;
  const currency = str(formData, "currency") === "COP" ? "COP" : "USD";
  const interval = parseInt(str(formData, "interval_days"), 10);
  return {
    full_name: str(formData, "full_name").slice(0, 120),
    email: strOrNull(formData, "email")?.toLowerCase().slice(0, 200) ?? null,
    whatsapp: strOrNull(formData, "whatsapp")?.slice(0, 40) ?? null,
    skool_name: strOrNull(formData, "skool_name")?.slice(0, 120) ?? null,
    channel: CHANNELS.some((c) => c.id === channel) ? channel : "otro",
    price: parseAmount(str(formData, "price")) ?? 0,
    currency: currency as Currency,
    interval_days: Number.isFinite(interval) && interval > 0 ? Math.min(interval, 3650) : 30,
    joined_on: isDate(str(formData, "joined_on")) ? str(formData, "joined_on") : null,
    paid_until: isDate(str(formData, "paid_until")) ? str(formData, "paid_until") : null,
    notes: strOrNull(formData, "notes")?.slice(0, 2000) ?? null,
  };
}

/** Busca la cuenta de la plataforma (Kit COD) con el mismo correo. */
async function findProfileByEmail(email: string | null) {
  if (!email) return null;
  const { data } = await createAdminClient().from("profiles").select("id").ilike("email", email.replace(/[%_\\]/g, "\\$&")).limit(1).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/**
 * Lleva la fecha de pago a la cuenta del Kit COD: solo cuentas «Solo Kit» (las de admin, coach
 * y miembros con acceso completo no se tocan). Acceso = fecha de pago + 3 días de gracia.
 */
async function syncProfile(m: Pick<AcademyMember, "profile_id" | "paid_until" | "status">) {
  if (!m.profile_id) return;
  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("role").eq("id", m.profile_id).maybeSingle();
  if (profile?.role !== "kit") return;
  if (m.status === "cancelado") {
    await admin.from("profiles").update({ active: false }).eq("id", m.profile_id);
  } else if (isDate(m.paid_until)) {
    await admin.from("profiles").update({ active: true, pending: false, access_until: kitAccessUntil(m.paid_until) }).eq("id", m.profile_id);
  }
}

/** Le devuelve al alumno su bolsa completa de puntos de IA desde ahora. */
async function resetPoints(profileId: string) {
  const { error } = await createAdminClient()
    .from("member_billing")
    .upsert({ user_id: profileId, points_reset_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  return error;
}

export async function renewPoints(formData: FormData) {
  await requireAdmin();
  const to = returnTo(formData);
  const profileId = str(formData, "profile_id");
  if (!profileId) back(to, { error: "Este alumno no tiene cuenta del Kit COD vinculada." });
  const error = await resetPoints(profileId);
  if (error) back(to, { error: `No se pudieron renovar los puntos: ${error.message}` });
  revalidatePath(BASE, "layout");
  back(to, { ok: `Puntos renovados: ${str(formData, "name") || "el alumno"} vuelve a tener su bolsa completa.` });
}

export async function createAcademyMember(formData: FormData) {
  const { supabase } = await requireAdmin();
  const fields = readFields(formData);
  if (!fields.full_name) back(`${BASE}/nuevo`, { error: "Escribe el nombre del alumno." });
  if (!fields.joined_on) fields.joined_on = todayBogota();
  if (!fields.paid_until && fields.channel !== "gratis") fields.paid_until = addMonths(fields.joined_on, monthsOf(fields.interval_days));
  const profile_id = await findProfileByEmail(fields.email);
  const { data, error } = await supabase.from("academy_members").insert({ ...fields, profile_id }).select("*").single();
  if (error || !data) back(`${BASE}/nuevo`, { error: `No se pudo guardar: ${error?.message}` });
  const member = data as AcademyMember;
  // El primer pago queda en el historial.
  if (Number(fields.price) > 0 && formData.get("first_payment") === "on") {
    await supabase.from("academy_member_payments").insert({
      member_id: member.id, paid_on: fields.joined_on, amount: fields.price, currency: fields.currency,
      channel: fields.channel, from_date: fields.joined_on, to_date: member.paid_until, note: "Primer pago",
    });
  }
  await syncProfile(member);
  revalidatePath(BASE);
  back(`${BASE}/${member.id}`, { ok: profile_id ? "Alumno agregado y vinculado a su cuenta del Kit COD." : "Alumno agregado." });
}

export async function updateAcademyMember(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "id");
  const fields = readFields(formData);
  if (!fields.full_name) back(`${BASE}/${id}`, { error: "El nombre no puede quedar vacío." });
  const rawProfile = str(formData, "profile_id");
  const profile_id = rawProfile === "auto" ? await findProfileByEmail(fields.email) : rawProfile || null;
  const { data, error } = await supabase
    .from("academy_members")
    .update({ ...fields, profile_id, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error || !data) back(`${BASE}/${id}`, { error: `No se pudo guardar: ${error?.message}` });
  await syncProfile(data as AcademyMember);
  revalidatePath(BASE, "layout");
  back(`${BASE}/${id}`, { ok: "Cambios guardados." });
}

/**
 * Registra un pago y mueve «pagado hasta». Se puede renovar por N meses (desde su fecha de cobro)
 * o poner una fecha exacta.
 */
export async function renewAcademyMember(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = str(formData, "id");
  const to = returnTo(formData);
  const { data: row } = await supabase.from("academy_members").select("*").eq("id", id).maybeSingle();
  if (!row) back(to, { error: "No se encontró el alumno." });
  const m = row as AcademyMember;

  const from = renewalBase(m.paid_until);
  const until = str(formData, "until");
  const months = parseInt(str(formData, "months"), 10);
  const newDate = isDate(until) ? until : addMonths(from, Number.isFinite(months) && months > 0 ? Math.min(months, 36) : monthsOf(m.interval_days));

  const amountRaw = str(formData, "amount");
  const amount = amountRaw ? parseAmount(amountRaw) : Number(m.price);
  const currency = (str(formData, "currency") || m.currency) === "COP" ? "COP" : "USD";
  const paidOn = isDate(str(formData, "paid_on")) ? str(formData, "paid_on") : todayBogota();

  const { error: payError } = await supabase.from("academy_member_payments").insert({
    member_id: id, paid_on: paidOn, amount: amount ?? 0, currency, channel: m.channel,
    from_date: from, to_date: newDate, note: strOrNull(formData, "note")?.slice(0, 300) ?? null, created_by: user.id,
  });
  if (payError) back(to, { error: `No se pudo registrar el pago: ${payError.message}` });

  const updated = { paid_until: newDate, status: "activo" as const, updated_at: new Date().toISOString() };
  await supabase.from("academy_members").update(updated).eq("id", id);
  await syncProfile({ ...m, ...updated });
  const points = formData.get("renew_points") === "on" && m.profile_id ? !(await resetPoints(m.profile_id)) : false;
  revalidatePath(BASE, "layout");
  back(to, { ok: `${m.full_name.split(/\s+/)[0]} renovado hasta el ${newDate.split("-").reverse().join("/")}${points ? " y con sus puntos renovados" : ""}.` });
}

/** Cancela (deja de contar y, si tiene cuenta «Solo Kit», le quita el acceso sin borrarla). */
export async function cancelAcademyMember(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "id");
  const { data } = await supabase
    .from("academy_members")
    .update({ status: "cancelado", updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (data) await syncProfile(data as AcademyMember);
  revalidatePath(BASE, "layout");
  back(returnTo(formData), { ok: "Membresía cancelada y acceso al Kit COD cortado." });
}

export async function reactivateAcademyMember(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(formData, "id");
  const { data } = await supabase
    .from("academy_members")
    .update({ status: "activo", updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (data) await syncProfile(data as AcademyMember);
  revalidatePath(BASE, "layout");
  back(returnTo(formData), { ok: "Membresía reactivada." });
}

export async function deleteAcademyMember(formData: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("academy_members").delete().eq("id", str(formData, "id"));
  revalidatePath(BASE);
  back(BASE, { ok: "Alumno borrado del control (su cuenta del Kit COD no se tocó)." });
}

/** Borra un pago registrado por error (no cambia la fecha de pago: corrígela en la ficha). */
export async function deleteAcademyPayment(formData: FormData) {
  const { supabase } = await requireAdmin();
  const memberId = str(formData, "member_id");
  await supabase.from("academy_member_payments").delete().eq("id", str(formData, "id")).eq("member_id", memberId);
  revalidatePath(`${BASE}/${memberId}`);
  back(`${BASE}/${memberId}`, { ok: "Pago borrado. Si hace falta, corrige «Pagado hasta» arriba." });
}

