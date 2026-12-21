import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Student } from "./parts";

/** Alumnos 1 a 1 activos (rol «member»). Solo para el staff. */
export async function getStudents(): Promise<Student[]> {
  const { data } = await createAdminClient()
    .from("profiles")
    .select("id, full_name, avatar_url, email")
    .eq("role", "member")
    .eq("active", true)
    .order("full_name");
  return (data ?? []) as Student[];
}
