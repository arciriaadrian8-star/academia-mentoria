/** Mentoría 1 a 1: tipos y ayudas para incrustar la agenda de Google y las grabaciones. */

export type MentoringTask = { text: string; done: boolean };

export interface MentoringCall {
  id: string;
  student_id: string;
  starts_at: string;
  title: string;
  meet_url: string | null;
  recording_url: string | null;
  summary: string | null;
  tasks: MentoringTask[];
  created_at: string;
}

export const CALL_COLUMNS = "id, student_id, starts_at, title, meet_url, recording_url, summary, tasks, created_at";

/** Página de reservas de Google Calendar lista para ir dentro de un iframe (null si no se puede incrustar). */
export function bookingEmbedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.hostname === "calendar.google.com" && u.pathname.includes("/appointments/")) {
      u.searchParams.set("gv", "true");
      return u.toString();
    }
    // Los enlaces cortos (calendar.app.google) redirigen y Google no deja abrirlos dentro de otra página.
    return null;
  } catch {
    return null;
  }
}

/** Reproductor incrustado para grabaciones de Google Drive (Meet), YouTube, Loom o Vimeo. */
export function recordingEmbedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "drive.google.com") {
      const id = u.pathname.match(/\/file\/d\/([^/]+)/)?.[1] ?? u.searchParams.get("id");
      return id ? `https://drive.google.com/file/d/${id}/preview` : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      const id = u.searchParams.get("v") ?? u.pathname.match(/\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (host === "youtu.be") return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    if (host === "loom.com") {
      const id = u.pathname.match(/\/(?:share|embed)\/([^/]+)/)?.[1];
      return id ? `https://www.loom.com/embed/${id}` : null;
    }
    if (host === "vimeo.com") {
      const id = u.pathname.match(/\/(\d+)/)?.[1];
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** Convierte el texto del formulario (una tarea por línea) en tareas, conservando las que ya estaban hechas. */
export function parseTasks(text: string, previous: MentoringTask[] = []): MentoringTask[] {
  return text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)]|\[[ xX]?\])\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 30)
    .map((t) => ({ text: t.slice(0, 300), done: previous.some((p) => p.text === t && p.done) }));
}
