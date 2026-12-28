"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireKit } from "@/lib/auth";
import { COUNTRIES } from "@/lib/kit";
import { VOICE_BUCKET, VOICES, type PackVoice } from "@/lib/videoPacks";
import { str, strOrNull } from "@/lib/utils";

export type VideoPackState = { error?: string } | null;

export async function createVideoPack(_prev: VideoPackState, formData: FormData): Promise<VideoPackState> {
  const { supabase, user } = await requireKit();
  const product = str(formData, "product");
  const description = str(formData, "description");
  if (product.length < 2) return { error: "Escribe el nombre del producto." };
  if (description.length < 10) return { error: "Describe tu producto con un poco más de detalle (qué es, qué problema resuelve y para quién)." };

  const { data, error } = await supabase
    .from("ai_video_packs")
    .insert({
      user_id: user.id,
      product: product.slice(0, 120),
      description: description.slice(0, 2000),
      country: COUNTRIES.includes(str(formData, "country") as (typeof COUNTRIES)[number]) ? str(formData, "country") : "Colombia",
      offer: strOrNull(formData, "offer")?.slice(0, 200) ?? null,
    })
    .select("id")
    .single();
  if (error) {
    return { error: /ai_video_packs/.test(error.message) ? "El Creador de videos aún no está activado. Avísale a tu mentor." : `No se pudo crear: ${error.message}` };
  }

  const { error: invokeError } = await supabase.functions.invoke("crear-video-producto", { body: { id: data.id } });
  if (invokeError) {
    const { data: row } = await supabase.from("ai_video_packs").select("status, result, error").eq("id", data.id).maybeSingle();
    if (row?.status === "error" || (row?.status === "procesando" && !row.result)) {
      await supabase.from("ai_video_packs").delete().eq("id", data.id);
      return { error: row.error || "No pudimos conectar con la IA en este momento. Espera un minuto y vuelve a intentarlo." };
    }
  }
  revalidatePath("/kit/video-producto");
  redirect(`/kit/video-producto/${data.id}`);
}

export async function createVoice(id: string, voice: string): Promise<{ error?: string }> {
  const { supabase } = await requireKit();
  if (!VOICES.some((v) => v.id === voice)) return { error: "Elige una voz." };
  const { error } = await supabase.functions.invoke("crear-video-producto", { body: { id, action: "voz", voice } });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const body = typeof ctx?.json === "function" ? await ctx.json().catch(() => null) : null;
    return { error: typeof body?.error === "string" ? body.error : "No se pudo generar la voz. Espera un minuto y vuelve a intentarlo." };
  }
  revalidatePath(`/kit/video-producto/${id}`);
  return {};
}

export async function deleteVideoPack(formData: FormData) {
  const { supabase, user } = await requireKit();
  const id = str(formData, "id");
  const { data: row } = await supabase.from("ai_video_packs").select("voice").eq("id", id).eq("user_id", user.id).maybeSingle();
  const files = (row?.voice as PackVoice | null)?.archivos;
  if (files?.length) await supabase.storage.from(VOICE_BUCKET).remove(files);
  await supabase.from("ai_video_packs").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/kit/video-producto");
  redirect("/kit/video-producto");
}
