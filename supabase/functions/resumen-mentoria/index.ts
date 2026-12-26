// Mentoría 1 a 1: el mentor pega la transcripción de la llamada (Meet, Zoom, Fireflies…) y la IA
// escribe el resumen, las decisiones y las tareas del alumno, y los guarda en la llamada.
// POST { call_id } con el JWT de un admin o coach. La transcripción ya está guardada en la llamada.
import { createClient } from "npm:@supabase/supabase-js@2";
import { setAiUser, withAiUsage } from "../_shared/ai-usage.ts";

const GEMINI = "https://generativelanguage.googleapis.com";
const key = () => (Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("GEMINI_KEY") ?? Deno.env.get("GOOGLE_API_KEY") ?? "").trim();
const MODELS = [...new Set([Deno.env.get("GEMINI_MODEL"), "gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest"].filter(Boolean) as string[])];
const BUDGET_MS = 110_000;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const S = { type: "string" };
const SCHEMA = {
  type: "object",
  properties: {
    titulo: S,
    resumen: S,
    tareas: { type: "array", items: S },
  },
  required: ["titulo", "resumen", "tareas"],
};

function buildPrompt(transcript: string, student: string, date: string) {
  return `Eres el asistente de un mentor de e-commerce contra entrega (dropshipping COD en Latinoamérica: Dropi, Shopify, Meta Ads, TikTok Ads).
Te paso la transcripción de una llamada de mentoría 1 a 1 con ${student || "el alumno"} (${date}).

Escribe, en español y hablándole directamente al alumno (tú):

1. "titulo": título corto y concreto de la llamada (máximo 8 palabras), por ejemplo "Validación del producto y primera campaña".
2. "resumen": en Markdown, con estas secciones (omite una solo si de verdad no aplica):
   ## 🎯 En qué estás
   Situación actual del alumno en 2-3 frases (producto, métricas que se mencionaron, etapa).
   ## 💡 Lo que vimos
   Viñetas con los temas y consejos clave, concretos (cifras, nombres de productos, herramientas).
   ## ✅ Decisiones
   Viñetas con lo que se decidió hacer o dejar de hacer.
   ## ⚠️ Errores a evitar
   Solo si el mentor advirtió algo.
   ## 📅 Para la próxima llamada
   Qué debe traer o haber logrado.
3. "tareas": de 3 a 8 tareas accionables para el alumno, cada una empezando con verbo en infinitivo y con plazo o cifra si se mencionó (ej: "Lanzar 5 creativos nuevos del producto X antes del viernes"). Sin tareas para el mentor.

Reglas: no inventes datos que no estén en la transcripción; si algo no quedó claro, no lo incluyas. Sé directo, sin relleno.

TRANSCRIPCIÓN:
"""
${transcript}
"""

Responde SOLO con el JSON del esquema.`;
}

async function generate(prompt: string, deadline: number) {
  let busy = false;
  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left < 8_000) break;
    try {
      const res = await fetch(`${GEMINI}/v1beta/models/${model}:generateContent?key=${key()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.4, thinkingConfig: { thinkingBudget: 1024 } },
        }),
        signal: AbortSignal.timeout(Math.min(left, 90_000)),
      });
      if (res.status === 404 || res.status === 400) continue;
      if (res.status === 429 || res.status >= 500) {
        busy = true;
        continue;
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text ?? "")).join("") ?? "";
      if (!text) continue;
      const parsed = JSON.parse(text);
      if (typeof parsed?.resumen === "string" && parsed.resumen.trim()) return parsed as { titulo: string; resumen: string; tareas: string[] };
    } catch (e) {
      console.error(`resumen-mentoria ${model}: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    }
  }
  throw new Error(busy ? "La IA está saturada. Intenta de nuevo en un minuto." : "No pudimos generar el resumen. Intenta de nuevo.");
}

Deno.serve(withAiUsage("resumen_mentoria", async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  const body = await req.json().catch(() => ({}));
  const callId = typeof body.call_id === "string" ? body.call_id : "";
  if (!callId) return json({ error: "Falta la llamada." }, 400);
  if (!key()) return json({ error: "La IA no está configurada (falta GEMINI_API_KEY)." }, 500);

  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: userData } = await userClient.auth.getUser();
  const user = userData?.user;
  if (!user) return json({ error: "Inicia sesión de nuevo." }, 401);
  setAiUser(user.id);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: me } = await admin.from("profiles").select("role, active").eq("id", user.id).single();
  if (!me?.active || !["admin", "coach"].includes(me.role)) return json({ error: "Solo el mentor puede generar resúmenes." }, 403);

  const { data: call } = await admin
    .from("mentoring_calls")
    .select("id, title, starts_at, transcript, tasks, student:profiles!mentoring_calls_student_id_fkey(full_name)")
    .eq("id", callId)
    .single();
  const transcript = String(call?.transcript ?? "").trim();
  if (!call || transcript.length < 200) return json({ error: "Pega una transcripción más completa (mínimo unas líneas de conversación)." }, 400);

  try {
    const student = (call.student as { full_name?: string } | null)?.full_name ?? "";
    const date = new Date(call.starts_at).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });
    const result = await generate(buildPrompt(transcript.slice(0, 400_000), student, date), Date.now() + BUDGET_MS);
    const previous = (call.tasks as { text: string; done: boolean }[]) ?? [];
    const tasks = (result.tareas ?? [])
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 12)
      .map((text) => ({ text: text.slice(0, 300), done: previous.some((p) => p.text === text && p.done) }));
    const update: Record<string, unknown> = { summary: result.resumen.slice(0, 20000), tasks, updated_at: new Date().toISOString() };
    if (!call.title || call.title === "Llamada 1 a 1") update.title = String(result.titulo || "Llamada 1 a 1").slice(0, 120);
    const { error } = await admin.from("mentoring_calls").update(update).eq("id", callId);
    if (error) throw error;
    return json({ ok: true, tasks: tasks.length });
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 502);
  }
}));
