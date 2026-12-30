"use client";

import { useEffect, useState } from "react";
import { Target } from "lucide-react";
import { scenario, type Finance, type Scenario } from "@/lib/finance";
import { cn } from "@/lib/utils";

const KEY = "finanzas-escenario-v1";
const defaults = (country: string): Scenario => ({ deliveryPct: 70, cancelPct: 16.5, returnCost: country === "Colombia" ? 12000 : 0 });
const FIELDS = [
  { key: "deliveryPct", label: "Entrega (%)" },
  { key: "cancelPct", label: "Cancelación (%)" },
  { key: "returnCost", label: "Costo por devolución" },
] as const;

const count = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 1 });

/** Proyección del periodo con el % de entrega, cancelación y costo de devolución que el usuario espera. */
export function ScenarioPanel({ f, country, money, filtered }: { f: Finance; country: string; money: (n: number) => string; filtered: boolean }) {
  const [values, setValues] = useState<Scenario>(() => defaults(country));

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`${KEY}-${country}`) ?? "null");
      if (saved) setValues({ ...defaults(country), ...saved });
    } catch { /* sin almacenamiento */ }
  }, [country]);

  const change = (key: keyof Scenario, raw: string) => {
    const n = Number(raw);
    const next = { ...values, [key]: Number.isFinite(n) ? Math.max(0, key === "returnCost" ? n : Math.min(n, 100)) : 0 };
    setValues(next);
    try { localStorage.setItem(`${KEY}-${country}`, JSON.stringify(next)); } catch { /* */ }
  };

  const s = scenario(f, values);
  const result = filtered ? s.beforeAds : s.net;
  const tooExpensive = f.cpaOrders > s.maxCpa;
  const cards = [
    { label: filtered ? "Utilidad antes de pauta" : "Utilidad proyectada", value: money(result), sub: `Ventas entregadas ${money(s.revenue)}`, tone: result >= 0 ? "text-emerald-600" : "text-red-600" },
    { label: "Así cerrarían los pedidos", value: `${count(s.delivered)} de ${f.generated} entregados`, sub: `${count(s.returned)} devueltos · ${count(s.cancelled)} cancelados`, tone: "text-zinc-900" },
    { label: "Devoluciones", value: money(s.returns ? -s.returns : 0), sub: `Ganancia de entregados ${money(s.deliveredProfit)}`, tone: "text-red-600" },
    { label: "CPA máximo por pedido", value: money(s.maxCpa), sub: filtered ? "Quita los filtros para ver tu CPA" : `Tu CPA hoy: ${money(f.cpaOrders)}`, tone: tooExpensive ? "text-red-600" : "text-blue-600" },
  ];

  return (
    <section className="card space-y-4 p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><Target className="size-4 text-brand" /> Proyección con tu escenario</h2>
          <p className="text-sm text-zinc-500">Los pedidos abiertos cierran con estos porcentajes. Lo ya entregado, devuelto o cancelado usa su dato real.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {FIELDS.map(({ key, label }) => (
            <label key={key} className="text-xs text-zinc-500">
              {label}
              <input type="number" min={0} max={key === "returnCost" ? undefined : 100} step={key === "returnCost" ? 500 : 0.5} value={values[key]} onChange={(e) => change(key, e.target.value)} className="input mt-1 block w-32 py-1.5 text-sm" />
            </label>
          ))}
        </div>
      </div>
      {f.generated === 0 ? (
        <p className="text-sm text-zinc-400">Sin pedidos en este periodo.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => (
            <div key={c.label}>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{c.label}</p>
              <p className={cn("mt-1 text-xl font-bold tabular-nums", c.tone)}>{c.value}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{c.sub}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
