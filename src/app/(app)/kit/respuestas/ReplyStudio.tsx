"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Loader2, MessageCircle, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { COUNTRIES, loadLocal, saveLocal } from "@/lib/kit";
import { CHANNELS, fillTemplate, OBJECTIONS, type ReplyResult } from "@/lib/objections";
import { cn } from "@/lib/utils";
import { FormMessage } from "@/components/FormMessage";

export type ProductContext = { product: string; description: string | null; country: string; price: string | null; offer: string | null };
type Ctx = { product: string; description: string; country: string; price: string; offer: string };

const KEY = "kit-respuestas-v1";
const EMPTY: Ctx = { product: "", description: "", country: "Colombia", price: "", offer: "" };

function Copyable({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setOk(true);
        setTimeout(() => setOk(false), 2000);
      }}
    >
      {ok ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {ok ? "¡Copiado!" : label}
    </button>
  );
}

export function ReplyStudio({ products, cost, initialBalance }: { products: ProductContext[]; cost: number; initialBalance: number | null }) {
  const [ctx, setCtx] = useState<Ctx>(EMPTY);
  const [channel, setChannel] = useState<string>("whatsapp");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<ReplyResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [balance, setBalance] = useState(initialBalance);
  const [group, setGroup] = useState("Todas");

  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const saved = loadLocal<Ctx>(KEY);
    if (saved?.product) setCtx({ ...EMPTY, ...saved });
    else if (products[0]) applyProduct(products[0]);
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (loaded) saveLocal(KEY, ctx);
  }, [ctx, loaded]);

  function applyProduct(p: ProductContext) {
    setCtx({ product: p.product, description: p.description ?? "", country: p.country || "Colombia", price: p.price ?? "", offer: p.offer ?? "" });
  }
  const set = (k: keyof Ctx, v: string) => setCtx((c) => ({ ...c, [k]: v }));
  const noPoints = balance !== null && balance < cost;

  async function generate() {
    setError("");
    setResult(null);
    if (ctx.product.trim().length < 2) return setError("Escribe el nombre de tu producto.");
    if (message.trim().length < 2) return setError("Pega el mensaje o comentario del cliente.");
    setBusy(true);
    try {
      const { data, error: err } = await createClient().functions.invoke("responder-objeciones", { body: { ...ctx, message, channel } });
      if (err) {
        const ctxRes = (err as { context?: Response }).context;
        const body = ctxRes && typeof ctxRes.json === "function" ? await ctxRes.json().catch(() => null) : null;
        setError(body?.error ?? "No pudimos conectar con la IA. Intenta de nuevo en un minuto.");
        return;
      }
      setResult(data.result as ReplyResult);
      if (typeof data.balance === "number") setBalance(data.balance);
    } finally {
      setBusy(false);
    }
  }

  const groups = useMemo(() => ["Todas", ...new Set(OBJECTIONS.map((o) => o.grupo))], []);
  const library = OBJECTIONS.filter((o) => group === "Todas" || o.grupo === group);

  return (
    <div className="space-y-10">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Tu producto</h2>
          {products.length > 0 && (
            <div>
              <label className="label" htmlFor="pick">Usar uno de mis productos</label>
              <select
                id="pick"
                className="input"
                value=""
                onChange={(e) => {
                  const p = products[Number(e.target.value)];
                  if (p) applyProduct(p);
                }}
              >
                <option value="">Elegir de mis landings…</option>
                {products.map((p, i) => (
                  <option key={p.product} value={i}>{p.product}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="product">Producto</label>
            <input id="product" className="input" maxLength={120} value={ctx.product} onChange={(e) => set("product", e.target.value)} placeholder="Ej: Corrector de postura" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="price">Precio</label>
              <input id="price" className="input" maxLength={40} value={ctx.price} onChange={(e) => set("price", e.target.value)} placeholder="$89.900" />
            </div>
            <div>
              <label className="label" htmlFor="country">País</label>
              <select id="country" className="input" value={ctx.country} onChange={(e) => set("country", e.target.value)}>
                {COUNTRIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="offer">Oferta</label>
            <input id="offer" className="input" maxLength={200} value={ctx.offer} onChange={(e) => set("offer", e.target.value)} placeholder="2x1 + envío gratis" />
          </div>
          <details>
            <summary className="cursor-pointer text-sm font-medium text-zinc-600">Descripción (opcional, mejora las respuestas)</summary>
            <textarea className="input mt-2" rows={3} maxLength={600} value={ctx.description} onChange={(e) => set("description", e.target.value)} />
          </details>
        </section>

        <section className="space-y-4">
          <div className="card space-y-4 p-5">
            <div className="flex flex-wrap gap-1 rounded-lg bg-zinc-100 p-1 text-sm">
              {CHANNELS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setChannel(c.id)}
                  className={cn("flex-1 rounded-md px-3 py-1.5 font-medium whitespace-nowrap", channel === c.id ? "bg-white shadow-sm" : "text-zinc-500 hover:text-zinc-900")}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div>
              <label className="label" htmlFor="message">Lo que escribió el cliente</label>
              <textarea
                id="message"
                className="input"
                rows={4}
                maxLength={1500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={channel === "comentario" ? "Ej: Eso es estafa, seguro llega otra cosa" : "Ej: Hola, está muy caro, ¿no me lo deja más barato?"}
              />
            </div>
            <FormMessage error={error || (noPoints ? `No te alcanzan los puntos: cuesta ${cost} y te quedan ${balance}.` : null)} />
            <button type="button" onClick={generate} disabled={busy || noPoints} className="btn btn-primary w-full">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {busy ? "Escribiendo respuestas…" : `Darme 3 respuestas · ${cost} puntos`}
            </button>
          </div>

          {result && (
            <div className="space-y-3">
              <div className="card p-4 text-sm">
                <span className="chip bg-brand/10 text-brand">{result.tipo}</span>
                <p className="mt-2 text-zinc-700"><strong>Qué le preocupa:</strong> {result.que_siente}</p>
              </div>
              {result.respuestas.map((r, i) => (
                <article key={i} className="card p-4">
                  <p className="text-xs font-semibold text-zinc-500 uppercase">{r.estilo}</p>
                  <p className="mt-1 text-[15px] whitespace-pre-wrap text-zinc-900">{r.texto}</p>
                  <div className="mt-3">
                    <Copyable text={r.texto} />
                  </div>
                </article>
              ))}
              <div className="grid gap-3 sm:grid-cols-2">
                <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800"><strong>Evita:</strong> {result.evita}</p>
                <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"><strong>Después:</strong> {result.siguiente_paso}</p>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold"><MessageCircle className="size-5 text-brand" /> Objeciones más comunes del contra entrega</h2>
            <p className="text-sm text-zinc-500">Gratis y con los datos de tu producto. Cópialas y ajústalas a tu estilo.</p>
          </div>
          <div className="flex flex-wrap gap-1">
            {groups.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={cn("chip border py-1", group === g ? "border-brand bg-brand text-white" : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50")}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {library.map((o) => {
            const text = fillTemplate(o.respuesta, ctx);
            return (
              <article key={o.id} className="card flex flex-col p-4">
                <p className="text-xs font-semibold text-brand">{o.grupo}</p>
                <h3 className="mt-0.5 font-semibold">“{o.pregunta}”</h3>
                <p className="mt-2 flex-1 rounded-lg bg-zinc-50 p-3 text-sm text-zinc-800">{text}</p>
                <p className="mt-2 text-xs text-zinc-500">💡 {o.consejo}</p>
                <div className="mt-3">
                  <Copyable text={text} />
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
