import Link from "next/link";
import {
  BarChart3,
  CalendarCheck,
  CalendarPlus,
  ArrowRight,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Flag,
  Crown,
  ExternalLink,
  LayoutTemplate,
  Megaphone,
  MessagesSquare,
  PlayCircle,
  Trophy,
  Video,
} from "lucide-react";
import { getSettings, requireActive } from "@/lib/auth";
import { getPointsBalance } from "@/lib/landing";
import { bookingEmbedUrl, CALL_COLUMNS, currentStage, progressPercent, type MentoringCall, type MentoringProgress } from "@/lib/mentoria";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";
import { FormMessage } from "@/components/FormMessage";
import { LocalTime } from "@/components/LocalTime";
import { SubmitButton } from "@/components/SubmitButton";
import { saveMentoriaSettings, toggleTask } from "./actions";
import { CallCard, SectionTitle, StudentPicker, type Student } from "./parts";
import { getStudents } from "./students";
import { CallForm } from "./CallForm";

export const metadata = { title: "Mentoría 1 a 1" };

const PRO_TOOLS = [
  { href: "/kit/ganadores", label: "Productos ganadores", icon: Trophy },
  { href: "/kit/ganadores/anuncios", label: "Biblioteca de anuncios", icon: Megaphone },
  { href: "/kit/landing", label: "Landing con IA", icon: LayoutTemplate },
  { href: "/kit/creativos", label: "Estudio de creativos", icon: Video },
  { href: "/kit/respuestas", label: "Respuestas que venden", icon: MessagesSquare },
  { href: "/kit/campanas", label: "Analizador de campañas", icon: BarChart3 },
  { href: "/kit/revision", label: "Revisión de tienda", icon: ClipboardCheck },
];

export default async function MentoriaPage({
  searchParams,
}: {
  searchParams: Promise<{ alumno?: string; editar?: string; guardado?: string }>;
}) {
  const { alumno, editar, guardado } = await searchParams;
  const { supabase, user, profile, isStaff, isAdmin } = await requireActive();
  const settings = await getSettings();

  if (isStaff) {
    return (
      <StaffView
        settings={settings}
        isAdmin={isAdmin}
        studentId={alumno}
        editId={editar}
        saved={Boolean(guardado)}
      />
    );
  }

  const [{ data, error }, points, { data: progressRow }] = await Promise.all([
    supabase.from("mentoring_calls").select(CALL_COLUMNS).eq("student_id", user.id).order("starts_at", { ascending: false }),
    getPointsBalance(supabase, user.id),
    supabase.from("mentoring_progress").select("student_id, milestones, goal, currency, mentor_note").eq("student_id", user.id).maybeSingle(),
  ]);
  const progress = progressRow as MentoringProgress | null;
  const percent = progressPercent(progress);
  const stage = currentStage(progress);
  const tableMissing = Boolean(error);
  const calls = (data ?? []) as MentoringCall[];
  const now = Date.now();
  const next = [...calls].reverse().find((c) => new Date(c.starts_at).getTime() > now - 60 * 60000);
  const done = calls.filter((c) => new Date(c.starts_at).getTime() <= now);
  const pendingTasks = calls.flatMap((c) => c.tasks.map((t, index) => ({ ...t, index, call: c }))).filter((t) => !t.done);
  const pending = pendingTasks.length;
  const last = done[0];
  const firstName = profile.full_name?.split(" ")[0] ?? "";

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-900 to-indigo-950 p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/30">
              <Crown className="size-3.5" /> Mentoría 1 a 1 · Pro
            </span>
            <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Hola{firstName ? `, ${firstName}` : ""} 👋</h1>
            <p className="mt-2 max-w-xl text-sm text-zinc-300">
              {settings.mentoria_welcome ||
                "Este es tu espacio privado: agenda tus llamadas, repasa las grabaciones y resúmenes, y cumple las tareas de cada sesión."}
            </p>
          </div>
          <a href="#agendar" className="btn bg-white text-zinc-900 hover:bg-zinc-100">
            <CalendarPlus className="size-4" /> Agendar llamada
          </a>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Tu ruta" value={`${percent}%`} />
          <Stat label="Próxima llamada" value={next ? <LocalTime date={next.starts_at} /> : "Sin agendar"} />
          <Stat label="Tareas pendientes" value={pending} />
          <Stat label="Puntos IA este mes" value={points.balance == null ? "Ilimitados" : points.balance.toLocaleString("es")} />
        </div>
      </section>

      {tableMissing && (
        <FormMessage error="La mentoría se está activando. Vuelve a entrar en unos minutos." />
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Ruta */}
        <Link href="/mentoria/progreso" className="card group p-5 transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm font-semibold text-zinc-500"><Flag className="size-4 text-indigo-600" /> Tu ruta</p>
            <ArrowRight className="size-4 text-zinc-400 transition group-hover:translate-x-0.5" />
          </div>
          <p className="mt-3 text-3xl font-bold text-zinc-900">{percent}%</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100">
            <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-3 text-sm text-zinc-600">{stage ? <>Etapa actual: <strong>{stage.title}</strong></> : "¡Completaste la ruta! 🚀"}</p>
          {progress?.goal && <p className="mt-1 text-xs text-zinc-500">Meta: {progress.goal}</p>}
        </Link>

        {/* Última llamada */}
        <Link href={last ? `/mentoria/grabaciones?id=${last.id}` : "/mentoria/grabaciones"} className="card group p-5 transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm font-semibold text-zinc-500"><PlayCircle className="size-4 text-indigo-600" /> Última llamada</p>
            <ArrowRight className="size-4 text-zinc-400 transition group-hover:translate-x-0.5" />
          </div>
          {last ? (
            <>
              <p className="mt-3 font-bold text-zinc-900">{last.title}</p>
              <p className="text-xs text-zinc-500"><LocalTime date={last.starts_at} /></p>
              <p className="mt-2 line-clamp-3 text-sm text-zinc-600">{last.summary?.replace(/[#*_>-]/g, "").trim() || "La grabación y el resumen aparecerán aquí."}</p>
            </>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">Aún no tienes llamadas. Agenda la primera abajo.</p>
          )}
        </Link>

        {/* Tareas */}
        <div className="card p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-zinc-500"><CheckCircle2 className="size-4 text-indigo-600" /> Tareas pendientes</p>
          {pendingTasks.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">Estás al día. ✅</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {pendingTasks.slice(0, 5).map((t) => (
                <li key={`${t.call.id}-${t.index}`}>
                  <form action={toggleTask}>
                    <input type="hidden" name="id" value={t.call.id} />
                    <input type="hidden" name="index" value={t.index} />
                    <button type="submit" className="flex w-full items-start gap-2 rounded-lg px-1 py-1 text-left text-sm hover:bg-zinc-50">
                      <Circle className="mt-0.5 size-4 shrink-0 text-zinc-300" /> <span>{t.text}</span>
                    </button>
                  </form>
                </li>
              ))}
              {pendingTasks.length > 5 && <li className="px-1 text-xs text-zinc-500">y {pendingTasks.length - 5} más en Grabaciones</li>}
            </ul>
          )}
        </div>
      </div>

      {progress?.mentor_note && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm font-bold text-amber-800">📌 Nota de tu mentor</p>
          <p className="mt-1 whitespace-pre-line text-sm text-amber-900">{progress.mentor_note}</p>
        </div>
      )}

      {/* Agenda */}
      <section id="agendar" className="scroll-mt-20">
        <SectionTitle icon={<CalendarCheck className="size-5" />} title="Agenda tu llamada" hint="Elige un horario libre; te llega la invitación con el enlace de Meet a tu correo." />
        <Booking url={settings.mentoria_booking_url} />
      </section>

      {/* Herramienta Pro */}
      <section>
        <SectionTitle icon={<Crown className="size-5" />} title="Tu herramienta Pro" hint="Acceso completo al Kit COD de MakeDrop IA, con tu bolsa de puntos de mentoría." />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {PRO_TOOLS.map((t) => (
            <Link key={t.href} href={t.href} className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <t.icon className="size-5" />
              </span>
              <span className="text-sm font-semibold text-zinc-800">{t.label}</span>
            </Link>
          ))}
          <Link href="/kit" className="card flex items-center justify-center gap-2 p-4 text-sm font-semibold text-indigo-600 hover:bg-indigo-50">
            Ver todo el Kit →
          </Link>
        </div>
      </section>

    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="mt-1 truncate text-lg font-bold">{value}</p>
    </div>
  );
}

function Booking({ url }: { url: string | null | undefined }) {
  if (!url) {
    return <div className="card px-6 py-10 text-center text-sm text-zinc-500">Tu mentor todavía no ha abierto la agenda. Vuelve pronto.</div>;
  }
  const embed = bookingEmbedUrl(url);
  return (
    <div className="card overflow-hidden">
      {embed ? (
        <iframe src={embed} title="Agenda de citas" className="h-[680px] w-full border-0" loading="lazy" />
      ) : (
        <div className="px-6 py-10 text-center">
          <CalendarPlus className="mx-auto size-10 text-indigo-500" />
          <p className="mt-2 text-sm text-zinc-600">Abre la agenda, elige el horario y confirma con tu correo.</p>
        </div>
      )}
      <div className="flex justify-end border-t border-zinc-100 bg-zinc-50 px-4 py-2">
        <a href={url} target="_blank" rel="noopener noreferrer" className={cn("btn", embed ? "btn-ghost text-sm" : "btn-primary")}>
          Abrir en Google Calendar <ExternalLink className="size-4" />
        </a>
      </div>
    </div>
  );
}

async function StaffView({
  settings,
  isAdmin,
  studentId,
  editId,
  saved,
}: {
  settings: Awaited<ReturnType<typeof getSettings>>;
  isAdmin: boolean;
  studentId?: string;
  editId?: string;
  saved: boolean;
}) {
  const [students, { data: callsData, error }] = await Promise.all([
    getStudents(),
    createAdminClient().from("mentoring_calls").select(CALL_COLUMNS).order("starts_at", { ascending: false }),
  ]);
  const allCalls = (callsData ?? []) as MentoringCall[];
  const selected = students.find((s) => s.id === studentId);
  const calls = selected ? allCalls.filter((c) => c.student_id === selected.id) : [];
  const editing = calls.find((c) => c.id === editId);
  const now = Date.now();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-zinc-900">
            <Crown className="size-6 text-amber-500" /> Mentoría 1 a 1
          </h1>
          <p className="text-sm text-zinc-500">Alumnos 1 a 1 (rol «Miembro»): sube la grabación, el resumen y las tareas de cada llamada.</p>
        </div>
      </div>

      {error && <FormMessage error="Falta aplicar supabase/upgrade-24-mentoria-1a1.sql en la base de datos." />}
      {saved && <FormMessage success="Guardado." />}

      {isAdmin && (
        <details className="card p-5" open={!settings.mentoria_booking_url}>
          <summary className="cursor-pointer font-semibold text-zinc-900">Agenda de Google Calendar y bienvenida</summary>
          <form action={saveMentoriaSettings} className="mt-4 space-y-4">
            <div>
              <label className="label" htmlFor="mentoria_booking_url">Enlace de tu página de reservas</label>
              <input
                id="mentoria_booking_url"
                name="mentoria_booking_url"
                type="url"
                defaultValue={settings.mentoria_booking_url ?? ""}
                placeholder="https://calendar.google.com/calendar/appointments/schedules/..."
                className="input"
              />
              <p className="mt-1 text-xs text-zinc-500">
                En Google Calendar: tu Agenda de citas → Compartir → copia el enlace largo (calendar.google.com/…/appointments/schedules/…). Con ese
                enlace la agenda se ve dentro de la academia; el corto (calendar.app.google) solo abre en otra pestaña.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="mentoria_welcome">Mensaje de bienvenida (opcional)</label>
              <textarea id="mentoria_welcome" name="mentoria_welcome" rows={2} defaultValue={settings.mentoria_welcome ?? ""} className="input" />
            </div>
            <SubmitButton>Guardar</SubmitButton>
          </form>
        </details>
      )}

      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <StudentPicker
          students={students}
          selectedId={selected?.id}
          base="/mentoria"
          meta={(s) => {
            const sc = allCalls.filter((c) => c.student_id === s.id);
            return `${sc.length} llamada${sc.length === 1 ? "" : "s"}${sc.some((c) => new Date(c.starts_at).getTime() > now) ? " · próxima agendada" : ""}`;
          }}
        />

        <div className="space-y-5">
          {!selected ? (
            <div className="card px-6 py-14 text-center text-sm text-zinc-500">Elige un alumno para ver y cargar sus llamadas.</div>
          ) : (
            <>
              <div id="formulario" className="card scroll-mt-20 p-5">
                <h2 className="mb-4 font-bold text-zinc-900">
                  {editing ? "Editar llamada" : "Nueva llamada"} · {selected.full_name || selected.email}
                </h2>
                <CallForm key={editing?.id ?? "nueva"} studentId={selected.id} call={editing} />
                {editing && (
                  <Link href={`/mentoria?alumno=${selected.id}`} className="mt-3 inline-block text-sm text-zinc-500 underline">
                    Cancelar edición
                  </Link>
                )}
              </div>
              {calls.map((c, i) => (
                <CallCard key={c.id} call={c} number={calls.length - i} staff />
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
