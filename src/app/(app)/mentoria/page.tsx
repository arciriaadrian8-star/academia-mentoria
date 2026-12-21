import Link from "next/link";
import {
  BarChart3,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Circle,
  ClipboardCheck,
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
import { bookingEmbedUrl, CALL_COLUMNS, recordingEmbedUrl, type MentoringCall } from "@/lib/mentoria";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";
import { ConfirmButton } from "@/components/ConfirmButton";
import { FormMessage } from "@/components/FormMessage";
import { LocalTime } from "@/components/LocalTime";
import { Markdown } from "@/components/Markdown";
import { SubmitButton } from "@/components/SubmitButton";
import { deleteCall, saveMentoriaSettings, toggleTask } from "./actions";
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

type Student = { id: string; full_name: string | null; avatar_url: string | null; email: string | null };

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

  const [{ data, error }, points] = await Promise.all([
    supabase.from("mentoring_calls").select(CALL_COLUMNS).eq("student_id", user.id).order("starts_at", { ascending: false }),
    getPointsBalance(supabase, user.id),
  ]);
  const tableMissing = Boolean(error);
  const calls = (data ?? []) as MentoringCall[];
  const now = Date.now();
  const next = [...calls].reverse().find((c) => new Date(c.starts_at).getTime() > now - 60 * 60000);
  const done = calls.filter((c) => new Date(c.starts_at).getTime() <= now);
  const pending = calls.flatMap((c) => c.tasks).filter((t) => !t.done).length;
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
          <Stat label="Próxima llamada" value={next ? <LocalTime date={next.starts_at} /> : "Sin agendar"} />
          <Stat label="Llamadas hechas" value={done.length} />
          <Stat label="Tareas pendientes" value={pending} />
          <Stat label="Puntos IA este mes" value={points.balance == null ? "Ilimitados" : points.balance.toLocaleString("es")} />
        </div>
      </section>

      {tableMissing && (
        <FormMessage error="La mentoría se está activando. Vuelve a entrar en unos minutos." />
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

      {/* Llamadas */}
      <section>
        <SectionTitle icon={<PlayCircle className="size-5" />} title="Tus llamadas" hint="Grabación, resumen y tareas de cada sesión." />
        {calls.length === 0 ? (
          <div className="card px-6 py-12 text-center text-sm text-zinc-500">
            Aún no tienes llamadas. Agenda la primera arriba; después de cada sesión aquí verás la grabación y el resumen.
          </div>
        ) : (
          <div className="space-y-5">
            {calls.map((c, i) => (
              <CallCard key={c.id} call={c} number={calls.length - i} open={i === 0} />
            ))}
          </div>
        )}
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

function SectionTitle({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="mb-3">
      <h2 className="flex items-center gap-2 text-lg font-bold text-zinc-900">
        <span className="text-indigo-600">{icon}</span> {title}
      </h2>
      {hint && <p className="text-sm text-zinc-500">{hint}</p>}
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

function CallCard({ call, number, open, staff }: { call: MentoringCall; number: number; open?: boolean; staff?: boolean }) {
  const embed = recordingEmbedUrl(call.recording_url);
  const upcoming = new Date(call.starts_at).getTime() > Date.now();
  const doneTasks = call.tasks.filter((t) => t.done).length;
  return (
    <details open={open} className="card group overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:p-5">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold", upcoming ? "bg-amber-100 text-amber-700" : "bg-indigo-100 text-indigo-700")}>
          #{number}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-zinc-900">{call.title}</p>
          <p className="text-xs text-zinc-500">
            <LocalTime date={call.starts_at} />
            {upcoming ? " · Próxima" : call.recording_url ? " · Con grabación" : ""}
            {call.tasks.length > 0 && ` · Tareas ${doneTasks}/${call.tasks.length}`}
          </p>
        </div>
        <span className="text-zinc-400 transition group-open:rotate-90">›</span>
      </summary>
      <div className="space-y-5 border-t border-zinc-100 p-4 sm:p-5">
        {upcoming && call.meet_url && (
          <a href={call.meet_url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
            <Video className="size-4" /> Entrar a la llamada
          </a>
        )}
        {call.recording_url &&
          (embed ? (
            <div className="aspect-video overflow-hidden rounded-xl bg-black">
              <iframe src={embed} title={`Grabación: ${call.title}`} className="size-full border-0" allow="autoplay; fullscreen" allowFullScreen loading="lazy" />
            </div>
          ) : (
            <a href={call.recording_url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
              <PlayCircle className="size-4" /> Ver grabación
            </a>
          ))}
        {call.summary && (
          <div>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-zinc-500">Resumen</h3>
            <Markdown className="text-sm">{call.summary}</Markdown>
          </div>
        )}
        {call.tasks.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-zinc-500">Tareas</h3>
            <ul className="space-y-1.5">
              {call.tasks.map((t, i) => (
                <li key={i}>
                  <form action={toggleTask}>
                    <input type="hidden" name="id" value={call.id} />
                    <input type="hidden" name="index" value={i} />
                    <button type="submit" className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-zinc-50">
                      {t.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" /> : <Circle className="mt-0.5 size-4 shrink-0 text-zinc-300" />}
                      <span className={cn(t.done && "text-zinc-400 line-through")}>{t.text}</span>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!call.recording_url && !call.summary && call.tasks.length === 0 && !upcoming && (
          <p className="text-sm text-zinc-500">La grabación y el resumen aparecerán aquí después de la llamada.</p>
        )}
        {staff && (
          <div className="flex gap-2 border-t border-zinc-100 pt-4">
            <Link href={`/mentoria?alumno=${call.student_id}&editar=${call.id}#formulario`} className="btn btn-ghost text-sm">
              Editar
            </Link>
            <form action={deleteCall}>
              <input type="hidden" name="id" value={call.id} />
              <input type="hidden" name="student_id" value={call.student_id} />
              <ConfirmButton message="¿Borrar esta llamada?" className="btn btn-ghost text-sm text-red-600">
                Borrar
              </ConfirmButton>
            </form>
          </div>
        )}
      </div>
    </details>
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
  const admin = createAdminClient();
  const [{ data: studentsData }, { data: callsData, error }] = await Promise.all([
    admin.from("profiles").select("id, full_name, avatar_url, email").eq("role", "member").eq("active", true).order("full_name"),
    admin.from("mentoring_calls").select(CALL_COLUMNS).order("starts_at", { ascending: false }),
  ]);
  const students = (studentsData ?? []) as Student[];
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
        <aside className="card h-fit p-2">
          <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Alumnos ({students.length})</p>
          {students.length === 0 && (
            <p className="px-3 pb-3 text-sm text-zinc-500">
              No hay alumnos 1 a 1. En <Link href="/miembros" className="text-indigo-600 underline">Miembros</Link> ponles el rol «Miembro».
            </p>
          )}
          {students.map((s) => {
            const sc = allCalls.filter((c) => c.student_id === s.id);
            const upcoming = sc.some((c) => new Date(c.starts_at).getTime() > now);
            return (
              <Link
                key={s.id}
                href={`/mentoria?alumno=${s.id}`}
                className={cn("flex items-center gap-3 rounded-xl px-3 py-2", s.id === selected?.id ? "bg-indigo-50" : "hover:bg-zinc-50")}
              >
                <Avatar url={s.avatar_url} name={s.full_name ?? s.email ?? "?"} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-zinc-900">{s.full_name || s.email}</span>
                  <span className="block text-xs text-zinc-500">
                    {sc.length} llamada{sc.length === 1 ? "" : "s"}
                    {upcoming && " · próxima agendada"}
                  </span>
                </span>
              </Link>
            );
          })}
        </aside>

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
