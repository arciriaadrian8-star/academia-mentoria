import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  addMonths, channelLabel, formatDay, formatMoney, GRACE_DAYS, isOverdue, memberState, monthsOf, planLabel,
  renewalBase, STATE_INFO, stateDetail, todayBogota, whatsappLink, type AcademyMember, type AcademyMemberPayment,
} from "@/lib/academyMembers";
import { ROLE_LABELS } from "@/lib/constants";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ConfirmButton } from "@/components/ConfirmButton";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import {
  cancelAcademyMember, deleteAcademyMember, deleteAcademyPayment, reactivateAcademyMember, renewAcademyMember, renewPoints, updateAcademyMember,
} from "../actions";
import { getPointsBalance } from "@/lib/landing";
import { MemberFields } from "../MemberFields";

const MONTH_OPTIONS = [1, 2, 3, 6, 12];

export default async function AcademyMemberPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const { ok, error } = await searchParams;
  const { supabase } = await requireAdmin();
  const [{ data: row }, { data: payRows }, { data: profileRows }] = await Promise.all([
    supabase.from("academy_members").select("*").eq("id", id).maybeSingle(),
    supabase.from("academy_member_payments").select("*").eq("member_id", id).order("paid_on", { ascending: false }).order("created_at", { ascending: false }),
    createAdminClient().from("profiles").select("id, full_name, email, role, active, access_until").neq("role", "admin").order("full_name"),
  ]);
  if (!row) notFound();
  const m = row as AcademyMember;
  const payments = (payRows ?? []) as AcademyMemberPayment[];
  const profiles = (profileRows ?? []) as { id: string; full_name: string; email: string; role: Role; active: boolean; access_until: string | null }[];
  const profile = profiles.find((p) => p.id === m.profile_id);
  const { state, days } = memberState(m);
  const info = STATE_INFO[state];
  const base = renewalBase(m.paid_until);
  const defaultMonths = monthsOf(m.interval_days);
  const wa = whatsappLink(m, state);
  const points = profile?.role === "kit" ? await getPointsBalance(supabase, profile.id) : null;
  const self = `/miembros/control/${m.id}`;
  const totals = payments.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.currency]: (acc[p.currency] ?? 0) + Number(p.amount) }), {});

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/miembros/control" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Control de membresías
      </Link>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{m.full_name}</h1>
          <p className="text-sm text-zinc-500">
            {channelLabel(m.channel)} · {Number(m.price) > 0 ? formatMoney(Number(m.price), m.currency) : "sin valor"} · {planLabel(m.interval_days)}
            {m.joined_on && <> · se unió el {formatDay(m.joined_on)}</>}
          </p>
        </div>
        <span className={cn("chip", info.className)}>{info.label}</span>
        {wa ? (
          <a href={wa} target="_blank" rel="noreferrer" className={cn("btn", isOverdue(state) ? "bg-emerald-600 text-white hover:bg-emerald-700" : "btn-secondary")}>
            <MessageCircle className="size-4" /> {isOverdue(state) ? "Cobrar por WhatsApp" : "Recordatorio por WhatsApp"}
          </a>
        ) : (
          <a href="#whatsapp" className="btn btn-secondary text-zinc-500"><MessageCircle className="size-4" /> Agrega su WhatsApp</a>
        )}
      </div>

      {ok && <div className="mb-4"><FormMessage success={ok} /></div>}
      {error && <div className="mb-4"><FormMessage error={error} /></div>}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="font-semibold">Pagado hasta: {formatDay(m.paid_until)}</h2>
            <p className="mt-1 text-sm text-zinc-500">
              {stateDetail(state, days) && <>Vence {stateDetail(state, days)}. </>}
              Después de la fecha tiene {GRACE_DAYS} días de gracia; luego aparece como vencido.
            </p>

            {m.status === "cancelado" ? (
              <form action={reactivateAcademyMember} className="mt-4">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="return_to" value={self} />
                <SubmitButton pendingText="...">Reactivar membresía</SubmitButton>
              </form>
            ) : (
              <form action={renewAcademyMember} className="mt-4 grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="return_to" value={self} />
                <div>
                  <label className="label" htmlFor="months">Renovar por</label>
                  <select id="months" name="months" defaultValue={defaultMonths} className="input">
                    {MONTH_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {n === 12 ? "1 año" : n === 1 ? "1 mes" : `${n} meses`} → hasta {formatDay(addMonths(base, n))}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="until">…o hasta una fecha exacta</label>
                  <input id="until" name="until" type="date" className="input" />
                </div>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <div>
                    <label className="label" htmlFor="amount">Valor pagado</label>
                    <input id="amount" name="amount" inputMode="decimal" defaultValue={String(Number(m.price))} className="input" />
                  </div>
                  <div>
                    <label className="label" htmlFor="currency">Moneda</label>
                    <select id="currency" name="currency" defaultValue={m.currency} className="input">
                      <option value="USD">USD</option>
                      <option value="COP">COP</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="paid_on">Fecha del pago</label>
                  <input id="paid_on" name="paid_on" type="date" defaultValue={todayBogota()} className="input" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="note">Nota (opcional)</label>
                  <input id="note" name="note" maxLength={300} placeholder="Ej.: comprobante Nequi, pagó trimestral…" className="input" />
                </div>
                {profile?.role === "kit" && (
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" name="renew_points" defaultChecked className="accent-brand" />
                    También renovar sus puntos de IA (vuelve a tener la bolsa completa)
                  </label>
                )}
                <div className="sm:col-span-2">
                  <SubmitButton pendingText="Guardando..."><RefreshCw className="size-4" /> Registrar pago y renovar</SubmitButton>
                  <p className="mt-2 text-xs text-zinc-500">
                    Se cuenta desde el {formatDay(base)}
                    {base === m.paid_until ? " (su día de cobro)" : " (hoy, porque ya había pasado la gracia)"}.
                    {profile?.role === "kit" && " Su acceso al Kit COD se extiende solo."}
                  </p>
                </div>
              </form>
            )}
          </section>

          {points && profile && (
            <section className="card flex flex-wrap items-center gap-3 p-6">
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">Puntos de IA del Kit COD</h2>
                <p className="text-sm text-zinc-500">Le quedan <b>{points.balance}</b> de {points.allowance} (ha usado {points.used}).</p>
              </div>
              <form action={renewPoints}>
                <input type="hidden" name="profile_id" value={profile.id} />
                <input type="hidden" name="name" value={m.full_name} />
                <input type="hidden" name="return_to" value={self} />
                <SubmitButton pendingText="Renovando..."><Sparkles className="size-4" /> Renovar puntos</SubmitButton>
              </form>
            </section>
          )}

          <section className="card p-6">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="font-semibold">Historial de pagos</h2>
              <span className="text-xs text-zinc-500">
                Total: {Object.entries(totals).map(([c, v]) => formatMoney(v, c as "USD" | "COP")).join(" + ") || "—"}
              </span>
            </div>
            {payments.length === 0 ? (
              <p className="text-sm text-zinc-500">Aún no hay pagos registrados.</p>
            ) : (
              <ul className="divide-y divide-zinc-100 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-2.5">
                    <span className="w-28 shrink-0 text-zinc-500">{formatDay(p.paid_on)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{formatMoney(Number(p.amount), p.currency)}</span>
                      <span className="block text-xs text-zinc-500">
                        {p.to_date && <>cubre hasta {formatDay(p.to_date)}</>}
                        {p.note && <> · {p.note}</>}
                      </span>
                    </span>
                    <form action={deleteAcademyPayment}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="member_id" value={m.id} />
                      <ConfirmButton message="¿Borrar este pago del historial?" className="btn-sm" aria-label="Borrar pago">
                        <Trash2 className="size-3.5" />
                      </ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <form action={updateAcademyMember} className="card grid gap-4 p-6 sm:grid-cols-2">
            <h2 className="font-semibold sm:col-span-2">Datos del alumno</h2>
            <input type="hidden" name="id" value={m.id} />
            <MemberFields member={m} />
            <div className="sm:col-span-2">
              <label className="label" htmlFor="profile_id">Cuenta del Kit COD (makedrop.online)</label>
              <select id="profile_id" name="profile_id" defaultValue={m.profile_id ?? (m.email ? "auto" : "")} className="input">
                <option value="">Sin cuenta</option>
                <option value="auto">Buscar por su correo</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.full_name || "Sin nombre"} · {p.email} ({ROLE_LABELS[p.role]})</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-zinc-500">
                {!profile
                  ? "No tiene cuenta vinculada."
                  : profile.role !== "kit"
                    ? `Su cuenta es «${ROLE_LABELS[profile.role]}»: no se le cambia el acceso desde aquí.`
                    : !profile.active
                      ? "Su cuenta está sin acceso."
                      : `Acceso al Kit COD hasta el ${new Date(profile.access_until ?? "").toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" })}.`}
                {profile && <> <Link href={`/miembros/${profile.id}`} className="font-semibold text-brand hover:underline">Ver cuenta</Link></>}
              </p>
            </div>
            <div className="sm:col-span-2">
              <SubmitButton pendingText="Guardando...">Guardar datos</SubmitButton>
            </div>
          </form>

          <section className="card flex flex-wrap items-center justify-between gap-3 p-6">
            <p className="text-sm text-zinc-500">
              {m.status === "cancelado" ? "Membresía cancelada." : "¿Ya no sigue? Cancela para que no cuente y pierda el Kit COD."}
            </p>
            <div className="flex gap-2">
              {m.status !== "cancelado" && (
                <form action={cancelAcademyMember}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="return_to" value={self} />
                  <ConfirmButton message={`¿Cancelar la membresía de ${m.full_name}? Si tiene cuenta «Solo Kit», pierde el acceso (no se borra).`}>
                    Cancelar membresía
                  </ConfirmButton>
                </form>
              )}
              <form action={deleteAcademyMember}>
                <input type="hidden" name="id" value={m.id} />
                <ConfirmButton message={`¿Borrar a ${m.full_name} del control y todo su historial de pagos? Su cuenta del Kit COD no se toca.`} aria-label="Borrar del control">
                  <Trash2 className="size-4" />
                </ConfirmButton>
              </form>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
