import Link from "next/link";
import { CheckCircle2, Circle, PlayCircle, Video } from "lucide-react";
import { requireActive } from "@/lib/auth";
import { CALL_COLUMNS, recordingEmbedUrl, type MentoringCall } from "@/lib/mentoria";
import { cn } from "@/lib/utils";
import { LocalTime } from "@/components/LocalTime";
import { Markdown } from "@/components/Markdown";
import { toggleTask } from "../actions";
import { StudentPicker } from "../parts";
import { getStudents } from "../students";

export const metadata = { title: "Grabaciones · Mentoría 1 a 1" };

export default async function GrabacionesPage({ searchParams }: { searchParams: Promise<{ id?: string; alumno?: string }> }) {
  const { id, alumno } = await searchParams;
  const { supabase, user, isStaff } = await requireActive();
  const students = isStaff ? await getStudents() : [];
  const studentId = isStaff ? alumno : user.id;

  let calls: MentoringCall[] = [];
  if (studentId) {
    const { data } = await supabase.from("mentoring_calls").select(CALL_COLUMNS).eq("student_id", studentId).order("starts_at", { ascending: true });
    calls = (data ?? []) as MentoringCall[];
  }
  const now = Date.now();
  const past = calls.filter((c) => new Date(c.starts_at).getTime() <= now);
  const current = calls.find((c) => c.id === id) ?? past[past.length - 1] ?? calls[0];
  const base = isStaff && studentId ? `/mentoria/grabaciones?alumno=${studentId}&` : "/mentoria/grabaciones?";
  const watched = past.filter((c) => c.recording_url).length;

  const content = !current ? (
    <div className="card px-6 py-16 text-center">
      <PlayCircle className="mx-auto size-10 text-zinc-300" />
      <p className="mt-3 font-semibold text-zinc-900">{isStaff && !studentId ? "Elige un alumno" : "Aún no hay grabaciones"}</p>
      <p className="mt-1 text-sm text-zinc-500">
        {isStaff ? "Las llamadas se cargan en «Mi mentoría»." : "Después de cada llamada aquí aparece la grabación con su resumen y tus tareas."}
      </p>
    </div>
  ) : (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-5">
        <Player call={current} />
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Llamada {calls.indexOf(current) + 1} de {calls.length}</p>
          <h1 className="mt-1 text-2xl font-bold text-zinc-900">{current.title}</h1>
          <p className="text-sm text-zinc-500"><LocalTime date={current.starts_at} /></p>
        </div>
        {current.summary ? (
          <div className="card p-5">
            <h2 className="mb-3 font-bold text-zinc-900">Resumen de la llamada</h2>
            <Markdown className="text-sm">{current.summary}</Markdown>
          </div>
        ) : null}
        {current.tasks.length > 0 && (
          <div className="card p-5">
            <h2 className="mb-3 font-bold text-zinc-900">
              Tareas · {current.tasks.filter((t) => t.done).length}/{current.tasks.length}
            </h2>
            <ul className="space-y-1">
              {current.tasks.map((t, i) => (
                <li key={i}>
                  <form action={toggleTask}>
                    <input type="hidden" name="id" value={current.id} />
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
      </div>

      {/* Módulos = llamadas */}
      <aside className="card h-fit overflow-hidden lg:sticky lg:top-28">
        <div className="border-b border-zinc-100 p-4">
          <p className="font-bold text-zinc-900">Tus sesiones</p>
          <p className="text-xs text-zinc-500">{watched} grabación{watched === 1 ? "" : "es"} · {calls.length} llamada{calls.length === 1 ? "" : "s"}</p>
        </div>
        <ol className="max-h-[70vh] overflow-y-auto p-2">
          {calls.map((c, i) => {
            const upcoming = new Date(c.starts_at).getTime() > now;
            const done = c.tasks.length > 0 && c.tasks.every((t) => t.done);
            return (
              <li key={c.id}>
                <Link
                  href={`${base}id=${c.id}`}
                  className={cn("flex items-start gap-3 rounded-xl px-3 py-2.5", c.id === current.id ? "bg-indigo-50" : "hover:bg-zinc-50")}
                >
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                      c.id === current.id ? "bg-indigo-600 text-white" : done ? "bg-emerald-100 text-emerald-700" : "bg-zinc-100 text-zinc-600",
                    )}
                  >
                    {done ? "✓" : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-zinc-900">{c.title}</span>
                    <span className="block text-xs text-zinc-500">
                      <LocalTime date={c.starts_at} withWeekday={false} />
                      {upcoming ? " · Próxima" : c.recording_url ? " · ▶ Grabación" : ""}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </aside>
    </div>
  );

  if (!isStaff) return content;
  return (
    <div className="grid gap-6 xl:grid-cols-[16rem_1fr]">
      <StudentPicker students={students} selectedId={studentId} base="/mentoria/grabaciones" />
      <div className="min-w-0">{content}</div>
    </div>
  );
}

function Player({ call }: { call: MentoringCall }) {
  const embed = recordingEmbedUrl(call.recording_url);
  const upcoming = new Date(call.starts_at).getTime() > Date.now();
  if (embed) {
    return (
      <div className="aspect-video overflow-hidden rounded-2xl bg-black shadow-lg">
        <iframe src={embed} title={`Grabación: ${call.title}`} className="size-full border-0" allow="autoplay; fullscreen" allowFullScreen />
      </div>
    );
  }
  return (
    <div className="grid aspect-video place-items-center rounded-2xl bg-gradient-to-br from-zinc-900 to-indigo-950 text-center text-white">
      <div className="px-6">
        <Video className="mx-auto size-10 text-indigo-300" />
        <p className="mt-3 font-semibold">{upcoming ? "Esta llamada aún no ocurre" : call.recording_url ? "Grabación disponible" : "La grabación se está procesando"}</p>
        {upcoming && call.meet_url && (
          <a href={call.meet_url} target="_blank" rel="noopener noreferrer" className="btn mt-4 bg-white text-zinc-900">Entrar a la llamada</a>
        )}
        {!embed && call.recording_url && (
          <a href={call.recording_url} target="_blank" rel="noopener noreferrer" className="btn mt-4 bg-white text-zinc-900">Ver grabación</a>
        )}
      </div>
    </div>
  );
}
