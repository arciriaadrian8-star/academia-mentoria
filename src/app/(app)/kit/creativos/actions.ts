"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireKit } from "@/lib/auth";
import { COUNTRIES } from "@/lib/kit";
import { CREATIVE_FOCUS } from "@/lib/creatives";
import { str, strOrNull } from "@/lib/utils";

export type CreativesState = { error?: string } | null;

export async function createCreatives(_prev: CreativesState, formData: FormData): Promise<CreativesState> {
  const { supabase, user } = await requireKit();
  const product = str(formData, "product");
  const description = str(formData, "description");
  if (product.length < 2) return { error: "Escribe el nombre del producto." };
  if (description.length < 10) return { error: "Describe tu producto con un poco más de detalle (qué es, qué problema resuelve y para quién)." };

  const country = COUNTRIES.includes(str(formData, "country") as (typeof COUNTRIES)[number]) ? str(formData, "country") : "Colombia";
  const focus = CREATIVE_FOCUS.some((f) => f.id === str(formData, "focus")) ? str(formData, "focus") : "auto";
  const landingId = strOrNull(formData, "landing_id");

  const { data, error } = await supabase
    .from("ai_creatives")
    .insert({
      user_id: user.id,
      landing_id: landingId && /^[0-9a-f-]{36}$/i.test(landingId) ? landingId : null,
      product: product.slice(0, 120),
      description: description.slice(0, 2000),
      country,
      price: strOrNull(formData, "price")?.slice(0, 40) ?? null,
      offer: strOrNull(formData, "offer")?.slice(0, 200) ?? null,
      audience: strOrNull(formData, "audience")?.slice(0, 60) ?? null,
      focus,
    })
    .select("id")
    .single();
  if (error) {
    return { error: /ai_creatives/.test(error.message) ? "El Estudio de creativos aún no está activado. Avísale a tu mentor." : `No se pudo crear: ${error.message}` };
  }

  const { error: invokeError } = await supabase.functions.invoke("crear-creativos", { body: { id: data.id } });
  if (invokeError) {
    const { data: row } = await supabase.from("ai_creatives").select("status, result, error").eq("id", data.id).maybeSingle();
    if (row?.status === "procesando" && !row.result) {
      await supabase.from("ai_creatives").delete().eq("id", data.id);
      return { error: "No pudimos conectar con la IA en este momento. Espera un minuto y vuelve a intentarlo." };
    }
    if (row?.status === "error" && row.error) {
      await supabase.from("ai_creatives").delete().eq("id", data.id);
      return { error: row.error };
    }
  }
  revalidatePath("/kit/creativos");
  redirect(`/kit/creativos/${data.id}`);
}

/** Marca o desmarca un creativo como hecho (solo cambia la columna done). */
export async function toggleDone(id: string, task: string, value: boolean) {
  const { supabase } = await requireKit();
  if (!/^(img|esc|txt)-\d{1,2}$/.test(task)) return;
  const { data: row } = await supabase.from("ai_creatives").select("done").eq("id", id).maybeSingle();
  if (!row) return;
  const done = { ...((row.done as Record<string, boolean>) ?? {}) };
  if (value) done[task] = true;
  else delete done[task];
  await supabase.from("ai_creatives").update({ done }).eq("id", id);
  revalidatePath(`/kit/creativos/${id}`);
  revalidatePath("/kit/creativos");
}

export async function deleteCreatives(formData: FormData) {
  const { supabase } = await requireKit();
  await supabase.from("ai_creatives").delete().eq("id", str(formData, "id"));
  revalidatePath("/kit/creativos");
  redirect("/kit/creativos");
}
