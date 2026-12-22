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
  transcript?: string | null;
  created_at: string;
}

export const CALL_COLUMNS = "id, student_id, starts_at, title, meet_url, recording_url, summary, tasks, transcript, created_at";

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

/** Ruta de la mentoría: etapas que el alumno va marcando (el mentor también puede). */
export const MILESTONES = [
  { key: "meta", title: "Meta y plan definidos", hint: "Tienes clara tu meta de facturación y el plan de 90 días." },
  { key: "producto", title: "Producto ganador validado", hint: "Elegiste el producto con datos: ventas, competencia y margen." },
  { key: "tienda", title: "Tienda y landing listas", hint: "Tienda configurada, landing que vende y formulario COD probado." },
  { key: "creativos", title: "Creativos listos", hint: "Mínimo 5 creativos con ángulos distintos." },
  { key: "campana", title: "Primera campaña activa", hint: "Campaña de prueba corriendo con presupuesto y pixel bien configurados." },
  { key: "ventas", title: "Primeras 10 ventas", hint: "Llegaron tus primeros pedidos y despachaste con tu proveedor." },
  { key: "rentable", title: "Producto rentable", hint: "ROAS por encima de tu punto de equilibrio durante 2 semanas." },
  { key: "escala", title: "Escalando", hint: "Más de 50 pedidos a la semana con efectividad de entrega sana." },
] as const;

export type MilestoneKey = (typeof MILESTONES)[number]["key"];

export interface MentoringProgress {
  student_id: string;
  milestones: Partial<Record<MilestoneKey, string>>;
  goal: string | null;
  currency: string;
  mentor_note: string | null;
}

export interface Checkin {
  id: string;
  student_id: string;
  week_start: string;
  orders: number;
  revenue: number;
  ad_spend: number;
  profit: number | null;
  wins: string | null;
  blockers: string | null;
  mentor_note: string | null;
}

export interface MentoringResource {
  id: string;
  kind: "recurso" | "skill" | "kit";
  title: string;
  description: string | null;
  category: string | null;
  url: string | null;
  content: string | null;
  student_id: string | null;
  position: number;
}

export const CURRENCIES = ["COP", "MXN", "USD", "CLP", "PEN", "GTQ", "EUR"] as const;

/** Lunes de la semana de una fecha (YYYY-MM-DD). */
export function weekStart(d = new Date()) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (x.getUTCDay() + 6) % 7;
  x.setUTCDate(x.getUTCDate() - day);
  return x.toISOString().slice(0, 10);
}

export const money = (n: number | null | undefined, currency = "COP") =>
  n == null ? "—" : `${new Intl.NumberFormat("es", { maximumFractionDigits: 0 }).format(n)} ${currency}`;

export function progressPercent(p: Pick<MentoringProgress, "milestones"> | null | undefined) {
  if (!p) return 0;
  return Math.round((MILESTONES.filter((m) => p.milestones?.[m.key]).length / MILESTONES.length) * 100);
}

/** Etapa actual: la primera sin completar. */
export function currentStage(p: Pick<MentoringProgress, "milestones"> | null | undefined) {
  return MILESTONES.find((m) => !p?.milestones?.[m.key]) ?? null;
}
