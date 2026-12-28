// Registro de gasto de la IA (Gemini) por alumno y herramienta: cada llamada a generateContent queda en
// ai_usage_log con sus tokens y su costo en USD, calculado con el conteo que devuelve Gemini.
//
// Uso en una función:
//   Deno.serve(withAiUsage("guion", async (req) => { ...; setAiUser(user.id, refId); ... }));
// Todo lo que corra dentro (también EdgeRuntime.waitUntil) queda a nombre de ese alumno y herramienta.
import { AsyncLocalStorage } from "node:async_hooks";
import { createClient } from "npm:@supabase/supabase-js@2";

type Ctx = { tool: string; userId: string | null; refId: string | null };
type Usage = {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
} | undefined;

const als = new AsyncLocalStorage<Ctx>();

// Precios públicos de Gemini en USD por 1M de tokens (el razonamiento se cobra como salida).
const PRICES: Record<string, { input: number; output: number }> = {
  "gemini-3.1-flash-image-preview": { input: 0.5, output: 60 },
  "gemini-2.5-flash-image": { input: 0.3, output: 30 },
  "gemini-2.5-flash": { input: 0.3, output: 2.5 },
  "gemini-flash-lite-latest": { input: 0.1, output: 0.4 },
  "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
  // Voz: 25 tokens de audio por segundo. Precio de la 3.8 desde el 1 de enero de 2027.
  "gemini-3.8-flash-tts": { input: 0.5, output: 18 },
  "gemini-2.5-flash-preview-tts": { input: 0.5, output: 10 },
};
const DEFAULT_PRICE = { input: 0.5, output: 3 }; // modelos flash recientes (gemini-flash-latest)

export function geminiUsd(model: string, usage: Usage) {
  const p = PRICES[model] ?? (/image/.test(model) ? PRICES["gemini-2.5-flash-image"] : DEFAULT_PRICE);
  const input = Number(usage?.promptTokenCount ?? 0);
  const output = Number(usage?.candidatesTokenCount ?? 0) + Number(usage?.thoughtsTokenCount ?? 0);
  return (input * p.input + output * p.output) / 1e6;
}

// deno-lint-ignore no-explicit-any
let admin: any = null;
const db = () => (admin ??= createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!));

async function record(ctx: Ctx, model: string, usage: Usage) {
  if (!usage) return;
  const { error } = await db().from("ai_usage_log").insert({
    user_id: ctx.userId,
    tool: ctx.tool,
    model,
    ref_id: ctx.refId,
    prompt_tokens: Number(usage.promptTokenCount ?? 0),
    output_tokens: Number(usage.candidatesTokenCount ?? 0),
    thoughts_tokens: Number(usage.thoughtsTokenCount ?? 0),
    usd: Math.round(geminiUsd(model, usage) * 1e6) / 1e6,
  });
  if (error) console.error(`ai_usage_log: ${error.message}`);
}

let patched = false;
function patchFetch() {
  if (patched) return;
  patched = true;
  const original = globalThis.fetch;
  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const res = await original(input, init);
    try {
      const ctx = als.getStore();
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (ctx && res.ok && url.includes("generativelanguage.googleapis.com") && url.includes(":generateContent")) {
        const model = url.match(/models\/([^:/?]+):generateContent/)?.[1] ?? "desconocido";
        const job = res.clone().json().then((d) => record(ctx, model, d?.usageMetadata)).catch(() => {});
        // @ts-ignore EdgeRuntime existe en Supabase
        if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(job);
      }
    } catch {
      // el registro nunca debe romper la herramienta
    }
    return res;
  };
}

/** Envuelve el handler de Deno.serve: todo lo que pase dentro se registra con esta herramienta. */
export function withAiUsage(tool: string, handler: (req: Request) => Response | Promise<Response>) {
  patchFetch();
  return (req: Request) => als.run({ tool, userId: null, refId: null }, () => handler(req));
}

/** Pone a nombre de quién va el gasto de esta petición (y de su trabajo en segundo plano). */
export function setAiUser(userId: string | null | undefined, refId?: string | null) {
  const ctx = als.getStore();
  if (!ctx) return;
  if (userId) ctx.userId = userId;
  if (refId) ctx.refId = refId;
}
