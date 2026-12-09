"use client";

import { cn } from "@/lib/utils";
import { NumField, Stat, type Tone } from "@/components/kit/KitUI";

type Values = Record<string, string>;

export const REAL_PROFIT_DEFAULTS: Values = {
  period: "semana",
  mode: "pct",
  cancelledN: "6",
  deliveredN: "25",
  returnedN: "8",
  spend: "600000",
  generated: "40",
  cancel: "15",
  delivery: "75",
  price: "89900",
  cost: "25000",
  ship: "15000",
  returnCost: "30000",
  fee: "0",
  confirm: "0",
  other: "1500",
};

const PERIODS = [
  { id: "dia", label: "Un día", toMonth: 30 },
  { id: "semana", label: "Una semana", toMonth: 30 / 7 },
  { id: "mes", label: "Un mes", toMonth: 1 },
  { id: "campana", label: "Toda la campaña", toMonth: 0 },
] as const;

const n = (v: Values, k: string) => {
  const x = parseFloat((v[k] ?? "").replace(",", "."));
  return Number.isFinite(x) && x > 0 ? x : 0;
};
const clampPct = (x: number) => Math.min(Math.max(x, 0), 100) / 100;
const pct = (x: number, d = 1) => (Number.isFinite(x) ? `${(x * 100).toFixed(d)}%` : "—");
const units = (x: number) => (Number.isFinite(x) ? (Math.round(x * 10) / 10).toLocaleString("es") : "—");

/** Toda la cuenta de una operación contra entrega, desde los pedidos generados hasta la plata que queda. */
export function computeRealProfit(v: Values, override: Partial<{ cancel: number; delivery: number; spend: number }> = {}) {
  const spend = override.spend ?? n(v, "spend");
  const generated = n(v, "generated");
  const price = n(v, "price");
  // Modo «número de pedidos»: cifras exactas; los que no están entregados ni devueltos siguen en camino o en novedad.
  const byCount = v.mode === "num" && override.cancel === undefined && override.delivery === undefined;

  let cancelled: number, shipped: number, delivered: number, returned: number, pending: number, cancelRate: number, deliveryRate: number;
  if (byCount) {
    cancelled = Math.min(n(v, "cancelledN"), generated);
    shipped = generated - cancelled;
    delivered = Math.min(n(v, "deliveredN"), shipped);
    returned = Math.min(n(v, "returnedN"), shipped - delivered);
    pending = shipped - delivered - returned;
    cancelRate = generated > 0 ? cancelled / generated : 0;
    // Efectividad sobre los pedidos que ya terminaron (entregados + devueltos).
    deliveryRate = delivered + returned > 0 ? delivered / (delivered + returned) : 0;
  } else {
    const derived = v.mode === "num" ? computeRealProfit(v) : null;
    cancelRate = override.cancel ?? derived?.cancelRate ?? clampPct(n(v, "cancel"));
    deliveryRate = override.delivery ?? derived?.deliveryRate ?? clampPct(n(v, "delivery"));
    cancelled = generated * cancelRate;
    shipped = generated - cancelled;
    delivered = shipped * deliveryRate;
    returned = shipped - delivered;
    pending = 0;
  }
  // Para avisar si los números no cuadran (más cancelados + entregados + devueltos que pedidos).
  const overCount = v.mode === "num" && n(v, "cancelledN") + n(v, "deliveredN") + n(v, "returnedN") > generated;

  const revenue = delivered * price;
  const productCost = delivered * n(v, "cost");
  const shipping = delivered * n(v, "ship");
  const returns = returned * n(v, "returnCost");
  const fees = revenue * (n(v, "fee") / 100);
  const confirmation = generated * n(v, "confirm");
  const other = shipped * n(v, "other");
  const costsBeforeAds = productCost + shipping + returns + fees + confirmation + other;
  const profit = revenue - costsBeforeAds - spend;

  const cpaGenerated = generated > 0 ? spend / generated : NaN;
  const cpaReal = delivered > 0 ? spend / delivered : NaN;
  const maxCpaReal = delivered > 0 ? (revenue - costsBeforeAds) / delivered : NaN;

  return {
    spend,
    generated,
    cancelled,
    shipped,
    delivered,
    returned,
    pending,
    overCount,
    byCount,
    revenue,
    productCost,
    shipping,
    returns,
    fees,
    confirmation,
    other,
    profit,
    cancelRate,
    deliveryRate,
    effective: generated > 0 ? delivered / generated : NaN,
    cpaGenerated,
    cpaReal,
    maxCpaReal,
    roasReal: spend > 0 ? revenue / spend : NaN,
    margin: revenue > 0 ? profit / revenue : NaN,
    perDelivered: delivered > 0 ? profit / delivered : NaN,
    /** Plata que se fue en pedidos que nunca pagaron: anuncios de cancelados y devueltos + costo de devolución. */
    lostCancelled: cancelled * (Number.isFinite(cpaGenerated) ? cpaGenerated : 0) + cancelled * n(v, "confirm"),
    lostReturned: returned * ((Number.isFinite(cpaGenerated) ? cpaGenerated : 0) + n(v, "returnCost") + n(v, "confirm") + n(v, "other")),
  };
}

export function RealProfit({ v, set, money }: { v: Values; set: (k: string, value: string) => void; money: (x: number) => string }) {
  const r = computeRealProfit(v);
  const period = PERIODS.find((p) => p.id === v.period) ?? PERIODS[1];
  const tone: Tone = r.profit > 0 ? "good" : "bad";
  // Pedidos en camino: aún no suman ni restan. Proyección si terminan con la misma efectividad.
  const pendingProfit =
    r.pending > 0
      ? r.profit +
        r.pending * r.deliveryRate * (n(v, "price") * (1 - n(v, "fee") / 100) - n(v, "cost") - n(v, "ship")) -
        r.pending * (1 - r.deliveryRate) * n(v, "returnCost")
      : r.profit;

  // Qué pasaría si mejoras la logística (mismo gasto en anuncios y mismos pedidos).
  // Base comparable: con números exactos, los pedidos en camino se reparten con la efectividad actual.
  const base = computeRealProfit(v, { cancel: r.cancelRate, delivery: r.deliveryRate });
  const betterDelivery = computeRealProfit(v, { cancel: r.cancelRate, delivery: Math.min(r.deliveryRate + 0.05, 1) });
  const lessCancel = computeRealProfit(v, { cancel: Math.max(r.cancelRate - 0.05, 0), delivery: r.deliveryRate });

  const diagnosis: { tone: Tone; text: string }[] = [];
  if (r.generated > 0) {
    if (r.profit <= 0 && r.cpaReal > r.maxCpaReal) {
      diagnosis.push({
        tone: "bad",
        text: `Pierdes plata: cada pedido entregado te cuesta ${money(r.cpaReal)} en anuncios y como máximo puedes pagar ${money(r.maxCpaReal)}. Baja el CPA (mejores creativos) o sube el ticket con combos de 2 y 3 unidades (pestaña Combos 1·2·3).`,
      });
    }
    if (r.cancelRate > 0.2) diagnosis.push({ tone: "warn", text: `Cancelas el ${pct(r.cancelRate, 0)} de los pedidos. Confirma por WhatsApp en menos de 1 hora y pide la dirección completa en el formulario.` });
    if (r.deliveryRate < 0.7) diagnosis.push({ tone: "warn", text: `Solo se entrega el ${pct(r.deliveryRate, 0)} de lo despachado. Revisa las novedades a diario y escríbele al cliente el día del reparto.` });
    if (r.effective < 0.55) diagnosis.push({ tone: "warn", text: `De cada 100 pedidos que generas, solo cobras ${Math.round(r.effective * 100)}. Tu mayor ganancia está en la logística, no en los anuncios.` });
    if (r.profit > 0 && r.margin >= 0.15) diagnosis.push({ tone: "good", text: `Producto sano: ${pct(r.margin, 0)} de margen real. Puedes escalar el presupuesto de a poco (20 % cada 2 o 3 días) vigilando el CPA real.` });
    else if (r.profit > 0) diagnosis.push({ tone: "warn", text: `Ganas, pero con poco margen (${pct(r.margin, 0)}). Un mal día de entregas te deja en cero: mejora la oferta antes de escalar.` });
  }

  const waterfall = [
    { label: "Cobrado de pedidos entregados", value: r.revenue, plus: true },
    { label: "Costo del producto", value: r.productCost },
    { label: "Fletes de entregados", value: r.shipping },
    { label: "Costo de devoluciones", value: r.returns },
    { label: "Comisión de recaudo", value: r.fees },
    { label: "Confirmación, empaque y otros", value: r.confirmation + r.other },
    { label: "Publicidad", value: r.spend },
  ];
  const max = Math.max(r.revenue, r.spend + r.productCost, 1);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="card space-y-5 p-5">
        <div>
          <label className="label" htmlFor="period">¿De qué periodo son tus números?</label>
          <select id="period" value={period.id} onChange={(e) => set("period", e.target.value)} className="input">
            {PERIODS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Anuncios y pedidos</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField v={v} set={set} k="spend" label="Gasto en publicidad" hint="Total de Meta + TikTok" />
            <NumField v={v} set={set} k="generated" label="Pedidos generados" hint="Los que entraron a tu tienda" />
          </div>
          <div className="flex rounded-lg bg-zinc-100 p-1 text-sm" role="tablist" aria-label="Cómo quieres poner tus pedidos">
            {[
              ["pct", "En porcentaje"],
              ["num", "En número de pedidos"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={(v.mode ?? "pct") === id}
                onClick={() => set("mode", id)}
                className={cn("flex-1 rounded-md px-3 py-1.5 font-medium", (v.mode ?? "pct") === id ? "bg-white shadow-sm" : "text-zinc-500 hover:text-zinc-900")}
              >
                {label}
              </button>
            ))}
          </div>
          {v.mode === "num" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <NumField v={v} set={set} k="cancelledN" label="Cancelados" hint="Antes de despachar" />
              <NumField v={v} set={set} k="deliveredN" label="Entregados" hint="Pagados al recibir" />
              <NumField v={v} set={set} k="returnedN" label="Devueltos" hint="No los recibieron" />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <NumField v={v} set={set} k="cancel" label="Cancelados" suffix="%" hint="No confirmados o cancelados antes de despachar" />
              <NumField v={v} set={set} k="delivery" label="Entregados" suffix="%" hint="De los despachados, cuántos se entregan" />
            </div>
          )}
          {v.mode === "num" && (
            <p className={cn("rounded-lg p-2.5 text-xs", r.overCount ? "bg-red-50 text-red-800" : "bg-zinc-50 text-zinc-600")}>
              {r.overCount
                ? "Los cancelados, entregados y devueltos suman más que tus pedidos generados. Revisa las cifras."
                : `Cancelados ${pct(r.cancelRate)} · entregados ${pct(r.deliveryRate)} de los que ya terminaron${r.pending > 0 ? ` · ${units(r.pending)} ${r.pending === 1 ? "sigue" : "siguen"} en camino o en novedad` : ""}.`}
            </p>
          )}
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Por pedido</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField v={v} set={set} k="price" label="Precio de venta" hint="Ticket promedio cobrado" />
            <NumField v={v} set={set} k="cost" label="Costo del producto" hint="Lo que cobra el proveedor" />
            <NumField v={v} set={set} k="ship" label="Flete de envío" hint="Por pedido entregado" />
            <NumField v={v} set={set} k="returnCost" label="Costo de una devolución" hint="Normalmente flete de ida + vuelta" />
            <NumField v={v} set={set} k="fee" label="Comisión de recaudo" suffix="%" />
            <NumField v={v} set={set} k="confirm" label="Confirmación por pedido" hint="Call center o WhatsApp" />
            <NumField v={v} set={set} k="other" label="Empaque y otros" hint="Por pedido despachado" />
          </div>
        </fieldset>
      </div>

      <div className="space-y-4">
        <div className={cn("rounded-2xl border-2 p-5", tone === "good" ? "border-emerald-300 bg-emerald-50" : "border-red-300 bg-red-50")}>
          <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Lo que ganaste de verdad · {period.label.toLowerCase()}</p>
          <p className={cn("mt-1 text-4xl font-bold tabular-nums", tone === "good" ? "text-emerald-700" : "text-red-700")}>{money(r.profit)}</p>
          <p className="mt-1 text-sm text-zinc-700">
            Margen real {pct(r.margin)} · {money(r.perDelivered)} por pedido entregado
            {period.toMonth > 0 && period.id !== "mes" && (
              <>
                {" "}· al mes ≈ <strong>{money(r.profit * period.toMonth)}</strong>
              </>
            )}
          </p>
          {r.pending > 0 && (
            <p className="mt-2 rounded-lg bg-white/70 p-2.5 text-sm text-zinc-700">
              Tienes <strong>{units(r.pending)} {r.pending === 1 ? "pedido" : "pedidos"} en camino o en novedad</strong> que aún no {r.pending === 1 ? "cuenta" : "cuentan"}. Si se entregan al {pct(r.deliveryRate, 0)} como los demás, tu
              utilidad quedaría en <strong>{money(pendingProfit)}</strong>.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          <Stat label="CPA real (por entregado)" value={money(r.cpaReal)} tone={r.cpaReal <= r.maxCpaReal ? "good" : "bad"} note={`Por pedido generado: ${money(r.cpaGenerated)}`} />
          <Stat label="CPA real máximo" value={money(r.maxCpaReal)} note="Si pagas más por entregado, pierdes" />
          <Stat label="ROAS real" value={Number.isFinite(r.roasReal) ? `${r.roasReal.toFixed(2)}x` : "—"} note="Cobrado ÷ publicidad" />
          <Stat label="Efectividad total" value={pct(r.effective)} tone={r.effective >= 0.6 ? "good" : r.effective >= 0.5 ? "warn" : "bad"} note="Entregados ÷ generados" />
          <Stat label="Te costaron las devoluciones" value={money(r.lostReturned)} tone={r.lostReturned > 0 ? "warn" : undefined} note={`${units(r.returned)} pedidos: anuncio, flete y empaque`} />
          <Stat label="Te costaron las cancelaciones" value={money(r.lostCancelled)} tone={r.lostCancelled > 0 ? "warn" : undefined} note={`${units(r.cancelled)} pedidos: anuncio pagado`} />
        </div>

        <section className="card p-5">
          <h3 className="font-semibold">El embudo de tus pedidos</h3>
          <div className={cn("mt-3 grid grid-cols-2 gap-2 text-center", r.pending > 0 ? "sm:grid-cols-5" : "sm:grid-cols-4")}>
            {[
              ["Generados", r.generated, "bg-zinc-100 text-zinc-800"],
              ["Despachados", r.shipped, "bg-brand/10 text-brand"],
              ["Entregados", r.delivered, "bg-emerald-50 text-emerald-700"],
              ["Devueltos", r.returned, "bg-red-50 text-red-700"],
              ...(r.pending > 0 ? [["En camino o novedad", r.pending, "bg-amber-50 text-amber-800"]] : []),
            ].map(([label, value, cls]) => (
              <div key={label as string} className={cn("rounded-xl p-3", cls as string)}>
                <p className="text-xl font-bold tabular-nums">{units(value as number)}</p>
                <p className="text-xs">{label as string}</p>
              </div>
            ))}
          </div>

          <h3 className="mt-5 font-semibold">A dónde se va tu plata</h3>
          <ul className="mt-2 space-y-2">
            {waterfall.map((w) => (
              <li key={w.label} className="text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-600">{w.label}</span>
                  <span className={cn("shrink-0 font-semibold whitespace-nowrap tabular-nums", w.plus ? "text-emerald-700" : "text-zinc-800")}>
                    {w.plus ? "" : "− "}
                    {money(w.value)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                  <div className={cn("h-full rounded-full", w.plus ? "bg-emerald-500" : "bg-zinc-400")} style={{ width: `${Math.min((w.value / max) * 100, 100)}%` }} />
                </div>
              </li>
            ))}
            <li className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-bold">
              <span>Utilidad real</span>
              <span className={cn("tabular-nums", r.profit > 0 ? "text-emerald-700" : "text-red-700")}>{money(r.profit)}</span>
            </li>
          </ul>
        </section>

        {r.generated > 0 && (
          <section className="card p-5">
            <h3 className="font-semibold">Si mejoras la logística, con el mismo gasto en anuncios</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Stat
                label={`Entregando ${pct(betterDelivery.deliveryRate, 0)} en vez de ${pct(r.deliveryRate, 0)}`}
                value={`+${money(betterDelivery.profit - base.profit)}`}
                tone="good"
                note={`Ganarías ${money(betterDelivery.profit)}`}
              />
              <Stat
                label={`Cancelando ${pct(lessCancel.cancelRate, 0)} en vez de ${pct(r.cancelRate, 0)}`}
                value={`+${money(lessCancel.profit - base.profit)}`}
                tone="good"
                note={`Ganarías ${money(lessCancel.profit)}`}
              />
            </div>
          </section>
        )}

        {diagnosis.length > 0 && (
          <section className="card space-y-2 p-5">
            <h3 className="font-semibold">Qué hacer</h3>
            {diagnosis.map((d, i) => (
              <p
                key={i}
                className={cn(
                  "rounded-lg p-3 text-sm",
                  d.tone === "good" && "bg-emerald-50 text-emerald-800",
                  d.tone === "warn" && "bg-amber-50 text-amber-900",
                  d.tone === "bad" && "bg-red-50 text-red-800",
                )}
              >
                {d.text}
              </p>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
