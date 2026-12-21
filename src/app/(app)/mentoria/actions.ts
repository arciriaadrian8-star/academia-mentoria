"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActive, requireAdmin, requireStaff } from "@/lib/auth";
import { parseTasks, type MentoringTask } from "@/lib/mentoria";
import { safeUrl, str, strOrNull } from "@/lib/utils";

export type CallFormState = { error?: string } | null;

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
    updated_at: new Date().toISOString(),
  };
  const { error } = id
    ? await supabase.from("mentoring_calls").update(row).eq("id", id)
    : await supabase.from("mentoring_calls").insert({ ...row, created_by: user.id });
  if (error) return { error: error.message };
  revalidatePath("/mentoria");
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
