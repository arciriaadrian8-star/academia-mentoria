"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";

/** El staff regala puntos o asigna un pago de Whop que no encontró cuenta. */
export async function giftPoints(email: string, points: number, note: string, unmatchedId?: string): Promise<{ error?: string; success?: string }> {
  const { supabase } = await requireStaff();
  const pts = Math.round(points);
  if (!email.trim() || !(pts > 0)) return { error: "Escribe el correo y los puntos." };
  const { data: p } = await supabase.from("profiles").select("id, full_name").ilike("email", email.trim()).maybeSingle();
  if (!p) return { error: "No hay ninguna cuenta con ese correo." };
  const { error } = await supabase.rpc("credit_topup", {
    p_user: p.id, p_points: pts, p_bonus: 0, p_usd: null, p_provider: unmatchedId ? "whop" : "admin",
    p_external: unmatchedId ?? `admin:${crypto.randomUUID()}`, p_note: note.trim() || null,
  });
  if (error) return { error: error.message };
  if (unmatchedId) await supabase.from("topup_unmatched").update({ resolved: true }).eq("external_id", unmatchedId);
  revalidatePath("/kit/puntos");
  return { success: `Listo: ${pts} puntos para ${p.full_name ?? email}.` };
}
