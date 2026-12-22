"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActive, requireAdmin, requireStaff } from "@/lib/auth";
import { CURRENCIES, MILESTONES, parseTasks, weekStart, type MentoringTask } from "@/lib/mentoria";
import { safeUrl, str, strOrNull } from "@/lib/utils";

export type CallFormState = { error?: string; callId?: string; studentId?: string; generate?: boolean } | null;

/** Admin: guarda la página de reservas de Google Calendar y el mensaje de bienvenida. */
export async function saveMentoriaSettings(formData: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("settings")
    .update({
      mentoria_booking_url: safeUrl(strOrNull(formData, "mentoria_booking_url")),
      mentoria_welcome: strOrNull(formData, "mentoria_welcome")?.slice(0, 2000) ?? null,
    })
    .eq("id", 1);
  if (error) throw error;
  revalidatePath("/mentoria");
  redirect("/mentoria?guardado=1");
}

/** Staff: crea o edita una llamada 1 a 1 con su grabación, resumen y tareas. */
export async function saveCall(_prev: CallFormState, formData: FormData): Promise<CallFormState> {
  const { supabase, user } = await requireStaff();
  const id = str(formData, "id");
  const studentId = str(formData, "student_id");
  if (!studentId) return { error: "Elige el alumno." };
  const startsAt = new Date(str(formData, "starts_at"));
  if (Number.isNaN(startsAt.getTime())) return { error: "Elige la fecha y hora de la llamada." };
  const recording = strOrNull(formData, "recording_url");
  if (recording && !safeUrl(recording)) return { error: "El enlace de la grabación no es válido." };

  let previous: MentoringTask[] = [];
  if (id) {
    const { data } = await supabase.from("mentoring_calls").select("tasks").eq("id", id).maybeSingle();
    previous = (data?.tasks as MentoringTask[] | undefined) ?? [];
  }
  const row = {
    student_id: studentId,
    starts_at: startsAt.toISOString(),
    title: (str(formData, "title") || "Llamada 1 a 1").slice(0, 120),
    meet_url: safeUrl(strOrNull(formData, "meet_url")),
    recording_url: safeUrl(recording),
    summary: strOrNull(formData, "summary")?.slice(0, 20000) ?? null,
    tasks: parseTasks(str(formData, "tasks"), previous),
    transcript: strOrNull(formData, "transcript")?.slice(0, 400000) ?? null,
    updated_at: new Date().toISOString(),
  };
  const saved = id
    ? await supabase.from("mentoring_calls").update(row).eq("id", id).select("id").single()
    : await supabase.from("mentoring_calls").insert({ ...row, created_by: user.id }).select("id").single();
  if (saved.error) return { error: saved.error.message };
  revalidatePath("/mentoria", "layout");
  // Con transcripción y la casilla marcada, el navegador llama a la IA (puede tardar más que una acción del servidor).
  if (row.transcript && formData.get("generate") === "on") return { callId: saved.data.id, studentId, generate: true };
  redirect(`/mentoria?alumno=${studentId}&guardado=1`);
}

export async function deleteCall(formData: FormData) {
  const { supabase } = await requireStaff();
  const studentId = str(formData, "student_id");
  const { error } = await supabase.from("mentoring_calls").delete().eq("id", str(formData, "id"));
  if (error) throw error;
  revalidatePath("/mentoria");
  redirect(`/mentoria?alumno=${studentId}`);
}

/** Alumno (o staff): marca una tarea como hecha o pendiente. */
export async function toggleTask(formData: FormData) {
  const { supabase } = await requireActive();
  const index = parseInt(str(formData, "index"), 10);
  if (!Number.isInteger(index)) return;
  const { error } = await supabase.rpc("toggle_mentoring_task", { p_call: str(formData, "id"), p_index: index });
  if (error) throw error;
  revalidatePath("/mentoria");
}

/** Alumno ve su propio progreso; el staff edita el de cualquier alumno. */
async function targetStudent(formData: FormData) {
  const session = await requireActive();
  const requested = str(formData, "student_id");
  const studentId = session.isStaff && requested ? requested : session.user.id;
  return { ...session, studentId };
}

const back = (isStaff: boolean, studentId: string, path = "/mentoria/progreso") => (isStaff ? `${path}?alumno=${studentId}` : path);

async function readProgress(supabase: Awaited<ReturnType<typeof requireActive>>["supabase"], studentId: string) {
  const { data } = await supabase.from("mentoring_progress").select("milestones").eq("student_id", studentId).maybeSingle();
  return (data?.milestones as Record<string, string> | undefined) ?? {};
}

export async function toggleMilestone(formData: FormData) {
  const { supabase, studentId, isStaff } = await targetStudent(formData);
  const key = str(formData, "key");
  if (!MILESTONES.some((m) => m.key === key)) return;
  const milestones = await readProgress(supabase, studentId);
  if (milestones[key]) delete milestones[key];
  else milestones[key] = new Date().toISOString();
  const { error } = await supabase
    .from("mentoring_progress")
    .upsert({ student_id: studentId, milestones, updated_at: new Date().toISOString() }, { onConflict: "student_id" });
  if (error) throw error;
  revalidatePath("/mentoria", "layout");
  redirect(back(isStaff, studentId));
}

export async function saveGoal(formData: FormData) {
  const { supabase, studentId, isStaff } = await targetStudent(formData);
  const currency = CURRENCIES.find((c) => c === str(formData, "currency")) ?? "COP";
  const row: Record<string, unknown> = {
    student_id: studentId,
    goal: strOrNull(formData, "goal")?.slice(0, 300) ?? null,
    currency,
    updated_at: new Date().toISOString(),
  };
  if (isStaff && formData.has("mentor_note")) row.mentor_note = strOrNull(formData, "mentor_note")?.slice(0, 2000) ?? null;
  const { error } = await supabase.from("mentoring_progress").upsert(row, { onConflict: "student_id" });
  if (error) throw error;
  revalidatePath("/mentoria", "layout");
  redirect(back(isStaff, studentId));
}

const num = (formData: FormData, key: string) => {
  const n = parseFloat(str(formData, key).replace(/[.\s]/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 1e12) : 0;
};

export async function saveCheckin(_prev: CallFormState, formData: FormData): Promise<CallFormState> {
  const { supabase, studentId, isStaff } = await targetStudent(formData);
  const week = /^\d{4}-\d{2}-\d{2}$/.test(str(formData, "week_start")) ? weekStart(new Date(`${str(formData, "week_start")}T12:00:00`)) : weekStart();
  const profitRaw = str(formData, "profit");
  const row: Record<string, unknown> = {
    student_id: studentId,
    week_start: week,
    orders: Math.round(num(formData, "orders")),
    revenue: num(formData, "revenue"),
    ad_spend: num(formData, "ad_spend"),
    profit: profitRaw ? parseFloat(profitRaw.replace(/[.\s]/g, "").replace(",", ".")) || 0 : null,
    wins: strOrNull(formData, "wins")?.slice(0, 2000) ?? null,
    blockers: strOrNull(formData, "blockers")?.slice(0, 2000) ?? null,
  };
  if (isStaff && formData.has("mentor_note")) row.mentor_note = strOrNull(formData, "mentor_note")?.slice(0, 2000) ?? null;
  const { error } = await supabase.from("mentoring_checkins").upsert(row, { onConflict: "student_id,week_start" });
  if (error) return { error: error.message };
  revalidatePath("/mentoria", "layout");
  redirect(back(isStaff, studentId) + (isStaff ? "&" : "?") + "reporte=1");
}

export async function saveMentorNote(formData: FormData) {
  const { supabase } = await requireStaff();
  const studentId = str(formData, "student_id");
  const { error } = await supabase
    .from("mentoring_checkins")
    .update({ mentor_note: strOrNull(formData, "mentor_note")?.slice(0, 2000) ?? null })
    .eq("id", str(formData, "id"));
  if (error) throw error;
  revalidatePath("/mentoria/progreso");
  redirect(`/mentoria/progreso?alumno=${studentId}`);
}

/** Staff: crea o edita un recurso o una skill. */
export async function saveResource(formData: FormData) {
  const { supabase } = await requireStaff();
  const k = str(formData, "kind");
  const kind = k === "skill" || k === "kit" ? k : "recurso";
  const id = str(formData, "id");
  const row = {
    kind,
    title: (str(formData, "title") || "Sin título").slice(0, 150),
    description: strOrNull(formData, "description")?.slice(0, 1000) ?? null,
    category: strOrNull(formData, "category")?.slice(0, 60) ?? null,
    url: safeUrl(strOrNull(formData, "url")),
    content: strOrNull(formData, "content")?.slice(0, 60000) ?? null,
    student_id: kind === "kit" ? null : strOrNull(formData, "student_id"),
    position: parseInt(str(formData, "position"), 10) || 0,
  };
  const { error } = id ? await supabase.from("mentoring_resources").update(row).eq("id", id) : await supabase.from("mentoring_resources").insert(row);
  if (error) throw error;
  const path = resourcePath(kind);
  revalidatePath(path);
  redirect(`${path}?guardado=1`);
}

export async function deleteResource(formData: FormData) {
  const { supabase } = await requireStaff();
  const path = resourcePath(str(formData, "kind"));
  const { error } = await supabase.from("mentoring_resources").delete().eq("id", str(formData, "id"));
  if (error) throw error;
  revalidatePath(path);
  redirect(path);
}

function resourcePath(kind: string) {
  return kind === "skill" ? "/mentoria/skills" : kind === "kit" ? "/kit/recursos" : "/mentoria/recursos";
}
