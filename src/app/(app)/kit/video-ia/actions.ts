"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireKit } from "@/lib/auth";
import { COUNTRIES, VIDEO_FORMATS } from "@/lib/kit";
import { str, strOrNull } from "@/lib/utils";


export type ScriptState = { error?: string } | null;

export async function createScript(_prev: ScriptState, formData: FormData): Promise<ScriptState> {
  const { supabase, user, isStaff } = await requireKit();
  const product = str(formData, "product");
  const description = str(formData, "description");
  const videoPath = str(formData, "video_path");
  if (product.length < 2) return { error: "Escribe el nombre del producto." };
  if (description.length < 5) return { error: "Describe el producto (qué es y qué problema resuelve)." };
  if (!videoPath.startsWith(`${user.id}/`)) return { error: "Primero sube el video." };

  if (!isStaff) {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    // Los análisis que fallaron no gastan cupo.
    const { count } = await supabase
      .from("ai_scripts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .neq("status", "error")
      .gte("created_at", since);
    if ((count ?? 0) >= 5) {
      await supabase.storage.from("ai-videos").remove([videoPath]);
      return { error: "Llegaste al límite de 5 análisis por día. Vuelve mañana." };
    }
  }

  const country = COUNTRIES.includes(str(formData, "country") as (typeof COUNTRIES)[number]) ? str(formData, "country") : "Colombia";
  const format = VIDEO_FORMATS.some((f) => f.id === str(formData, "format")) ? str(formData, "format") : "mismo";

  const { data, error } = await supabase
    .from("ai_scripts")
    .insert({
      user_id: user.id,
      product: product.slice(0, 120),
      description: description.slice(0, 1500),
      country,
      price: strOrNull(formData, "price")?.slice(0, 40) ?? null,
      offer: strOrNull(formData, "offer")?.slice(0, 200) ?? null,
      format,
      video_path: videoPath,
    })
    .select("id")
    .single();
  if (error) return { error: `No se pudo crear: ${error.message}` };

  // La función responde de inmediato y sigue trabajando en segundo plano.
  const { error: invokeError } = await supabase.functions.invoke("analizar-video", { body: { id: data.id } });
  if (invokeError) {
    // Si la función ni siquiera arrancó, no dejamos un guion «Analizando…» huérfano.
    const { data: row } = await supabase.from("ai_scripts").select("status, result").eq("id", data.id).maybeSingle();
    if (row?.status === "procesando" && !row.result) {
      await supabase.from("ai_scripts").delete().eq("id", data.id);
      await supabase.storage.from("ai-videos").remove([videoPath]);
      return { error: "No pudimos conectar con la IA en este momento. Espera un minuto y vuelve a intentarlo." };
    }
  }
  revalidatePath("/kit/video-ia");
  redirect(`/kit/video-ia/${data.id}`);
}

export async function deleteScript(formData: FormData) {
  const { supabase } = await requireKit();
  await supabase.from("ai_scripts").delete().eq("id", str(formData, "id"));
  revalidatePath("/kit/video-ia");
  redirect("/kit/video-ia");
}

/** Reintenta un guion que falló, con el mismo video (se guarda 24 h). */
export async function retryScript(formData: FormData) {
  const { supabase } = await requireKit();
  const id = str(formData, "id");
  const { error } = await supabase.functions.invoke("analizar-video", { body: { id, retry: true } });
  if (error) {
    let message = "No se pudo reintentar. Espera un minuto y vuelve a probar.";
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      const body = await ctx.json().catch(() => null);
      if (body?.error && typeof body.error === "string") message = body.error;
    }
    redirect(`/kit/video-ia/${id}?aviso=${encodeURIComponent(message)}`);
  }
  revalidatePath("/kit/video-ia");
  redirect(`/kit/video-ia/${id}`);
}
