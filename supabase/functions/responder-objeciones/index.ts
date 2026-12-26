// Respuestas que venden: el alumno pega un comentario de su anuncio o un mensaje de WhatsApp
// y la IA le devuelve 3 respuestas listas para enviar, pensadas para venta CONTRA ENTREGA.
// POST { product, description?, country, price?, offer?, message, channel } con el JWT del alumno.
// Responde directo (es texto corto). Descuenta settings.points_respuestas; si la IA falla, los devuelve.
import { createClient } from "npm:@supabase/supabase-js@2";
import { setAiUser, withAiUsage } from "../_shared/ai-usage.ts";

const GEMINI = "https://generativelanguage.googleapis.com";
const key = () => (Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("GEMINI_KEY") ?? Deno.env.get("GOOGLE_API_KEY") ?? "").trim();
const MODELS = [...new Set([Deno.env.get("GEMINI_MODEL"), "gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest"].filter(Boolean) as string[])];
const BUDGET_MS = 45_000;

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
    tipo: S,
    que_siente: S,
    respuestas: {
      type: "array",
      items: { type: "object", properties: { estilo: S, texto: S }, required: ["estilo", "texto"] },
    },
    evita: S,
    siguiente_paso: S,
    publico: { type: "boolean" },
  },
  required: ["tipo", "que_siente", "respuestas", "evita", "siguiente_paso", "publico"],
};

const CHANNELS: Record<string, string> = {
  comentario: "un COMENTARIO PÚBLICO en su anuncio de Facebook/Instagram/TikTok (la respuesta la leen otros posibles clientes: corta, amable, que genere confianza y lleve a pedir o a escribir por WhatsApp; nunca pidas datos personales en público)",
  whatsapp: "un MENSAJE DE WHATSAPP de un cliente (respuesta conversacional, cercana, que resuelva la duda y cierre la venta o confirme el pedido)",
  novedad: "un MENSAJE DE WHATSAPP de un cliente que tiene una NOVEDAD con su pedido contra entrega (no estaba, dirección incompleta, quiere cancelar, el repartidor no llegó): el objetivo es salvar la entrega sin presionar",
};

function str(x: unknown, max: number) {
  return typeof x === "string" ? x.trim().slice(0, max) : "";
}

function buildPrompt(b: Record<string, string>) {
  return `Eres el mejor asesor de ventas de una tienda de dropshipping CONTRA ENTREGA (el cliente paga al recibir) en ${b.country}.
Un cliente escribió ${CHANNELS[b.channel] ?? CHANNELS.whatsapp}.

PRODUCTO: ${b.product}
${b.description ? `DESCRIPCIÓN: ${b.description}\n` : ""}PRECIO: ${b.price || "no indicado"}
OFERTA: ${b.offer || "envío gratis y pago al recibir"}

MENSAJE DEL CLIENTE:
"""${b.message}"""

QUÉ ENTREGAR
- "tipo": qué tipo de mensaje es en 2 a 5 palabras (por ejemplo «objeción de precio», «desconfianza», «duda de envío», «comentario negativo», «quiere comprar», «novedad: cliente ausente»).
- "que_siente": en una frase, qué le preocupa o qué quiere de verdad el cliente.
- "respuestas": EXACTAMENTE 3 respuestas distintas, listas para copiar y enviar: una «Cercana», una «Directa» y una «Con urgencia» (urgencia honesta: unidades o promo real, nunca inventada). Si el mensaje es negativo u ofensivo, responde con calma y profesionalismo.
- "evita": qué NO responder en este caso (un error típico).
- "siguiente_paso": qué hacer después de enviar la respuesta (por ejemplo, pedirle la ciudad por WhatsApp, confirmar el pedido, no insistir).
- "publico": true si el mensaje es un comentario público.

REGLAS
- Español latino natural, como se escribe en ${b.country}: tuteo, frases cortas, máximo 1 o 2 emojis.
- Siempre que ayude, recuerda el beneficio del contra entrega: paga al recibir, sin riesgo.
- No inventes garantías, certificados, testimonios, tiempos de entrega exactos ni promesas médicas. Si no sabes un dato, invita a escribir por WhatsApp.
- Ortografía, tildes y concordancia perfectas.
Responde SOLO con el JSON del esquema.`;
}

async function generate(prompt: string, deadline: number) {
  let busy = false;
  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left < 5_000) break;
    try {
      const res = await fetch(`${GEMINI}/v1beta/models/${model}:generateContent?key=${key()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.8, thinkingConfig: { thinkingBudget: 0 } },
        }),
        signal: AbortSignal.timeout(Math.min(left, 25_000)),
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
      if (Array.isArray(parsed?.respuestas) && parsed.respuestas.length) return parsed;
    } catch (e) {
      console.error(`responder-objeciones ${model}: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    }
  }
  throw new Error(busy ? "La IA está saturada en este momento. Intenta de nuevo en un minuto (no se descontaron puntos)." : "No pudimos generar las respuestas. Intenta de nuevo (no se descontaron puntos).");
}

Deno.serve(withAiUsage("respuestas", async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  const body = await req.json().catch(() => ({}));
  const input = {
    product: str(body.product, 120),
    description: str(body.description, 600),
    country: str(body.country, 40) || "Colombia",
    price: str(body.price, 40),
    offer: str(body.offer, 200),
    message: str(body.message, 1500),
    channel: CHANNELS[str(body.channel, 20)] ? str(body.channel, 20) : "whatsapp",
  };
  if (input.product.length < 2) return json({ error: "Escribe el nombre de tu producto." }, 400);
  if (input.message.length < 2) return json({ error: "Pega el mensaje o comentario del cliente." }, 400);
  if (!key()) return json({ error: "La herramienta no está configurada todavía. Avísale a tu mentor." }, 500);

  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: userData } = await userClient.auth.getUser();
  const user = userData?.user;
  if (!user) return json({ error: "Inicia sesión de nuevo." }, 401);
  setAiUser(user.id);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: profile } = await admin.from("profiles").select("role, active, access_until").eq("id", user.id).single();
  if (!profile?.active) return json({ error: "Tu cuenta no está activa." }, 403);
  if (profile.role === "kit" && profile.access_until && new Date(profile.access_until).getTime() <= Date.now()) {
    return json({ error: "Tu acceso venció. Renuévalo para seguir usando el Kit." }, 403);
  }

  const { data: settings } = await admin.from("settings").select("points_respuestas").eq("id", 1).maybeSingle();
  const cost = Number(settings?.points_respuestas ?? 3);
  const ref = crypto.randomUUID();
  const { data: usageId, error: spendError } = await admin.rpc("spend_points", { p_user: user.id, p_action: "respuestas", p_points: cost, p_ref: ref });
  if (spendError) {
    if (/sin_puntos/.test(spendError.message)) return json({ error: `No te alcanzan los puntos: cada respuesta cuesta ${cost}.` }, 402);
    console.error(`responder-objeciones spend: ${spendError.message}`);
    return json({ error: "La herramienta aún no está activada. Avísale a tu mentor." }, 500);
  }

  try {
    const result = await generate(buildPrompt(input), Date.now() + BUDGET_MS);
    const { data: bal } = await admin.rpc("points_balance", { p_user: user.id });
    const balance = (Array.isArray(bal) ? bal[0] : bal)?.balance ?? null;
    return json({ ok: true, result, cost, balance });
  } catch (e) {
    await admin.from("ai_points_usage").delete().eq("id", usageId); // no salió: se devuelven los puntos
    return json({ error: String((e as Error)?.message ?? e) }, 502);
  }
}));
