"use server";

import { revalidatePath } from "next/cache";
import { requireKit } from "@/lib/auth";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const PLATFORMS = new Set(["manual", "meta", "tiktok", "otros"]);
const PATHS = ["/kit/finanzas", "/kit/pedidos"];
const refresh = () => PATHS.forEach((p) => revalidatePath(p));
const GRAPH = "https://graph.facebook.com/v21.0";

/** Guarda la pauta por día de una plataforma (reemplaza el día si ya existía). */
export async function saveSpendRows(platform: string, rows: { day: string; amount: number }[]): Promise<{ error?: string; saved?: number }> {
  if (!PLATFORMS.has(platform)) return { error: "Plataforma no válida." };
  const clean = rows.filter((r) => ISO.test(r.day) && Number.isFinite(r.amount) && r.amount >= 0).slice(0, 2000);
  if (!clean.length) return { error: "No encontré días con gasto." };
  const { supabase, user } = await requireKit();
  const { error } = await supabase
    .from("cod_ad_spend")
    .upsert(clean.map((r) => ({ user_id: user.id, platform, day: r.day, amount: Math.round(r.amount * 100) / 100 })), { onConflict: "user_id,day,platform" });
  if (error) return { error: error.message };
  refresh();
  return { saved: clean.length };
}

export async function deleteSpendDay(day: string, platform: string) {
  const { supabase, user } = await requireKit();
  await supabase.from("cod_ad_spend").delete().eq("user_id", user.id).eq("day", day).eq("platform", platform);
  refresh();
}

export async function addExpense(day: string, concept: string, amount: number): Promise<{ error?: string }> {
  if (!ISO.test(day)) return { error: "Elige la fecha." };
  if (!concept.trim()) return { error: "Escribe el concepto." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Escribe el monto." };
  const { supabase, user } = await requireKit();
  const { error } = await supabase.from("cod_expenses").insert({ user_id: user.id, day, concept: concept.trim().slice(0, 80), amount });
  if (error) return { error: error.message };
  refresh();
  return {};
}

export async function deleteExpense(id: string) {
  const { supabase, user } = await requireKit();
  await supabase.from("cod_expenses").delete().eq("id", id).eq("user_id", user.id);
  refresh();
}

type GraphError = { error?: { message?: string } };

async function graph<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const json = (await res.json()) as T & GraphError;
  if (!res.ok || json.error) throw new Error(json.error?.message ?? `Meta respondió ${res.status}`);
  return json;
}

/** Conecta la cuenta publicitaria de Meta con una llave de acceso (ads_read). */
export async function connectMeta(token: string, account: string, fxRate: number): Promise<{ error?: string }> {
  const accessToken = token.trim();
  const id = account.replace(/\D/g, "");
  if (accessToken.length < 30) return { error: "Pega la llave de acceso completa." };
  if (!id) return { error: "Escribe el ID de la cuenta publicitaria (solo números)." };
  const rate = Number.isFinite(fxRate) && fxRate > 0 ? fxRate : 1;
  let info: { name?: string; currency?: string };
  try {
    info = await graph(`${GRAPH}/act_${id}?fields=name,currency&access_token=${encodeURIComponent(accessToken)}`);
  } catch (e) {
    return { error: `Meta no aceptó la conexión: ${(e as Error).message}` };
  }
  const { supabase, user } = await requireKit();
  const { error } = await supabase.from("cod_meta_link").upsert({
    user_id: user.id, access_token: accessToken, ad_account_id: id, account_name: info.name ?? null,
    account_currency: info.currency ?? null, fx_rate: rate, last_error: null,
  });
  if (error) return { error: error.message };
  return syncMeta(90);
}

export async function updateMetaRate(fxRate: number): Promise<{ error?: string }> {
  if (!Number.isFinite(fxRate) || fxRate <= 0) return { error: "Tasa no válida." };
  const { supabase, user } = await requireKit();
  await supabase.from("cod_meta_link").update({ fx_rate: fxRate }).eq("user_id", user.id);
  return syncMeta(90);
}

export async function disconnectMeta() {
  const { supabase, user } = await requireKit();
  await supabase.from("cod_meta_link").delete().eq("user_id", user.id);
  refresh();
}

/** Trae el gasto diario real de Meta de los últimos N días (máximo 3 años). */
export async function syncMeta(days = 30): Promise<{ error?: string; saved?: number }> {
  const { supabase, user } = await requireKit();
  const { data: link } = await supabase.from("cod_meta_link").select("access_token, ad_account_id, fx_rate").eq("user_id", user.id).maybeSingle();
  if (!link) return { error: "Primero conecta tu cuenta de Meta." };
  const until = new Date();
  const since = new Date(until.getTime() - Math.min(Math.max(days, 1), 1095) * 864e5);
  const range = encodeURIComponent(JSON.stringify({ since: since.toISOString().slice(0, 10), until: until.toISOString().slice(0, 10) }));
  let url: string | undefined =
    `${GRAPH}/act_${link.ad_account_id}/insights?fields=spend&level=account&time_increment=1&limit=500&time_range=${range}&access_token=${encodeURIComponent(link.access_token)}`;
  const rows: { day: string; amount: number }[] = [];
  try {
    for (let i = 0; url && i < 10; i++) {
      const page: { data?: { date_start: string; spend: string }[]; paging?: { next?: string } } = await graph(url);
      for (const r of page.data ?? []) rows.push({ day: r.date_start, amount: Number(r.spend) * Number(link.fx_rate ?? 1) });
      url = page.paging?.next;
    }
  } catch (e) {
    const msg = (e as Error).message;
    await supabase.from("cod_meta_link").update({ last_error: msg }).eq("user_id", user.id);
    refresh();
    return { error: `No se pudo leer Meta: ${msg}` };
  }
  if (rows.length) {
    const { error } = await supabase.from("cod_ad_spend").upsert(
      rows.map((r) => ({ user_id: user.id, platform: "meta", day: r.day, amount: Math.round(r.amount * 100) / 100 })),
      { onConflict: "user_id,day,platform" },
    );
    if (error) return { error: error.message };
  }
  await supabase.from("cod_meta_link").update({ last_sync_at: new Date().toISOString(), last_error: null }).eq("user_id", user.id);
  refresh();
  return { saved: rows.length };
}
