// Estudio de creativos: la IA escribe un paquete completo de creativos para un producto
// (ángulos, ganchos, prompts de imagen para Gemini / Nano Banana, escenas de video para Flow / Veo
// y textos del anuncio). Es SOLO texto: cuesta pocos puntos. Las imágenes y videos los genera el
// alumno con sus créditos gratis de Google, pegando cada prompt.
// POST { id } con el JWT del alumno. Responde 202 y sigue trabajando en segundo plano.
// Puntos: descuenta settings.points_creativos (acción «creativos»). Si la IA falla, se devuelven.
import { createClient } from "npm:@supabase/supabase-js@2";
import { setAiUser, withAiUsage } from "../_shared/ai-usage.ts";

const GEMINI = "https://generativelanguage.googleapis.com";
const key = () => (Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("GEMINI_KEY") ?? Deno.env.get("GOOGLE_API_KEY") ?? "").trim();
const MODELS = [...new Set([Deno.env.get("GEMINI_MODEL"), "gemini-flash-latest", "gemini-2.5-flash"].filter(Boolean) as string[])];
const BUDGET_MS = 140_000;
const CALL_MAX_MS = 90_000;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const MSG = {
  saturado: "La IA de Google está saturada en este momento. Espera unos minutos y vuelve a intentarlo (tus puntos se devolvieron).",
  tiempo: "La IA tardó demasiado en responder. Vuelve a intentarlo (tus puntos se devolvieron).",
  config: "La herramienta no está configurada todavía. Avísale a tu mentor (falta la clave de la IA).",
  bloqueado: "La IA no quiso trabajar con este producto (puede chocar con sus políticas). Revisa la descripción y evita promesas médicas.",
  general: "Algo falló al crear tus creativos. Vuelve a intentarlo (tus puntos se devolvieron).",
};
class FriendlyError extends Error {
  constructor(message: string, public detail = "") {
    super(message);
  }
}

const FOCUS: Record<string, string> = {
  auto: "elige tú los 3 ángulos con más potencial para este producto",
  dolor: "enfócate en el dolor o problema que resuelve",
  transformacion: "enfócate en la transformación: cómo cambia la vida del cliente",
  comodidad: "enfócate en la comodidad y el ahorro de tiempo",
  regalo: "enfócate en el producto como regalo ideal",
  precio: "enfócate en la oferta y el ahorro (precio, 2x1, envío gratis, pago al recibir)",
  social: "enfócate en la prueba social y la tendencia (lo que todos están usando)",
};

const S = { type: "string" };
const SCHEMA = {
  type: "object",
  properties: {
    resumen: S,
    angulos: {
      type: "array",
      items: {
        type: "object",
        properties: { nombre: S, para_quien: S, dolor_o_deseo: S, promesa: S, ganchos: { type: "array", items: S } },
        required: ["nombre", "para_quien", "dolor_o_deseo", "promesa", "ganchos"],
      },
    },
    imagenes: {
      type: "array",
      items: {
        type: "object",
        properties: { titulo: S, angulo: S, tipo: S, texto_en_imagen: S, prompt: S, consejo: S },
        required: ["titulo", "angulo", "tipo", "texto_en_imagen", "prompt", "consejo"],
      },
    },
    video: {
      type: "object",
      properties: {
        titulo: S,
        angulo: S,
        duracion_segundos: { type: "number" },
        personaje: S,
        escenas: {
          type: "array",
          items: {
            type: "object",
            properties: { numero: { type: "number" }, segundos: S, que_se_ve: S, voz: S, texto_pantalla: S, prompt_video: S },
            required: ["numero", "segundos", "que_se_ve", "voz", "texto_pantalla", "prompt_video"],
          },
        },
      },
      required: ["titulo", "angulo", "duracion_segundos", "personaje", "escenas"],
    },
    textos: {
      type: "array",
      items: {
        type: "object",
        properties: { angulo: S, texto_principal: S, titulo: S, descripcion: S },
        required: ["angulo", "texto_principal", "titulo", "descripcion"],
      },
    },
    plan_prueba: { type: "array", items: S },
  },
  required: ["resumen", "angulos", "imagenes", "video", "textos", "plan_prueba"],
};

type Row = {
  id: string;
  user_id: string;
  product: string;
  description: string;
  country: string;
  price: string | null;
  offer: string | null;
  audience: string | null;
  focus: string;
};

function buildPrompt(r: Row) {
  return `Eres el director creativo de MakeDrop IA, experto en anuncios de Meta y TikTok para dropshipping CONTRA ENTREGA en Latinoamérica.
Tu trabajo: entregarle a un emprendedor un paquete de creativos LISTO PARA PRODUCIR con herramientas gratis de Google (app de Gemini / Nano Banana para imágenes y Google Flow / Veo para video).

PRODUCTO
- Producto: ${r.product}
- Descripción: ${r.description}
- País donde vende: ${r.country}
- Precio: ${r.price || "no definido"}
- Oferta: ${r.offer || "envío gratis + pago contra entrega"}
- Público: ${r.audience || "defínelo tú a partir del producto"}
- Enfoque: ${FOCUS[r.focus] ?? FOCUS.auto}

QUÉ ENTREGAR
1. "resumen": 2 o 3 frases con la estrategia creativa (qué vamos a vender realmente y a quién).
2. "angulos": EXACTAMENTE 3 ángulos de venta distintos. Cada uno con para quién es, el dolor o deseo que toca, la promesa y 3 ganchos (frases para los primeros 3 segundos de un anuncio).
3. "imagenes": EXACTAMENTE 5 creativos estáticos (formatos variados: producto en uso, antes y después, problema vs. solución, beneficios con íconos, oferta). Para cada uno:
   - "tipo": el formato en 2 a 4 palabras.
   - "texto_en_imagen": el titular corto que va en la imagen (máximo 6 palabras).
   - "prompt": prompt EN ESPAÑOL listo para pegar en la app de Gemini. Debe empezar con «Usa la foto adjunta de mi producto como referencia exacta (forma, color, logo y empaque idénticos).» y luego describir la escena, la persona (si aplica, con rasgos latinos acordes a ${r.country}), el lugar, la luz, el encuadre, formato vertical 4:5 para anuncio, estilo fotográfico realista de celular, y el texto exacto que debe aparecer escrito en la imagen entre comillas.
   - "consejo": un tip corto para que la imagen salga bien.
4. "video": un guion de 15 a 30 segundos con 3 a 4 escenas de máximo 8 segundos (lo que genera Flow por clip). Estructura: gancho → problema → demostración → oferta y llamado a la acción. "personaje" = ficha corta del presentador para copiar igual en cada escena. "prompt_video" de cada escena: en español, vertical 9:16, con personaje, acción, lugar, cámara, luz y el diálogo exacto entre comillas, indicando que el producto se ve idéntico a la foto de referencia.
5. "textos": 3 textos para el anuncio (uno por ángulo), con emojis moderados, la oferta y el llamado a pedir con pago contra entrega. "titulo" de máximo 40 caracteres y "descripcion" de máximo 30.
6. "plan_prueba": 4 o 5 pasos concretos para probar estos creativos con poco presupuesto (cuántos anuncios, cuánto tiempo, qué métrica mirar).

REGLAS DE REDACCIÓN (MUY IMPORTANTES)
- Español latino natural, como habla la gente de ${r.country}. Nada de frases de plantilla ni traducciones literales.
- Revisa ortografía, tildes, concordancia de género y número, y que cada frase tenga sentido completo. Si el producto es femenino («la faja»), todo concuerda en femenino.
- No repitas el nombre del producto en cada frase: usa pronombres y sinónimos.
- Sin promesas médicas, curas, resultados garantizados ni cifras inventadas. Nada de testimonios falsos: las personas de las imágenes son modelos, no clientes.
- Respeta las políticas publicitarias de Meta y TikTok (no señales defectos del cuerpo del espectador con «tú»; habla del problema en general).
Responde SOLO con el JSON del esquema.`;
}

const remaining = (deadline: number) => deadline - Date.now();
const isAbort = (e: unknown) => (e as Error)?.name === "TimeoutError" || (e as Error)?.name === "AbortError";

async function callModel(model: string, prompt: string, thinking: Record<string, unknown> | null, deadline: number) {
  const generationConfig: Record<string, unknown> = { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.9 };
  if (thinking) generationConfig.thinkingConfig = thinking;
  return fetch(`${GEMINI}/v1beta/models/${model}:generateContent?key=${key()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig }),
    signal: AbortSignal.timeout(Math.max(1000, Math.min(remaining(deadline), CALL_MAX_MS))),
  });
}

async function generate(prompt: string, deadline: number) {
  let busy = false;
  let timedOut = false;
  let detail = "";
  for (const model of MODELS) {
    if (remaining(deadline) < 15_000) break;
    try {
      let res = await callModel(model, prompt, { thinkingLevel: "low" }, deadline);
      if (res.status === 400) res = await callModel(model, prompt, { thinkingBudget: 0 }, deadline);
      if (res.status === 400) res = await callModel(model, prompt, null, deadline);
      if (res.status === 404) {
        detail = `modelo ${model} no disponible`;
        continue;
      }
      if (res.status === 429 || res.status >= 500) {
        busy = true;
        detail = `${model} saturado (${res.status})`;
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      const data = await res.json();
      if (!res.ok) {
        detail = `${model} ${res.status}: ${JSON.stringify(data).slice(0, 300)}`;
        continue;
      }
      const cand = data?.candidates?.[0];
      const text = cand?.content?.parts?.map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text ?? "")).join("") ?? "";
      if (!text) {
        if (data?.promptFeedback?.blockReason || cand?.finishReason === "SAFETY") throw new FriendlyError(MSG.bloqueado, String(data?.promptFeedback?.blockReason ?? cand?.finishReason));
        detail = `${model} sin texto (${cand?.finishReason ?? "?"})`;
        continue;
      }
      try {
        return { model, result: JSON.parse(text) };
      } catch {
        detail = `${model} JSON incompleto (${cand?.finishReason ?? "?"})`;
      }
    } catch (e) {
      if (e instanceof FriendlyError) throw e;
      if (isAbort(e)) timedOut = true;
      detail = `${model}: ${String((e as Error)?.message ?? e).slice(0, 200)}`;
    }
  }
  throw new FriendlyError(timedOut ? MSG.tiempo : busy ? MSG.saturado : MSG.general, detail);
}

const adminClient = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function fail(id: string, e: unknown) {
  const admin = adminClient();
  const message = e instanceof FriendlyError ? e.message : isAbort(e) ? MSG.tiempo : MSG.general;
  console.error(`crear-creativos ${id}: ${message} | ${e instanceof FriendlyError ? e.detail : String((e as Error)?.message ?? e)}`);
  await admin.from("ai_creatives").update({ status: "error", result: null, error: message, finished_at: new Date().toISOString() }).eq("id", id);
  await admin.from("ai_points_usage").delete().eq("ref_id", id).eq("action", "creativos"); // no salió: se devuelven los puntos
}

async function run(id: string) {
  const deadline = Date.now() + BUDGET_MS;
  const admin = adminClient();
  const { data: row } = await admin.from("ai_creatives").select("*").eq("id", id).single();
  if (!row) return;
  setAiUser(row.user_id, row.id);
  try {
    if (!key()) throw new FriendlyError(MSG.config, "Falta GEMINI_API_KEY");
    await admin.from("ai_creatives").update({ result: { _stage: "generando" } }).eq("id", id);
    const { model, result } = await generate(buildPrompt(row as Row), deadline);
    if (!Array.isArray(result?.imagenes) || !result?.video?.escenas) throw new FriendlyError(MSG.general, "respuesta incompleta");
    await admin
      .from("ai_creatives")
      .update({ status: "listo", result: { ...result, modelo: model }, error: null, finished_at: new Date().toISOString() })
      .eq("id", id);
  } catch (e) {
    await fail(id, e);
  }
}

Deno.serve(withAiUsage("creativos", async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  const { id } = await req.json().catch(() => ({}));
  if (!id || typeof id !== "string") return json({ error: "Falta el id" }, 400);

  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: userData } = await userClient.auth.getUser();
  const user = userData?.user;
  if (!user) return json({ error: "No autorizado" }, 401);
  setAiUser(user.id);

  const { data: row } = await userClient.from("ai_creatives").select("id, user_id, status, result").eq("id", id).maybeSingle();
  if (!row || row.user_id !== user.id) return json({ error: "No encontrado" }, 404);
  if (row.status !== "procesando" || row.result) return json({ ok: true, status: row.status });

  const admin = adminClient();
  const { data: profile } = await admin.from("profiles").select("role, active, access_until").eq("id", user.id).single();
  if (!profile?.active) return json({ error: "Cuenta inactiva" }, 403);
  if (profile.role === "kit" && profile.access_until && new Date(profile.access_until).getTime() <= Date.now()) {
    return json({ error: "Acceso vencido" }, 403);
  }

  // Se toma la fila primero (para no cobrar dos veces) y luego se cobran los puntos.
  const { data: queued } = await admin.from("ai_creatives").update({ result: { _stage: "en_cola" } }).eq("id", id).is("result", null).select("id").maybeSingle();
  if (!queued) return json({ ok: true, status: "procesando" });

  const { data: settings } = await admin.from("settings").select("points_creativos").eq("id", 1).maybeSingle();
  const cost = Number(settings?.points_creativos ?? 20);
  const { error: spendError } = await admin.rpc("spend_points", { p_user: user.id, p_action: "creativos", p_points: cost, p_ref: id });
  if (spendError) {
    const message = /sin_puntos/.test(spendError.message) ? `No te alcanzan los puntos: un paquete de creativos cuesta ${cost}.` : MSG.general;
    await admin.from("ai_creatives").update({ status: "error", result: null, error: message, finished_at: new Date().toISOString() }).eq("id", id);
    return json({ error: message }, 402);
  }

  // @ts-ignore EdgeRuntime existe en Supabase
  EdgeRuntime.waitUntil(run(id));
  return json({ ok: true, status: "procesando" }, 202);
}));
