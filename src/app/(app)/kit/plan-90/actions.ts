"use server";

import { revalidatePath } from "next/cache";
import { requireKit } from "@/lib/auth";
import { ALL_TASKS, START_KEY } from "@/lib/plan90";

const KEYS = new Set([START_KEY, ...ALL_TASKS.map((t) => t.key)]);

export async function togglePlanTask(key: string, done: boolean) {
  if (!KEYS.has(key)) return;
  const { supabase, user } = await requireKit();
  if (done) {
    await supabase.from("roadmap_progress").upsert({ user_id: user.id, task_key: key }, { onConflict: "user_id,task_key", ignoreDuplicates: true });
  } else {
    await supabase.from("roadmap_progress").delete().eq("user_id", user.id).eq("task_key", key);
  }
  revalidatePath("/kit/plan-90");
}

/** Reinicia el plan: borra el inicio y todas las tareas. */
export async function restartPlan() {
  const { supabase, user } = await requireKit();
  await supabase.from("roadmap_progress").delete().eq("user_id", user.id).like("task_key", "p90-%");
  revalidatePath("/kit/plan-90");
}
