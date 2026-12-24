import { requireKit } from "@/lib/auth";
import { START_KEY } from "@/lib/plan90";
import { PageHeader } from "@/components/PageHeader";
import { PlanBoard } from "./PlanBoard";

export const metadata = { title: "Plan de 90 días" };

export default async function Plan90Page() {
  const { supabase, user } = await requireKit();
  const { data } = await supabase.from("roadmap_progress").select("task_key, done_at").eq("user_id", user.id).like("task_key", "p90-%");
  const rows = (data ?? []) as { task_key: string; done_at: string }[];
  const startedAt = rows.find((r) => r.task_key === START_KEY)?.done_at ?? null;
  return (
    <>
      <PageHeader title="Plan de 90 días" description="Cumple la meta de cada semana y marca tus tareas. Tu avance se guarda solo." />
      <PlanBoard done={rows.map((r) => r.task_key)} startedAt={startedAt} />
    </>
  );
}
