// Productos ganadores: la IA escribe la estrategia de venta de cada producto de la tanda semanal.
// Solo staff (admin o coach). No descuenta puntos.
// POST { id }       → estrategia de un producto.
// POST { drop_id }  → estrategia de todos los productos de la tanda que no la tienen (o fallaron).
// Responde 202 y trabaja en segundo plano; cada producto guarda su propio estado.
import { createClient } from "npm:@supabase/supabase-js@2";
import { setAiUser, withAiUsage } from "../_shared/ai-usage.ts";

const GEMINI = "https://generativelanguage.googleapis.com";
const key = () => (Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("GEMINI_KEY") ?? Deno.env.get("GOOGLE_API_KEY") ?? "").trim();
const MODELS = [...new Set([Deno.env.get("GEMINI_MODEL"), "gemini-flash-latest", "gemini-2.5-flash"].filter(Boolean) as string[])];
const BUDGET_MS = 140_000; // presupuesto total de la invocación en segundo plano
const CALL_MAX_MS = 75_000;
const CONCURRENCY = 3;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const MSG = {
  saturado: "La IA de Google está saturada. Vuelve a intentarlo en unos minutos.",
  tiempo: "La IA tardó demasiado en responder. Vuelve a intentarlo.",
  config: "Falta configurar GEMINI_API_KEY en los secretos de Supabase.",
  bloqueado: "La IA no quiso trabajar con este producto (puede chocar con sus políticas). Revisa el nombre y las notas.",
  general: "No se pudo generar la estrategia. Vuelve a intentarlo.",
};
class FriendlyError extends Error {
  constructor(message: string, public detail = "") {
    super(message);
  }
}

const S = { type: "string" };
const SCHEMA = {
  type: "object",
  properties: {
    puntaje: { type: "number" },
    justificacion_puntaje: S,
    por_que_funciona: S,
    publico: S,
    angulos: {
      type: "array",
      items: { type: "object", properties: { nombre: S, gancho: S, promesa: S }, required: ["nombre", "gancho", "promesa"] },
    },
    oferta_sugerida: S,
    precio_sugerido: { type: "number" },
    margen: S,
    riesgos: { type: "array", items: S },
    creativos_recomendados: { type: "array", items: S },
    checklist_validacion: { type: "array", items: S },
  },
  required: [
    "puntaje",
    "justificacion_puntaje",
    "por_que_funciona",
    "publico",
    "angulos",
    "oferta_sugerida",
    "precio_sugerido",
    "margen",
    "riesgos",
    "creativos_recomendados",
    "checklist_validacion",
  ],
};

type Product = {
  id: string;
  drop_id: string;
  name: string;
  category: string | null;
  country: string | null;
  supplier_cost: number | null;
  suggested_price: number | null;
  compare_price: number | null;
  est_sales: string | null;
  active_ads: number | null;
  days_running: number | null;
  trend: string | null;
  mentor_notes: string | null;
};

function buildPrompt(p: Product, dropCountry: string) {
  const country = p.country || dropCountry || "Colombia";
  const costs =
    country === "Colombia"
      ? "Costos típicos de contra entrega en Colombia: flete de envío ~COP 15.000 por pedido entregado, devolución ~COP 15.000 a 30.000, efectividad de entrega ~70 %, CPA de prueba ~COP 15.000 a 25.000 por pedido generado."
      : `Usa costos típicos de contra entrega en ${country} (flete, devoluciones, efectividad de entrega cercana al 65-75 % y CPA de prueba razonable) y dilo de forma general, sin inventar cifras exactas.`;
  return `Eres el estratega de MakeDrop IA, experto en dropshipping CONTRA ENTREGA en Latinoamérica (Meta y TikTok).
Un mentor eligió este producto como ganador de la semana para sus alumnos. Escribe la estrategia para venderlo.

PRODUCTO
- Nombre: ${p.name}
- Categoría: ${p.category || "no indicada"}
- País: ${country}
- Costo del proveedor: ${p.supplier_cost ?? "no indicado"}
- Precio de venta que ve el mentor en el mercado: ${p.suggested_price ?? "no indicado"}
- Precio tachado / de comparación: ${p.compare_price ?? "no indicado"}
- Ventas estimadas: ${p.est_sales || "no indicadas"}
- Anuncios activos: ${p.active_ads ?? "no indicado"} · Días pautándose: ${p.days_running ?? "no indicado"} · Tendencia: ${p.trend || "no indicada"}
- Notas del mentor: ${p.mentor_notes || "ninguna"}

${costs}

QUÉ ENTREGAR
- "puntaje": de 0 a 100, qué tan buena oportunidad es HOY para un alumno con poco presupuesto. "justificacion_puntaje": 1 o 2 frases.
- "por_que_funciona": 2 o 3 frases concretas (gancho visual, dolor o deseo, precio de impulso).
- "publico": a quién venderle (edad, situación, intereses), en 1 o 2 frases.
- "angulos": EXACTAMENTE 3 ángulos distintos, cada uno con un gancho para los primeros 3 segundos y la promesa.
- "oferta_sugerida": la oferta para contra entrega (por ejemplo 2x1, combo, regalo, envío gratis + pago al recibir).
- "precio_sugerido": número, en la moneda del país, terminado en precio psicológico (por ejemplo 89900 en Colombia).
- "margen": explica en 2 o 3 frases la cuenta con el costo del proveedor y los costos típicos de arriba: cuánto queda por pedido entregado y el CPA máximo aproximado para no perder. Si falta el costo, dilo y da un rango.
- "riesgos": 3 a 5 riesgos reales (devoluciones, tallas, fragilidad, políticas de Meta/TikTok, saturación, proveedor).
- "creativos_recomendados": 3 a 5 formatos de anuncio concretos para este producto.
- "checklist_validacion": 4 a 6 pasos para validarlo antes de invertir fuerte.

REGLAS DE REDACCIÓN
- Español latino natural. Revisa ortografía, tildes, concordancia de género y número. Frases completas, sin plantillas.
- Sin promesas médicas, curas ni resultados garantizados. Nada de cifras de ventas inventadas: si no hay dato, no lo afirmes.
Responde SOLO con el JSON del esquema.`;
}

const isAbort = (e: unknown) => (e as Error)?.name === "TimeoutError" || (e as Error)?.name === "AbortError";

async function callModel(model: string, prompt: string, thinking: Record<string, unknown> | null, deadline: number) {
  const generationConfig: Record<string, unknown> = { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.7 };
  if (thinking) generationConfig.thinkingConfig = thinking;
  const left = deadline - Date.now();
  if (left < 5_000) throw new FriendlyError(MSG.tiempo, "sin presupuesto de tiempo");
  return fetch(`${GEMINI}/v1beta/models/${model}:generateContent?key=${key()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig }),
    signal: AbortSignal.timeout(Math.min(left, CALL_MAX_MS)),
  });
}

async function generate(prompt: string, deadline: number) {
  let busy = false;
  let timedOut = false;
  let detail = "";
  for (const model of MODELS) {
    if (deadline - Date.now() < 10_000) break;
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

async function runOne(p: Product, dropCountry: string, deadline: number) {
  const admin = adminClient();
  try {
    if (!key()) throw new FriendlyError(MSG.config);
    const { model, result } = await generate(buildPrompt(p, dropCountry), deadline);
    if (!Array.isArray(result?.angulos)) throw new FriendlyError(MSG.general, "respuesta incompleta");
    const puntaje = Math.max(0, Math.min(100, Math.round(Number(result.puntaje) || 0)));
    await admin
      .from("winning_products")
      .update({ strategy: { ...result, puntaje, modelo: model }, strategy_status: "listo", strategy_error: null })
      .eq("id", p.id);
  } catch (e) {
    const message = e instanceof FriendlyError ? e.message : isAbort(e) ? MSG.tiempo : MSG.general;
    console.error(`estrategia-producto ${p.id}: ${message} | ${e instanceof FriendlyError ? e.detail : String((e as Error)?.message ?? e)}`);
    await admin.from("winning_products").update({ strategy_status: "error", strategy_error: message }).eq("id", p.id);
  }
}

async function runMany(products: Product[], dropCountry: string) {
  const deadline = Date.now() + BUDGET_MS;
  const queue = [...products];
  const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
    while (queue.length) {
      const p = queue.shift()!;
      if (deadline - Date.now() < 15_000) {
        // Sin tiempo: se deja para el siguiente clic en «Generar estrategias».
        await adminClient().from("winning_products").update({ strategy_status: "error", strategy_error: MSG.tiempo }).eq("id", p.id);
        continue;
      }
      await runOne(p, dropCountry, deadline);
    }
  });
  await Promise.all(workers);
}

Deno.serve(withAiUsage("estrategia", async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  const { id, drop_id } = await req.json().catch(() => ({}));
  if (!id && !drop_id) return json({ error: "Falta el id del producto o de la tanda" }, 400);

  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: userData } = await userClient.auth.getUser();
  const user = userData?.user;
  if (!user) return json({ error: "No autorizado" }, 401);
  setAiUser(user.id);

  const admin = adminClient();
  const { data: profile } = await admin.from("profiles").select("role, active").eq("id", user.id).single();
  if (!profile?.active || (profile.role !== "admin" && profile.role !== "coach")) return json({ error: "Solo el equipo puede generar estrategias" }, 403);

  const dropId = drop_id ?? (await admin.from("winning_products").select("drop_id").eq("id", id).maybeSingle()).data?.drop_id;
  if (!dropId) return json({ error: "No encontrado" }, 404);
  const { data: drop } = await admin.from("winning_drops").select("country").eq("id", dropId).maybeSingle();

  let query = admin.from("winning_products").select("*").eq("drop_id", dropId);
  if (id) query = query.eq("id", id);
  const { data: products } = await query.order("position");
  // En la tanda completa: los que no tienen estrategia, los que fallaron y los que se quedaron «procesando» más de 5 min.
  const staleBefore = Date.now() - 5 * 60 * 1000;
  const list = ((products ?? []) as (Product & { strategy_status: string; strategy_started_at: string | null })[]).filter(
    (p) =>
      id ||
      p.strategy_status === "none" ||
      p.strategy_status === "error" ||
      (p.strategy_status === "procesando" && (!p.strategy_started_at || new Date(p.strategy_started_at).getTime() < staleBefore)),
  );
  if (!list.length) return json({ ok: true, count: 0 });

  await admin.from("winning_products").update({ strategy_status: "procesando", strategy_error: null, strategy_started_at: new Date().toISOString() }).in("id", list.map((p) => p.id));
  // @ts-ignore EdgeRuntime existe en Supabase
  EdgeRuntime.waitUntil(runMany(list, drop?.country ?? "Colombia"));
  return json({ ok: true, count: list.length }, 202);
}));
