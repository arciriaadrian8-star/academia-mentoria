import Link from "next/link";
import { CheckCircle2, Circle, PlayCircle, Video } from "lucide-react";
import { recordingEmbedUrl, type MentoringCall } from "@/lib/mentoria";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LocalTime } from "@/components/LocalTime";
import { Markdown } from "@/components/Markdown";
import { deleteCall, toggleTask } from "./actions";

export type Student = { id: string; full_name: string | null; avatar_url: string | null; email: string | null };

export function SectionTitle({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="mb-3">
      <h2 className="flex items-center gap-2 text-lg font-bold text-zinc-900">
        <span className="text-indigo-600">{icon}</span> {title}
      </h2>
      {hint && <p className="text-sm text-zinc-500">{hint}</p>}
    </div>
  );
}

export function CallCard({ call, number, open, staff }: { call: MentoringCall; number: number; open?: boolean; staff?: boolean }) {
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


/** Selector de alumnos para el staff (barra lateral). */
export function StudentPicker({ students, selectedId, base, meta }: { students: Student[]; selectedId?: string; base: string; meta?: (s: Student) => string }) {
  return (
    <aside className="card h-fit p-2">
      <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Alumnos 1 a 1 ({students.length})</p>
      {students.length === 0 && (
        <p className="px-3 pb-3 text-sm text-zinc-500">
          No hay alumnos 1 a 1. En <Link href="/miembros" className="text-indigo-600 underline">Miembros</Link> ponles el rol «Miembro».
        </p>
      )}
      {students.map((s) => (
        <Link
          key={s.id}
          href={`${base}?alumno=${s.id}`}
          className={cn("flex items-center gap-3 rounded-xl px-3 py-2", s.id === selectedId ? "bg-indigo-50" : "hover:bg-zinc-50")}
        >
          <Avatar url={s.avatar_url} name={s.full_name ?? s.email ?? "?"} size={32} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-zinc-900">{s.full_name || s.email}</span>
            {meta && <span className="block text-xs text-zinc-500">{meta(s)}</span>}
          </span>
        </Link>
      ))}
    </aside>
  );
}
