import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Cierra los análisis colgados (más de 8 min) y libera los videos guardados para reintentar (más de 24 h).
 * Si el SQL de upgrade-15 aún no está aplicado, no hace nada y la página sigue funcionando.
 */
export async function guionHousekeeping(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc("ai_scripts_housekeeping");
  if (error || !Array.isArray(data) || data.length === 0) return;
  const paths = (data as unknown[]).map((p) => (typeof p === "string" ? p : Object.values(p as object)[0])).filter((p): p is string => typeof p === "string");
  if (paths.length) await supabase.storage.from("ai-videos").remove(paths);
}

/** Último momento en que se puede reintentar (el video se guarda 24 h). */
export function canRetry(row: { status: string; video_path: string | null; result: unknown; created_at: string }) {
  const r = (row.result ?? {}) as { _retry?: boolean; _attempts?: number };
  return (
    row.status === "error" &&
    Boolean(row.video_path) &&
    r._retry === true &&
    (r._attempts ?? 1) < 3 &&
    Date.now() - new Date(row.created_at).getTime() < 24 * 3600 * 1000
  );
}
