import Link from "next/link";
import { ArrowLeft, BarChart3, MessageCircle, Plus, RefreshCw, Search, Sparkles, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCopPerUsd } from "@/lib/fx";
import {
  CHANNELS, channelLabel, formatDay, formatMoney, isAutoChannel, isOverdue, memberState, monthlyValue, monthsOf, planLabel,
  STATE_INFO, stateDetail, todayBogota, whatsappLink, type AcademyMember, type MemberState,
} from "@/lib/academyMembers";
import { cn } from "@/lib/utils";
import { FormMessage } from "@/components/FormMessage";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { getPointsBalance } from "@/lib/landing";
import { renewAcademyMember, renewPoints } from "./actions";

const TABS = [
  { id: "activos", label: "Activos" },
  { id: "cobrar", label: "Por cobrar" },
  { id: "vencidos", label: "Vencidos" },
  { id: "cancelados", label: "Cancelados" },
  { id: "todos", label: "Todos" },
] as const;

const TO_COLLECT: MemberState[] = ["pronto", "hoy", "gracia", "vencido", "sin_fecha"];
/** Si la tasa del día no carga, se usa una aproximada. */
const FALLBACK_COP_PER_USD = 3700;

export default async function MembershipControlPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; canal?: string; q?: string; ok?: string; error?: string }>;
}) {
  const { estado, canal, q, ok, error } = await searchParams;
  const tab = TABS.some((t) => t.id === estado) ? estado! : "activos";
  const { supabase } = await requireAdmin();
  const [{ data, error: tableError }, liveRate, { data: syncRows }] = await Promise.all([
    supabase.from("academy_members").select("*").order("paid_until", { ascending: true, nullsFirst: false }).order("full_name"),
    getCopPerUsd(),
    supabase.from("academy_sync_runs").select("ran_at, summary").order("ran_at", { ascending: false }).limit(1),
  ]);
  const lastSync = (syncRows ?? [])[0] as { ran_at: string; summary: string | null } | undefined;
  const copPerUsd = liveRate ?? FALLBACK_COP_PER_USD;
  const today = todayBogota();
  const all = ((data ?? []) as AcademyMember[]).map((m) => ({ ...m, ...memberState(m, today) }));

  const profileIds = all.map((m) => m.profile_id).filter(Boolean) as string[];
  const { data: profiles } = profileIds.length
    ? await createAdminClient().from("profiles").select("id, role, active, access_until").in("id", profileIds)
    : { data: [] as { id: string; role: string; active: boolean; access_until: string | null }[] };
  const profileOf = (id: string | null) => profiles?.find((p) => p.id === id);
  const kitIds = (profiles ?? []).filter((p) => p.role === "kit" && p.active).map((p) => p.id);
  const balances = new Map(await Promise.all(kitIds.map(async (id) => [id, await getPointsBalance(supabase, id)] as const)));

  const live = all.filter((m) => m.state !== "cancelado" && m.state !== "vencido");
  const count = (s: MemberState[]) => all.filter((m) => s.includes(m.state)).length;
  const monthly = live.reduce(
    (sum, m) => {
      const v = monthlyValue(m, copPerUsd);
      return { usd: sum.usd + v.usd, cop: sum.cop + v.cop };
    },
    { usd: 0, cop: 0 },
  );
  const weekCount = all.filter((m) => m.state === "pronto" || m.state === "hoy").length;

  let members = all.filter((m) =>
    tab === "activos" ? m.state !== "cancelado" && m.state !== "vencido"
    : tab === "cobrar" ? TO_COLLECT.includes(m.state)
    : tab === "vencidos" ? m.state === "vencido"
    : tab === "cancelados" ? m.state === "cancelado"
    : true,
  );
  if (canal) members = members.filter((m) => m.channel === canal);
  if (q) {
    const term = q.toLowerCase();
    members = members.filter((m) => `${m.full_name} ${m.email ?? ""} ${m.skool_name ?? ""} ${m.whatsapp ?? ""}`.toLowerCase().includes(term));
  }

  const params = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { estado: tab, canal, q, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/miembros/control?${p.toString()}`;
  };
  const returnTo = params({});

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/miembros" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Miembros
      </Link>
      <PageHeader
        title="Control de membresías"
        description="Todos tus alumnos (Skool, Whop, Nequi…), hasta cuándo pagaron y a quién cobrar. Al renovar, su Kit COD se extiende solo (fecha de pago + 3 días de gracia)."
      >
        <Link href="/miembros/control/finanzas" className="btn btn-secondary">
          <BarChart3 className="size-4" /> Finanzas
        </Link>
        <Link href="/miembros/control/consumo-ia" className="btn btn-secondary">
          <Sparkles className="size-4" /> Consumo de IA
        </Link>
        <Link href="/miembros/control/nuevo" className="btn btn-primary">
          <Plus className="size-4" /> Agregar alumno
        </Link>
      </PageHeader>

      {tableError && <div className="mb-6"><FormMessage error="Falta aplicar la actualización de la base de datos (upgrade-23-control-membresias.sql)." /></div>}
      {ok && <div className="mb-4"><FormMessage success={ok} /></div>}
      {error && <div className="mb-4"><FormMessage error={error} /></div>}

      <p className="mb-4 text-xs text-zinc-500">
        {lastSync ? (
          <>
            🔄 Datos de Skool y Whop actualizados el{" "}
            {new Date(lastSync.ran_at).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" })}
            {lastSync.summary && <> · {lastSync.summary}</>}
          </>
        ) : (
          "🔄 La revisión diaria de Skool y Whop aún no ha corrido."
        )}
      </p>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs text-zinc-500">Alumnos activos</p>
          <p className="text-2xl font-bold">{live.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-zinc-500">Ingreso mensual (bruto)</p>
          <p className="text-2xl font-bold">US${Math.round(monthly.usd).toLocaleString("es-CO")}</p>
          <p className="text-xs text-zinc-500">≈ ${Math.round(monthly.cop).toLocaleString("es-CO")} COP</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-zinc-500">Cobran en los próximos 7 días</p>
          <p className="text-2xl font-bold">{weekCount}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-zinc-500">En gracia / vencidos</p>
          <p className={cn("text-2xl font-bold", count(["gracia", "vencido"]) > 0 && "text-red-700")}>
            {count(["gracia"])} / {count(["vencido"])}
          </p>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={params({ estado: t.id })}
            className={cn("rounded-full px-3 py-1.5 text-sm font-medium", tab === t.id ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200")}
          >
            {t.label}
            {t.id === "cobrar" && count(TO_COLLECT) > 0 && <span className="ml-1.5 text-xs opacity-80">{count(TO_COLLECT)}</span>}
          </Link>
        ))}
      </div>

      <form className="mb-4 flex flex-wrap gap-2">
        <input type="hidden" name="estado" value={tab} />
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-400" />
          <input name="q" defaultValue={q} placeholder="Buscar por nombre, correo o WhatsApp" className="input pl-9" />
        </div>
        <select name="canal" defaultValue={canal ?? ""} className="input w-auto">
          <option value="">Todos los medios de pago</option>
          {CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <button className="btn btn-secondary">Filtrar</button>
      </form>

      {members.length === 0 ? (
        <EmptyState icon={<Users className="size-10" />} title="No hay alumnos aquí">
          {all.length === 0 ? "Agrega tu primer alumno con el botón de arriba." : "Prueba con otra pestaña o filtro."}
        </EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-100 text-left text-xs font-semibold text-zinc-500">
              <tr>
                <th className="px-4 py-3">Alumno</th>
                <th className="px-4 py-3">Paga por</th>
                <th className="px-4 py-3">Valor</th>
                <th className="px-4 py-3">Pagado hasta</th>
                <th className="px-4 py-3">Kit COD</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {members.map((m) => {
                const info = STATE_INFO[m.state];
                const profile = profileOf(m.profile_id);
                const wa = whatsappLink(m, m.state);
                const needsContact = TO_COLLECT.includes(m.state) && m.state !== "sin_fecha";
                const months = monthsOf(m.interval_days);
                return (
                  <tr key={m.id} className="align-top hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <Link href={`/miembros/control/${m.id}`} className="font-semibold hover:underline">{m.full_name}</Link>
                      <span className="block max-w-56 truncate text-xs text-zinc-500">
                        {m.email ?? (m.whatsapp || "Sin correo")}
                        {m.skool_name && m.skool_name !== m.full_name && <> · Skool: {m.skool_name}</>}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {channelLabel(m.channel)}
                      <span className="block text-xs text-zinc-500">{m.channel === "gratis" ? "—" : isAutoChannel(m.channel) ? "Se cobra solo" : "Cobro manual"}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {Number(m.price) > 0 ? formatMoney(Number(m.price), m.currency) : "—"}
                      <span className="block text-xs text-zinc-500">{planLabel(m.interval_days)}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-medium">{formatDay(m.paid_until)}</span>
                      <span className="mt-1 flex items-center gap-1">
                        <span className={cn("chip", info.className)}>{info.label}</span>
                        <span className="text-xs text-zinc-500">{stateDetail(m.state, m.days)}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-zinc-600">
                      {!profile ? (
                        <span className="text-zinc-400">Sin cuenta</span>
                      ) : profile.role !== "kit" ? (
                        <span>Acceso completo</span>
                      ) : !profile.active ? (
                        <span className="text-red-700">Sin acceso</span>
                      ) : (
                        <>
                          <span className="block">Hasta {profile.access_until ? new Date(profile.access_until).toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "America/Bogota" }) : "siempre"}</span>
                          {balances.get(profile.id) && (
                            <span className="block text-zinc-500">
                              Puntos: {balances.get(profile.id)!.balance} de {balances.get(profile.id)!.allowance}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {m.state !== "cancelado" && m.channel !== "gratis" && (
                          <form action={renewAcademyMember}>
                            <input type="hidden" name="id" value={m.id} />
                            <input type="hidden" name="months" value={months} />
                            <input type="hidden" name="return_to" value={returnTo} />
                            <SubmitButton className="btn-sm" pendingText="...">
                              <RefreshCw className="size-3.5" /> Pagó {months === 1 ? "1 mes" : months === 12 ? "1 año" : `${months} meses`}
                            </SubmitButton>
                          </form>
                        )}
                        {profile?.role === "kit" && profile.active && (
                          <form action={renewPoints}>
                            <input type="hidden" name="profile_id" value={profile.id} />
                            <input type="hidden" name="name" value={m.full_name} />
                            <input type="hidden" name="return_to" value={returnTo} />
                            <SubmitButton className="btn-secondary btn-sm" pendingText="..." title="Le devuelve su bolsa completa de puntos de IA desde hoy">
                              <Sparkles className="size-3.5" /> Renovar puntos
                            </SubmitButton>
                          </form>
                        )}
                        {wa ? (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noreferrer"
                            className={cn("btn btn-sm", isOverdue(m.state) ? "bg-emerald-600 text-white hover:bg-emerald-700" : "btn-secondary")}
                            title="Abre WhatsApp con el mensaje listo"
                          >
                            <MessageCircle className="size-3.5" /> {isOverdue(m.state) ? "Cobrar por WhatsApp" : needsContact ? "Recordar" : "WhatsApp"}
                          </a>
                        ) : needsContact ? (
                          <Link href={`/miembros/control/${m.id}#whatsapp`} className="btn btn-secondary btn-sm text-zinc-500" title="Agrega su número para escribirle con un clic">
                            <MessageCircle className="size-3.5" /> Falta WhatsApp
                          </Link>
                        ) : null}
                        <Link href={`/miembros/control/${m.id}`} className="btn btn-secondary btn-sm">Abrir</Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-zinc-500">
        «Pagó» registra un pago por el valor de su plan y mueve la fecha desde su día de cobro. Para otra fecha, otro valor o una nota, abre su ficha.
        {liveRate ? ` Dólar de hoy: $${Math.round(liveRate).toLocaleString("es-CO")} COP.` : ` Dólar aproximado: $${FALLBACK_COP_PER_USD.toLocaleString("es-CO")} COP.`}
      </p>
    </div>
  );
}
