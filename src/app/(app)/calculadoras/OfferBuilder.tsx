"use client";

import { cn } from "@/lib/utils";
import { NumField, Stat, type Tone } from "@/components/kit/KitUI";

type Values = Record<string, string>;

export const OFFER_DEFAULTS: Values = {
  price1: "89900",
  price2: "139900",
  price3: "179900",
  cost: "25000",
  ship: "15000",
  extraShip: "0",
  returnCost: "30000",
  fee: "0",
  cpa: "18000",
  cancel: "15",
  delivery: "75",
  mix1: "60",
  mix2: "30",
  mix3: "10",
};

const KS = [1, 2, 3] as const;

const n = (v: Values, k: string) => {
  const x = parseFloat((v[k] ?? "").replace(",", "."));
  return Number.isFinite(x) && x > 0 ? x : 0;
};
const rate = (v: Values, k: string) => Math.min(n(v, k), 100) / 100;
const pct = (x: number, d = 0) => (Number.isFinite(x) ? `${(x * 100).toFixed(d)}%` : "—");

/** Precio "comercial": termina en 900 (pesos) o en .99 (monedas con centavos). */
export function commercialPrice(x: number, decimals: number) {
  if (!(x > 0)) return 0;
  if (decimals === 0) {
    if (x >= 10000) return Math.max(Math.round(x / 1000) * 1000 - 100, 900);
    if (x >= 100) return Math.round(x / 10) * 10;
    return Math.round(x);
  }
  return Math.max(Math.round(x) - 0.01, 0.99);
}

/**
 * Utilidad por pedido GENERADO según la oferta que elige el cliente.
 * El anuncio cuesta lo mismo (CPA por pedido generado); lo que cambia es cuánto cobras y cuánto producto mandas.
 * Si el pedido se devuelve, el producto vuelve: solo pierdes el flete de devolución.
 */
export function offerProfit(v: Values, k: number, priceOverride?: number) {
  const price = priceOverride ?? n(v, `price${k}`);
  const c = rate(v, "cancel");
  const e = rate(v, "delivery");
  const ship = n(v, "ship") + (k - 1) * n(v, "extraShip");
  const collected = price * (1 - n(v, "fee") / 100);
  const perDelivered = collected - k * n(v, "cost") - ship;
  const perShipped = e * perDelivered - (1 - e) * n(v, "returnCost");
  const perGenerated = (1 - c) * perShipped - n(v, "cpa");
  return { k, price, perDelivered, perGenerated, ship, margin: price > 0 ? perDelivered / price : 0 };
}

/** Precio mínimo del combo para dejar por pedido generado lo mismo que la oferta de 1 unidad. */
export function breakEvenPrice(v: Values, k: number) {
  const base = offerProfit(v, 1).perGenerated;
  const c = rate(v, "cancel");
  const e = rate(v, "delivery");
  const feeK = 1 - n(v, "fee") / 100;
  if (c >= 1 || e <= 0 || feeK <= 0) return Infinity;
  const ship = n(v, "ship") + (k - 1) * n(v, "extraShip");
  const neededPerShipped = (base + n(v, "cpa")) / (1 - c);
  const neededPerDelivered = (neededPerShipped + (1 - e) * n(v, "returnCost")) / e;
  return (neededPerDelivered + k * n(v, "cost") + ship) / feeK;
}

export function OfferBuilder({
  v,
  set,
  money,
  decimals,
}: {
  v: Values;
  set: (k: string, value: string) => void;
  money: (x: number) => string;
  decimals: number;
}) {
  const p1 = n(v, "price1");
  const offers = KS.map((k) => {
    const o = offerProfit(v, k);
    const separate = k * p1;
    return {
      ...o,
      unit: o.price / k,
      discount: separate > 0 && o.price > 0 ? 1 - o.price / separate : 0,
      minPrice: k === 1 ? 0 : breakEvenPrice(v, k),
    };
  });
  const base = offers[0];

  const mixRaw = KS.map((k) => n(v, `mix${k}`));
  const mixTotal = mixRaw.reduce((a, b) => a + b, 0);
  const mix = mixTotal > 0 ? mixRaw.map((x) => x / mixTotal) : [1, 0, 0];
  const weighted = offers.reduce((acc, o, i) => acc + mix[i] * o.perGenerated, 0);
  const ticket = offers.reduce((acc, o, i) => acc + mix[i] * o.price, 0);
  const gain = weighted - base.perGenerated;
  const perHundred = gain * 100;

  // Sugerencia: 2 unidades con ~25 % de descuento y 3 con ~33 %, nunca por debajo del precio mínimo.
  const suggest = (k: number, disc: number) => {
    const target = commercialPrice(k * p1 * (1 - disc), decimals);
    const min = breakEvenPrice(v, k);
    return Number.isFinite(min) && target < min ? commercialPrice(min * 1.03, decimals) : target;
  };
  const sug2 = suggest(2, 0.25);
  const sug3 = suggest(3, 0.33);

  const tips: { tone: Tone; text: string }[] = [];
  if (p1 > 0) {
    offers.slice(1).forEach((o) => {
      if (o.price <= 0) return;
      if (o.perGenerated < base.perGenerated) {
        tips.push({
          tone: "bad",
          text: `El combo de ${o.k} te deja menos que vender 1 unidad. Súbelo al menos a ${money(commercialPrice(o.minPrice, decimals))} o quítalo.`,
        });
      } else if (o.discount < 0.1) {
        tips.push({
          tone: "warn",
          text: `El combo de ${o.k} solo ahorra ${pct(o.discount)} frente a comprar por separado. Con menos de 15 % casi nadie lo elige: el cliente debe sentir que "se lleva uno casi regalado".`,
        });
      }
    });
    if (base.perGenerated <= 0)
      tips.push({ tone: "bad", text: "Con 1 unidad pierdes en cada pedido. Un combo bien armado puede volver rentable el producto: muéstralo primero y marcado como “Más vendido”." });
    if (gain > 0)
      tips.push({
        tone: "good",
        text: `Con esta mezcla ganas ${money(gain)} más por cada pedido que generas: ${money(perHundred)} extra cada 100 pedidos, sin gastar más en anuncios.`,
      });
    tips.push({
      tone: undefined,
      text: "En la landing pon el combo de 2 en el medio y preseleccionado, con la etiqueta “Más vendido”. La mayoría elige la opción del centro.",
    });
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="card space-y-5 p-5">
        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Tus ofertas</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <NumField v={v} set={set} k="price1" label="1 unidad" />
            <NumField v={v} set={set} k="price2" label="2 unidades" />
            <NumField v={v} set={set} k="price3" label="3 unidades" hint="Déjalo en 0 si no lo ofreces" />
          </div>
          {p1 > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-brand/5 p-2.5 text-xs text-zinc-700">
              <span>Precios sugeridos:</span>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => set("price2", String(sug2))}>
                2 por {money(sug2)}
              </button>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => set("price3", String(sug3))}>
                3 por {money(sug3)}
              </button>
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Costos</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField v={v} set={set} k="cost" label="Costo por unidad" hint="Precio del proveedor" />
            <NumField v={v} set={set} k="ship" label="Flete del pedido" />
            <NumField v={v} set={set} k="extraShip" label="Flete extra por unidad" hint="Si la caja pesa más. Casi siempre 0" />
            <NumField v={v} set={set} k="returnCost" label="Costo de una devolución" />
            <NumField v={v} set={set} k="cpa" label="CPA por pedido generado" hint="Gasto en anuncios ÷ pedidos" />
            <NumField v={v} set={set} k="fee" label="Comisión de recaudo" suffix="%" />
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Logística</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField v={v} set={set} k="cancel" label="Cancelados" suffix="%" />
            <NumField v={v} set={set} k="delivery" label="Entregados" suffix="%" hint="De los despachados" />
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">¿Cuántos eligen cada oferta?</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <NumField v={v} set={set} k="mix1" label="1 unidad" suffix="%" />
            <NumField v={v} set={set} k="mix2" label="2 unidades" suffix="%" />
            <NumField v={v} set={set} k="mix3" label="3 unidades" suffix="%" />
          </div>
          <p className="hint">Si no sabes, usa 60 / 30 / 10. Lo ves en tus pedidos de Dropi por la cantidad.</p>
        </fieldset>
      </div>

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {offers.map((o, i) => (
            <div key={o.k} className={cn("card p-4", i === 1 && o.price > 0 && "ring-2 ring-brand/40")}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-zinc-900">
                  {o.k} {o.k === 1 ? "unidad" : "unidades"}
                </p>
                {i === 1 && o.price > 0 && <span className="chip bg-brand text-white">Más vendido</span>}
              </div>
              {o.price > 0 ? (
                <>
                  <p className="mt-1 text-xl font-bold whitespace-nowrap tabular-nums">{money(o.price)}</p>
                  <p className="text-xs text-zinc-500">
                    {money(o.unit)} c/u{o.k > 1 && o.discount > 0 ? ` · ahorra ${pct(o.discount)}` : ""}
                  </p>
                  <dl className="mt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Por entregado</dt>
                      <dd className="font-semibold whitespace-nowrap tabular-nums">{money(o.perDelivered)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Por pedido generado</dt>
                      <dd className={cn("font-semibold whitespace-nowrap tabular-nums", o.perGenerated > 0 ? "text-emerald-700" : "text-red-700")}>
                        {money(o.perGenerated)}
                      </dd>
                    </div>
                    {o.k > 1 && Number.isFinite(o.minPrice) && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-zinc-500">Precio mínimo</dt>
                        <dd className="font-semibold whitespace-nowrap tabular-nums">{money(o.minPrice)}</dd>
                      </div>
                    )}
                  </dl>
                </>
              ) : (
                <p className="mt-2 text-sm text-zinc-400">No ofrecida</p>
              )}
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Ticket promedio" value={money(ticket)} note={`Solo 1 unidad: ${money(p1)}`} />
          <Stat
            label="Utilidad por pedido generado"
            value={money(weighted)}
            tone={weighted > 0 ? "good" : "bad"}
            note={`Solo 1 unidad: ${money(base.perGenerated)}`}
            big
          />
          <Stat
            label="Extra cada 100 pedidos"
            value={money(perHundred)}
            tone={perHundred > 0 ? "good" : perHundred < 0 ? "bad" : undefined}
            note="Mismo gasto en anuncios"
          />
        </div>

        {tips.length > 0 && (
          <div className="card space-y-2 p-4">
            <p className="text-sm font-semibold text-zinc-900">Qué hacer</p>
            <ul className="space-y-2 text-sm">
              {tips.map((t, i) => (
                <li
                  key={i}
                  className={cn(
                    "rounded-lg p-2.5",
                    t.tone === "good" && "bg-emerald-50 text-emerald-900",
                    t.tone === "bad" && "bg-red-50 text-red-900",
                    t.tone === "warn" && "bg-amber-50 text-amber-900",
                    !t.tone && "bg-zinc-50 text-zinc-700",
                  )}
                >
                  {t.text}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="card p-4 text-sm text-zinc-600">
          <p>
            <strong>Por qué funciona:</strong> el anuncio te cuesta lo mismo si el cliente lleva 1 o 3. El flete casi no cambia y, si se devuelve, el
            producto regresa. Por eso cada unidad extra que vendes en el mismo pedido es casi pura ganancia.
          </p>
          <p className="mt-2">
            <strong>Precio mínimo</strong> es lo menos que puedes cobrar por el combo para ganar lo mismo que con 1 unidad. Por debajo, el combo te quita
            plata.
          </p>
        </div>
      </div>
    </div>
  );
}
