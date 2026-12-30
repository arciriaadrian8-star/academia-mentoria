"use client";

import { useEffect, useMemo, useState } from "react";
import { bucketLabel, bucketOf, scenario, sumProjections, type Finance, type Grain, type Scenario } from "@/lib/finance";
import { cn } from "@/lib/utils";

const KEY = "finanzas-escenario-v1";
const defaults = (country: string): Scenario => ({ deliveryPct: 70, cancelPct: 16.5, returnCost: country === "Colombia" ? 12000 : 0 });
const FIELDS = [
  { key: "deliveryPct", label: "Entrega (%)" },
  { key: "cancelPct", label: "Cancelación (%)" },
  { key: "returnCost", label: "Costo por devolución" },
] as const;

const count = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 1 });
const pct = (n: number) => (Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : "—");

type Props = {
  days: { key: string; f: Finance }[];
  grain: Grain;
  setGrain: (g: Grain) => void;
  country: string;
  money: (n: number) => string;
  filtered: boolean;
};

/** Ganancia anticipada: cómo cerraría el periodo con el % de entrega y cancelación que el usuario supone. */
export function ScenarioDashboard({ days, grain, setGrain, country, money, filtered }: Props) {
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

  // Se calcula día por día y después se suma, para que el total no cambie al ver por semana o por mes.
  const { t, rows } = useMemo(() => {
    const byDay = days.map((d) => ({ day: d.key, p: scenario(d.f, values) }));
    const groups = new Map<string, typeof byDay>();
    for (const d of byDay) groups.set(bucketOf(d.day, grain), [...(groups.get(bucketOf(d.day, grain)) ?? []), d]);
    return {
      t: sumProjections(byDay.map((d) => d.p)),
      rows: [...groups].map(([key, ds]) => ({ key, label: bucketLabel(key, grain), p: sumProjections(ds.map((d) => d.p)) })),
    };
  }, [days, grain, values]);

  const minus = (n: number) => money(n ? -n : 0);
  const steps = [
    { label: "Ganancia si te recibieran todos los pedidos", value: money(t.potential) },
    { label: "Se cae por cancelaciones", value: minus(t.lostCancelled), sub: `${count(t.cancelled)} pedidos` },
    { label: "Se cae por pedidos no entregados", value: minus(t.lostReturned), sub: `${count(t.returned)} pedidos` },
    { label: "Costo de las devoluciones", value: minus(t.returns) },
    ...(filtered ? [] : [{ label: "Pauta publicitaria", value: minus(t.adSpend) }, { label: "Gastos del negocio", value: minus(t.expenses) }]),
  ];
  const tooExpensive = t.cpaOrders > t.maxCpa;
  const cards = [
    { label: "Ventas que cobrarías", value: money(t.revenue), sub: `${count(t.delivered)} de ${t.generated} pedidos entregados` },
    { label: "Margen neto", value: filtered ? "—" : pct(t.margin), sub: "Sobre las ventas cobradas" },
    { label: "CPA máximo por pedido", value: money(t.maxCpa), sub: filtered ? "Quita los filtros para ver tu CPA" : `Tu CPA actual: ${money(t.cpaOrders)}`, tone: tooExpensive ? "text-red-600" : "text-emerald-600" },
    { label: "ROAS cobrado", value: Number.isFinite(t.roas) ? `${t.roas.toFixed(2)}x` : "—", sub: `CPA por entregado: ${money(t.cpaDelivered)}` },
  ];

  return (
    <>
      <section className="card space-y-3 p-5">
        <div>
          <h2 className="font-semibold">Tu ganancia aproximada</h2>
          <p className="text-sm text-zinc-500">Ganancia anticipada: los pedidos que siguen abiertos cierran con estos porcentajes. Lo ya entregado, devuelto o cancelado usa su dato real.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {FIELDS.map(({ key, label }) => (
            <label key={key} className="text-xs font-medium text-zinc-600">
              {label}
              <input type="number" min={0} max={key === "returnCost" ? undefined : 100} step={key === "returnCost" ? 500 : 0.5} value={values[key]} onChange={(e) => change(key, e.target.value)} className="input mt-1 py-1.5 text-sm" />
            </label>
          ))}
        </div>
      </section>

      {days.length === 0 ? (
        <p className="card p-6 text-center text-sm text-zinc-400">Sin pedidos ni pauta en este periodo.</p>
      ) : (
        <>
          <section className="card overflow-hidden p-0">
            <div className={cn("p-5 text-white", t.net >= 0 ? "bg-emerald-700" : "bg-red-700")}>
              <p className="text-sm">{filtered ? "Ganancia anticipada antes de pauta y gastos" : "Ganancia anticipada"}</p>
              <p className="mt-1 text-4xl font-bold tabular-nums">{money(t.net)}</p>
              <p className="mt-1 text-sm">Es un cálculo aproximado, no plata cobrada.</p>
            </div>
            <dl className="divide-y divide-zinc-100 px-5 text-sm">
              {steps.map((s) => (
                <div key={s.label} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-zinc-600">{s.label}{s.sub && <span className="text-zinc-400"> · {s.sub}</span>}</dt>
                  <dd className="whitespace-nowrap font-medium tabular-nums">{s.value}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-4 py-3 font-semibold">
                <dt>Lo que te quedaría</dt>
                <dd className={cn("whitespace-nowrap tabular-nums", t.net >= 0 ? "text-emerald-700" : "text-red-600")}>{money(t.net)}</dd>
              </div>
            </dl>
          </section>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <div key={c.label} className="card p-4">
                <p className="text-xs font-medium text-zinc-500">{c.label}</p>
                <p className={cn("mt-1 text-xl font-bold tabular-nums", c.tone)}>{c.value}</p>
                <p className="mt-1 text-xs text-zinc-500">{c.sub}</p>
              </div>
            ))}
          </div>

          <section className="card overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 p-4">
              <h2 className="font-semibold">Aproximada por {grain === "dia" ? "día" : grain === "semana" ? "semana" : "mes"}</h2>
              <div className="flex rounded-lg border border-zinc-200 p-0.5 text-xs">
                {(["dia", "semana", "mes"] as const).map((g) => (
                  <button key={g} type="button" onClick={() => setGrain(g)} className={cn("rounded-md px-3 py-1 font-medium", grain === g ? "bg-zinc-900 text-white" : "text-zinc-600")}>
                    {g === "dia" ? "Diario" : g === "semana" ? "Semanal" : "Mensual"}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
                  <tr>{["Fecha", "Pedidos", "Cancelados", "Entregados", "Devueltos", "Ventas cobradas", "Devoluciones", "Pauta", "Ganancia anticipada"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 tabular-nums">
                  {rows.map(({ key, label, p }) => (
                    <tr key={key}>
                      <td className="whitespace-nowrap px-3 py-2 font-medium">{label}</td>
                      <td className="px-3 py-2">{p.generated}</td>
                      <td className="px-3 py-2">{count(p.cancelled)}</td>
                      <td className="px-3 py-2">{count(p.delivered)}</td>
                      <td className="px-3 py-2">{count(p.returned)}</td>
                      <td className="px-3 py-2">{money(p.revenue)}</td>
                      <td className="px-3 py-2">{minus(p.returns)}</td>
                      <td className="px-3 py-2">{minus(p.adSpend)}</td>
                      <td className={cn("px-3 py-2 font-semibold", p.net >= 0 ? "text-emerald-700" : "text-red-600")}>{money(p.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
