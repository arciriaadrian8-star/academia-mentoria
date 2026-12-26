// Analiza un video ganador con Gemini y genera un guion nuevo para el producto del alumno.
// POST { id } con el JWT del alumno. Responde 202 y sigue trabajando en segundo plano.
import { createClient } from "npm:@supabase/supabase-js@2";
import { setAiUser, withAiUsage } from "../_shared/ai-usage.ts";

const GEMINI = "https://generativelanguage.googleapis.com";
const key = () => (Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("GEMINI_KEY") ?? Deno.env.get("GOOGLE_API_KEY") ?? "").trim();
// Pocos modelos de respaldo: cada intento cuesta tiempo y el alumno está esperando.
const MODELS = [...new Set([Deno.env.get("GEMINI_MODEL"), "gemini-flash-latest", "gemini-2.5-flash"].filter(Boolean) as string[])];
const INLINE_MAX = 18 * 1024 * 1024; // hasta 18 MB el video va directo, sin subirlo a Files API
const DAILY_LIMIT = 5;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const FORMATS: Record<string, string> = {
  mismo: "el MISMO formato del video de referencia (replica su estilo de grabación, ritmo y tipo de escenas)",
  ugc: "UGC con un presentador generado con IA que muestra y explica el producto como si grabara con su celular",
  demo: "demostración problema → solución con planos cercanos del producto",
  antes_despues: "antes y después con transición visual",
  esqueleto: "esqueleto 3D educativo y divertido que explica qué pasa en el cuerpo ('¿Qué pasa en tu cuerpo si…?') y presenta el producto como apoyo",
  animado: "mini historia animada 3D estilo película familiar (personaje con un problema, descubre el producto, final feliz) sin usar personajes ni estudios reales",
  objeto: "el producto cobra vida con ojos y boca en animación 3D y habla a cámara",
  pov: "POV / unboxing en primera persona",
};

const SCHEMA = {
  type: "object",
  properties: {
    analisis: {
      type: "object",
      properties: {
        resumen: { type: "string" },
        formato: { type: "string" },
        duracion_segundos: { type: "number" },
        gancho: {
          type: "object",
          properties: { que_pasa: { type: "string" }, texto_pantalla: { type: "string" }, por_que_funciona: { type: "string" } },
          required: ["que_pasa", "por_que_funciona"],
        },
        estructura: {
          type: "array",
          items: {
            type: "object",
            properties: { tramo: { type: "string" }, segundos: { type: "string" }, que_pasa: { type: "string" }, objetivo: { type: "string" } },
            required: ["tramo", "segundos", "que_pasa", "objetivo"],
          },
        },
        angulo: { type: "string" },
        elementos_clave: { type: "array", items: { type: "string" } },
        llamado_accion: { type: "string" },
      },
      required: ["resumen", "formato", "gancho", "estructura", "angulo", "elementos_clave", "llamado_accion"],
    },
    guion: {
      type: "object",
      properties: {
        titulo: { type: "string" },
        formato: { type: "string" },
        duracion_segundos: { type: "number" },
        personaje: { type: "string" },
        escenas: {
          type: "array",
          items: {
            type: "object",
            properties: {
              numero: { type: "number" },
              segundos: { type: "string" },
              tramo: { type: "string" },
              que_se_ve: { type: "string" },
              voz: { type: "string" },
              texto_pantalla: { type: "string" },
              prompt_imagen: { type: "string" },
              prompt_video: { type: "string" },
            },
            required: ["numero", "segundos", "tramo", "que_se_ve", "voz", "prompt_video"],
          },
        },
        texto_anuncio: { type: "string" },
        titulos: { type: "array", items: { type: "string" } },
      },
      required: ["titulo", "formato", "escenas", "texto_anuncio", "titulos"],
    },
    variantes_gancho: { type: "array", items: { type: "string" } },
    consejos: { type: "array", items: { type: "string" } },
  },
  required: ["analisis", "guion", "variantes_gancho", "consejos"],
};

function buildPrompt(r: Record<string, string | null>) {
  return `Eres el estratega creativo de Adriang Society, experto en anuncios para dropshipping CONTRA ENTREGA en Latinoamérica (Meta y TikTok).

TAREA
1. Mira el video adjunto completo (imagen, voz, música y textos en pantalla). Es un anuncio ganador de referencia.
2. Analiza POR QUÉ funciona: el gancho de los primeros 3 segundos, la estructura por tramos con sus segundos, el ángulo de venta, las emociones y los elementos clave (ritmo, planos, texto en pantalla, prueba, oferta, llamado a la acción).
3. Escribe un guion NUEVO para MI producto que copie la ESTRUCTURA y la PSICOLOGÍA del video de referencia, pero con contenido 100% original (no copies frases ni marcas del video).

MI PRODUCTO
- Producto: ${r.product}
- Descripción: ${r.description}
- País donde vendo: ${r.country}
- Precio: ${r.price || "no definido"}
- Oferta: ${r.offer || "envío gratis + pago contra entrega"}
- Formato del nuevo video: ${FORMATS[r.format ?? "mismo"] ?? FORMATS.mismo}

REGLAS DEL GUION
- OBLIGATORIO: respeta el formato elegido. ${r.format && r.format !== "mismo" ? `El protagonista y el estilo de TODAS las escenas deben ser: ${FORMATS[r.format] ?? ""}. El campo "personaje" describe a ese protagonista (por ejemplo, si es esqueleto, un esqueleto 3D; si es el producto que habla, el producto con ojos y boca).` : "Usa el mismo tipo de protagonista y estilo del video de referencia."}
- Estructura Adriang Society: GANCHO (0–3 s) → PICO DE INTERÉS → DESARROLLO con demostración → PRUEBA o AUTORIDAD → LLAMADO A LA ACCIÓN con la oferta (envío gratis y pago al recibir).
- Duración total entre 15 y 35 segundos. Escenas de máximo 8 segundos (es lo que genera Veo/Flow por clip).
- Todo en español latino, con el vocabulario y acento de ${r.country}.
- "voz" = lo que se dice exactamente. "texto_pantalla" = texto corto y grande.
- "prompt_video": prompt listo para pegar en Google Flow / Veo 3, en español, vertical 9:16, describiendo personaje (siempre igual en todas las escenas), acción, lugar, estilo visual, cámara y luz, e incluyendo entre comillas el diálogo de esa escena. Indica que el producto debe verse idéntico a la imagen de referencia que subirá el alumno.
- "prompt_imagen": prompt para generar el primer fotograma en Gemini / Nano Banana (opcional si no aplica).
- "personaje": ficha corta del personaje para copiar igual en cada escena.
- Si hay personas generadas con IA, son presentadores: NUNCA las presentes como clientes reales ni inventes testimonios o reseñas.
- Sin promesas médicas, curas ni resultados garantizados. Respeta las políticas publicitarias de Meta y TikTok.
- "texto_anuncio": texto principal para el anuncio con emojis, oferta y llamado a la acción. "titulos": 5 títulos cortos.
- "variantes_gancho": 5 ganchos alternativos para probar (texto + qué se ve).
- "consejos": 4 a 6 consejos concretos para producirlo y testearlo (herramientas, edición en CapCut, subtítulos, música, qué medir).
Responde SOLO con el JSON del esquema.`;
}

// ---------------------------------------------------------------------------
// Tiempos: cada fase tiene un presupuesto total. Si se acaba, se marca el error
// (con mensaje claro) en vez de quedarse "Analizando…" para siempre.
// ---------------------------------------------------------------------------
const PHASE_BUDGET_MS = 140_000; // margen bajo el límite de tiempo de las funciones de Supabase
const CALL_MAX_MS = 100_000; // máximo por llamada a Gemini
const MAX_ATTEMPTS = 3; // reintentos que puede pedir el alumno sobre el mismo video

/** Error con mensaje para el alumno. `retry` = vale la pena reintentar con el mismo video. */
class FriendlyError extends Error {
  constructor(message: string, public retry: boolean, public detail = "") {
    super(message);
  }
}
const MSG = {
  saturado: "La IA de Google está saturada en este momento. Espera unos minutos y pulsa «Reintentar».",
  tiempo: "La IA tardó demasiado en responder y cancelamos el análisis. Pulsa «Reintentar» o prueba con un video más corto (15 a 60 s).",
  bloqueado: "La IA no quiso analizar este video (puede chocar con sus políticas de contenido). Prueba con otro anuncio.",
  formato: "No pudimos leer el video. Expórtalo como MP4 (H.264) y vuelve a subirlo.",
  config: "La herramienta no está configurada todavía. Avísale a tu mentor (falta la clave de la IA).",
  sinVideo: "El video ya no está disponible. Súbelo de nuevo.",
  general: "Algo falló al analizar el video. Pulsa «Reintentar»; si vuelve a pasar, prueba con otro video.",
};

function remaining(deadline: number) {
  return deadline - Date.now();
}
function timeoutFor(deadline: number) {
  const left = remaining(deadline);
  if (left < 5_000) throw new FriendlyError(MSG.tiempo, true, "sin presupuesto de tiempo");
  return AbortSignal.timeout(Math.min(left, CALL_MAX_MS));
}
const isAbort = (e: unknown) => (e as Error)?.name === "TimeoutError" || (e as Error)?.name === "AbortError";

async function gemini(path: string, init: RequestInit) {
  const url = `${GEMINI}${path}${path.includes("?") ? "&" : "?"}key=${key()}`;
  return fetch(url, init);
}

async function uploadToGemini(bytes: Uint8Array, mime: string, name: string, deadline: number) {
  const start = await gemini("/upload/v1beta/files", {
    method: "POST",
    headers: {
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.byteLength),
      "X-Goog-Upload-Header-Content-Type": mime,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: name } }),
    signal: timeoutFor(deadline),
  });
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!start.ok || !uploadUrl) {
    const busy = start.status === 429 || start.status >= 500;
    throw new FriendlyError(busy ? MSG.saturado : MSG.general, true, `upload start ${start.status}: ${(await start.text()).slice(0, 200)}`);
  }
  const up = await fetch(uploadUrl, {
    method: "POST",
    headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize", "Content-Length": String(bytes.byteLength) },
    body: bytes as unknown as BodyInit,
    signal: timeoutFor(deadline),
  });
  if (!up.ok) throw new FriendlyError(up.status === 429 || up.status >= 500 ? MSG.saturado : MSG.general, true, `upload ${up.status}`);
  const { file } = await up.json();
  // esperar a que Gemini termine de procesar el video, sin pasarse del presupuesto
  while (remaining(deadline) > 15_000) {
    const res = await gemini(`/v1beta/${file.name}`, { method: "GET", signal: timeoutFor(deadline) });
    const f = await res.json();
    if (f.state === "ACTIVE") return f as { name: string; uri: string; mimeType: string };
    if (f.state === "FAILED") throw new FriendlyError(MSG.formato, false, "Gemini FAILED al procesar el archivo");
    await new Promise((r) => setTimeout(r, 2000));
  }
  await gemini(`/v1beta/${file.name}`, { method: "DELETE" }).catch(() => {});
  throw new FriendlyError(MSG.tiempo, true, "Gemini no terminó de procesar el archivo a tiempo");
}

type Media = { file_data: { mime_type: string; file_uri: string } } | { inline_data: { mime_type: string; data: string } };

async function callModel(model: string, media: Media, prompt: string, thinking: Record<string, unknown> | null, deadline: number) {
  const generationConfig: Record<string, unknown> = {
    responseMimeType: "application/json",
    responseSchema: SCHEMA,
    temperature: 0.8,
    mediaResolution: "MEDIA_RESOLUTION_LOW",
  };
  if (thinking) generationConfig.thinkingConfig = thinking;
  return gemini(`/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts: [media, { text: prompt }] }], generationConfig }),
    signal: timeoutFor(deadline),
  });
}

async function generate(media: Media, prompt: string, deadline: number) {
  let busy = false;
  let timedOut = false;
  let detail = "";
  for (const model of MODELS) {
    if (remaining(deadline) < 20_000) break;
    try {
      let res = await callModel(model, media, prompt, { thinkingLevel: "low" }, deadline);
      if (res.status === 400) res = await callModel(model, media, prompt, { thinkingBudget: 0 }, deadline);
      if (res.status === 400) res = await callModel(model, media, prompt, null, deadline);
      if (res.status === 404) {
        detail = `modelo ${model} no disponible`;
        continue;
      }
      if (res.status === 503 || res.status === 429 || res.status === 500) {
        busy = true;
        detail = `${model} saturado (${res.status})`;
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      const data = await res.json();
      if (!res.ok) {
        const raw = JSON.stringify(data).slice(0, 300);
        if (res.status === 400 && /video|mime|file|format|decode/i.test(raw)) throw new FriendlyError(MSG.formato, false, raw);
        if (res.status === 400 || res.status === 403) throw new FriendlyError(MSG.general, true, `${model} ${res.status}: ${raw}`);
        detail = `${model} ${res.status}: ${raw}`;
        continue;
      }
      const cand = data?.candidates?.[0];
      const text = cand?.content?.parts?.map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text ?? "")).join("") ?? "";
      if (!text) {
        if (data?.promptFeedback?.blockReason || cand?.finishReason === "SAFETY" || cand?.finishReason === "PROHIBITED_CONTENT") {
          throw new FriendlyError(MSG.bloqueado, false, `bloqueado: ${data?.promptFeedback?.blockReason ?? cand?.finishReason}`);
        }
        detail = `${model} sin texto (${cand?.finishReason ?? "?"})`;
        continue;
      }
      try {
        return { model, result: JSON.parse(text) };
      } catch {
        detail = `${model} devolvió JSON incompleto (${cand?.finishReason ?? "?"})`;
        continue;
      }
    } catch (e) {
      if (e instanceof FriendlyError) throw e;
      if (isAbort(e)) {
        timedOut = true;
        detail = `${model} sin respuesta a tiempo`;
        continue;
      }
      detail = `${model}: ${String((e as Error)?.message ?? e).slice(0, 200)}`;
    }
  }
  if (timedOut || remaining(deadline) < 20_000) throw new FriendlyError(MSG.tiempo, true, detail);
  if (busy) throw new FriendlyError(MSG.saturado, true, detail);
  throw new FriendlyError(MSG.general, true, detail);
}

function toBase64(bytes: Uint8Array) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

const adminClient = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const attemptsOf = (row: { result?: { _attempts?: number } | null }) => Number(row?.result?._attempts ?? 1);

/**
 * Marca el error con un mensaje claro para el alumno.
 * Si el error se puede reintentar, el video se conserva (24 h) para el botón «Reintentar».
 */
async function fail(row: { id: string; video_path?: string | null; result?: { _attempts?: number } | null }, e: unknown, geminiFile?: string | null) {
  const admin = adminClient();
  const friendly = e instanceof FriendlyError ? e : new FriendlyError(isAbort(e) ? MSG.tiempo : MSG.general, true, String((e as Error)?.message ?? e));
  const attempts = attemptsOf(row);
  const keepVideo = friendly.retry && attempts < MAX_ATTEMPTS && Boolean(row.video_path);
  console.error(`analizar-video ${row.id} intento ${attempts}: ${friendly.message} | ${friendly.detail}`);
  await admin
    .from("ai_scripts")
    .update({
      status: "error",
      result: { _attempts: attempts, _retry: keepVideo },
      error: friendly.message.slice(0, 1000),
      video_path: keepVideo ? row.video_path : null,
      finished_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  if (geminiFile) await gemini(`/v1beta/${geminiFile}`, { method: "DELETE" }).catch(() => {});
  if (!keepVideo && row.video_path) await admin.storage.from("ai-videos").remove([row.video_path]).catch(() => {});
}

async function finish(row: { id: string; video_path?: string | null }, model: string, result: Record<string, unknown>) {
  const admin = adminClient();
  await admin
    .from("ai_scripts")
    .update({ status: "listo", video_path: null, result: { ...result, modelo: model }, finished_at: new Date().toISOString(), error: null })
    .eq("id", row.id);
  if (row.video_path) await admin.storage.from("ai-videos").remove([row.video_path]).catch(() => {});
}

/** Fase 1: lee el video. Si es liviano lo analiza de una; si no, lo sube a Gemini y llama a la fase 2. */
async function phaseUpload(id: string, selfUrl: string) {
  const deadline = Date.now() + PHASE_BUDGET_MS;
  const admin = adminClient();
  const { data: row } = await admin.from("ai_scripts").select("*").eq("id", id).single();
  if (!row) return;
  setAiUser(row.user_id, row.id);
  const attempts = attemptsOf(row);
  const setStage = (stage: string, extra: Record<string, unknown> = {}) =>
    admin.from("ai_scripts").update({ result: { _stage: stage, _attempts: attempts, ...extra } }).eq("id", id);
  try {
    if (!key()) throw new FriendlyError(MSG.config, false, "Falta GEMINI_API_KEY");
    if (!row.video_path) throw new FriendlyError(MSG.sinVideo, false);
    const { data: blob, error } = await admin.storage.from("ai-videos").download(row.video_path);
    if (error || !blob) throw new FriendlyError(MSG.sinVideo, false, error?.message ?? "");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const mime = blob.type && blob.type.startsWith("video/") ? blob.type : "video/mp4";

    // Camino rápido: video liviano va directo a la IA en la misma llamada.
    if (bytes.byteLength <= INLINE_MAX) {
      await setStage("generando");
      const { model, result } = await generate({ inline_data: { mime_type: mime, data: toBase64(bytes) } }, buildPrompt(row), deadline);
      await finish(row, model, result);
      return;
    }

    await setStage("subiendo");
    const file = await uploadToGemini(bytes, mime, `${row.id}.mp4`, deadline);
    await setStage("subido", { _file: { name: file.name, uri: file.uri, mime: file.mimeType ?? mime } });
    const res = await fetch(selfUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_ANON_KEY")}`, apikey: Deno.env.get("SUPABASE_ANON_KEY")! },
      body: JSON.stringify({ id, phase: "generate" }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      await gemini(`/v1beta/${file.name}`, { method: "DELETE" }).catch(() => {});
      throw new FriendlyError(MSG.general, true, `no arrancó la fase 2 (${res.status})`);
    }
  } catch (e) {
    await fail(row, e);
  }
}

/** Fase 2: genera el análisis y el guion. Solo corre si la fase 1 dejó el archivo listo. */
async function phaseGenerate(id: string) {
  const deadline = Date.now() + PHASE_BUDGET_MS;
  const admin = adminClient();
  const { data: row } = await admin.from("ai_scripts").select("*").eq("id", id).single();
  const file = row?.result?._file as { name: string; uri: string; mime: string } | undefined;
  if (!row || row.status !== "procesando" || row.result?._stage !== "subido" || !file) return;
  setAiUser(row.user_id, row.id);
  // marcar como tomada para que no corra dos veces
  const { data: claimed } = await admin
    .from("ai_scripts")
    .update({ result: { _stage: "generando", _file: file, _attempts: attemptsOf(row) } })
    .eq("id", id)
    .eq("result->>_stage", "subido")
    .select("id")
    .maybeSingle();
  if (!claimed) return;
  try {
    const { model, result } = await generate({ file_data: { mime_type: file.mime, file_uri: file.uri } }, buildPrompt(row), deadline);
    await finish(row, model, result);
    await gemini(`/v1beta/${file.name}`, { method: "DELETE" }).catch(() => {});
  } catch (e) {
    await fail(row, e, file.name);
  }
}

/** Cuenta los análisis del día que sí gastan cupo (los que fallaron no cuentan). */
async function usedToday(userId: string) {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await adminClient()
    .from("ai_scripts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .neq("status", "error")
    .gte("created_at", since);
  return count ?? 0;
}

Deno.serve(withAiUsage("guion_video", async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const { id, phase, retry } = await req.json().catch(() => ({}));
  if (!id) return json({ error: "Falta el id" }, 400);

  // Fase 2 (llamada interna): solo avanza filas que la fase 1 dejó listas.
  if (phase === "generate") {
    // @ts-ignore EdgeRuntime existe en Supabase
    EdgeRuntime.waitUntil(phaseGenerate(id));
    return json({ ok: true }, 202);
  }

  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: userData } = await userClient.auth.getUser();
  const user = userData?.user;
  if (!user) return json({ error: "No autorizado" }, 401);
  setAiUser(user.id);

  const { data: row } = await userClient
    .from("ai_scripts")
    .select("id, user_id, status, result, video_path, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!row || row.user_id !== user.id) return json({ error: "No encontrado" }, 404);

  const admin = adminClient();
  const { data: profile } = await admin.from("profiles").select("role, active, access_until").eq("id", user.id).single();
  if (!profile?.active) return json({ error: "Cuenta inactiva" }, 403);
  if (profile.role === "kit" && profile.access_until && new Date(profile.access_until).getTime() <= Date.now()) {
    return json({ error: "Acceso vencido" }, 403);
  }
  const limited = profile.role !== "admin" && profile.role !== "coach";

  if (retry) {
    // Reintento con el mismo video: solo si falló por algo que vale la pena reintentar.
    const attempts = attemptsOf(row);
    const fresh = Date.now() - new Date(row.created_at).getTime() < 24 * 3600 * 1000;
    if (row.status !== "error" || !row.video_path || !row.result?._retry || !fresh || attempts >= MAX_ATTEMPTS) {
      return json({ error: "Este guion ya no se puede reintentar. Sube el video de nuevo." }, 409);
    }
    if (limited && (await usedToday(user.id)) >= DAILY_LIMIT) {
      return json({ error: `Llegaste al límite de ${DAILY_LIMIT} análisis por día. Vuelve mañana.` }, 429);
    }
    const { data: claimed } = await admin
      .from("ai_scripts")
      .update({ status: "procesando", error: null, finished_at: null, created_at: new Date().toISOString(), result: { _attempts: attempts + 1 } })
      .eq("id", id)
      .eq("status", "error")
      .select("id")
      .maybeSingle();
    if (!claimed) return json({ ok: true, status: "procesando" });
  } else {
    if (row.status !== "procesando" || row.result) return json({ ok: true, status: row.status });
    // incluye el guion actual: por eso «mayor que»
    if (limited && (await usedToday(user.id)) > DAILY_LIMIT) {
      await fail(row, new FriendlyError(`Llegaste al límite de ${DAILY_LIMIT} análisis por día. Vuelve mañana.`, false));
      return json({ error: "Límite diario" }, 429);
    }
  }

  const selfUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/analizar-video`;
  // @ts-ignore EdgeRuntime existe en Supabase
  EdgeRuntime.waitUntil(phaseUpload(id, selfUrl));
  return json({ ok: true, status: "procesando" }, 202);
}));
