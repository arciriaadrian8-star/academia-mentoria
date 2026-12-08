"use client";

import { cn } from "@/lib/utils";
import { NumField, Stat } from "@/components/kit/KitUI";

type Values = Record<string, string>;

export const TEST_DEFAULTS: Values = {
  price: "89900",
  cost: "25000",
  ship: "15000",
  returnCost: "30000",
  fee: "0",
  cancel: "15",
  delivery: "75",
  creatives: "4",
  minDaily: "20000",
  margin: "30",
};

const n = (v: Values, k: string) => {
  const x = parseFloat((v[k] ?? "").replace(",", "."));
  return Number.isFinite(x) && x > 0 ? x : 0;
};
const rate = (v: Values, k: string) => Math.min(n(v, k), 100) / 100;

/** CPA máximo por pedido GENERADO para quedar en cero (contraentrega: cancelados y devoluciones incluidos). */
export function maxCpaGenerated(v: Values) {
  const c = rate(v, "cancel");
  const e = rate(v, "delivery");
  const perDelivered = n(v, "price") * (1 - n(v, "fee") / 100) - n(v, "cost") - n(v, "ship");
  return (1 - c) * (e * perDelivered - (1 - e) * n(v, "returnCost"));
}

export function TestBudget({ v, set, money }: { v: Values; set: (k: string, value: string) => void; money: (x: number) => string }) {
  const maxCpa = maxCpaGenerated(v);
  const ok = maxCpa > 0;
  const target = maxCpa * (1 - rate(v, "margin"));
  const creatives = Math.max(1, Math.round(n(v, "creatives")) || 1);
  const daily = Math.max(n(v, "minDaily"), ok ? maxCpa : 0);
  const killAt = maxCpa * 1.5;
  // Plan de la semana: N creativos por 3 días + 2 creativos nuevos por 2 días (peor caso, sin apagar nada).
  const budgetFor = (k: number) => (k * 3 + 4) * daily;
  const needed = budgetFor(creatives);
  const perDay = creatives * daily;

  const rules = [
    {
      when: `gastó ${money(killAt)} y no tiene ventas`,
      then: "Apágalo. Ese creativo no conecta: prueba otro gancho o ángulo.",
      tone: "bad" as const,
    },
    {
      when: `tiene ventas pero el CPA pasa de ${money(maxCpa)}`,
      then: "Pierdes plata con cada pedido. Si en 2 días no baja, apágalo.",
      tone: "bad" as const,
    },
    {
      when: `el CPA está entre ${money(target)} y ${money(maxCpa)}`,
      then: "Mantén sin tocar. Prueba una nueva versión del gancho para bajar el CPA.",
      tone: "warn" as const,
    },
    {
      when: `tiene 3 o más ventas con CPA menor a ${money(target)}`,
      then: "Ganador. Sube el presupuesto 20 % cada 2–3 días o duplícalo en una campaña nueva.",
      tone: "good" as const,
    },
  ];

  const days = [
    ["Día 1–2", `Lanza ${creatives} ${creatives === 1 ? "creativo" : "creativos"}, cada uno en su conjunto con ${money(daily)} al día. No toques nada.`],
    ["Día 3", "Aplica las reglas: apaga lo que pasó el límite sin ventas, deja lo que vende."],
    ["Día 4–5", "Lanza 2 creativos nuevos con el ángulo del que mejor va. Confirma cada pedido por WhatsApp."],
    ["Día 6–7", "Si un creativo es ganador, escala. Si ninguno llega al CPA máximo, cambia oferta (combos) o producto."],
  ];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="card space-y-5 p-5">
        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Tu producto</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField v={v} set={set} k="price" label="Precio de venta" />
            <NumField v={v} set={set} k="cost" label="Costo del producto" />
            <NumField v={v} set={set} k="ship" label="Flete" />
            <NumField v={v} set={set} k="returnCost" label="Costo de una devolución" />
            <NumField v={v} set={set} k="cancel" label="Cancelados" suffix="%" hint="Si es tu primer producto, usa 15" />
            <NumField v={v} set={set} k="delivery" label="Entregados" suffix="%" hint="Si no sabes, usa 70–75" />
            <NumField v={v} set={set} k="fee" label="Comisión de recaudo" suffix="%" />
          </div>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Tu prueba</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField v={v} set={set} k="creatives" label="Creativos a probar" hint="Recomendado: 3 a 5" />
            <NumField v={v} set={set} k="minDaily" label="Presupuesto mínimo diario" hint="Por conjunto de anuncios" />
            <NumField v={v} set={set} k="margin" label="Ganancia que buscas" suffix="%" hint="Sobre el CPA máximo" />
          </div>
        </fieldset>
      </div>

      <div className="space-y-4">
        {!ok ? (
          <div className="card border-red-200 bg-red-50 p-4 text-sm text-red-900">
            Con estos números pierdes plata aunque los anuncios fueran gratis. Sube el precio, arma un combo de 2 unidades o busca un proveedor más barato
            antes de gastar en pruebas.
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Stat label="Dinero para la semana de prueba" value={money(needed)} tone="warn" big note="Si no apagaras nada; con las reglas gastas menos" />
              <Stat label="Gasto diario al inicio" value={money(perDay)} note={`${money(daily)} al día por creativo`} />
              <Stat label="CPA máximo (quedas en cero)" value={money(maxCpa)} tone="bad" note="Por pedido generado" />
              <Stat label="CPA objetivo" value={money(target)} tone="good" note={`Para ganar ${Math.round(rate(v, "margin") * 100)} % de eso`} />
            </div>

            <div className="card p-4">
              <p className="text-sm font-semibold text-zinc-900">Reglas para decidir sin emoción</p>
              <ul className="mt-3 space-y-2 text-sm">
                {rules.map((r) => (
                  <li
                    key={r.when}
                    className={cn(
                      "rounded-lg p-2.5",
                      r.tone === "good" && "bg-emerald-50 text-emerald-900",
                      r.tone === "bad" && "bg-red-50 text-red-900",
                      r.tone === "warn" && "bg-amber-50 text-amber-900",
                    )}
                  >
                    <strong>Si {r.when}:</strong> {r.then}
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-4">
              <p className="text-sm font-semibold text-zinc-900">Tu semana de prueba</p>
              <ol className="mt-3 space-y-2 text-sm">
                {days.map(([d, t]) => (
                  <li key={d} className="flex gap-3">
                    <span className="chip h-fit shrink-0 bg-brand/10 whitespace-nowrap text-brand">{d}</span>
                    <span className="text-zinc-700">{t}</span>
                  </li>
                ))}
              </ol>
            </div>

            <p className="text-xs text-zinc-500">
              Si no tienes {money(needed)}, prueba menos creativos (con 2 creativos son unos {money(budgetFor(2))}) en vez de bajarles el
              presupuesto: con poco gasto por anuncio Meta no alcanza a encontrar compradores y terminas apagando algo que sí servía.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
