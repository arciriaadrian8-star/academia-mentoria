"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Copy, Megaphone, MessageCircle, Users } from "lucide-react";
import { daysAgo, prettyName, STATUS_LABEL, waPhone, type Contact, type GroupStat, type Totals } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { Stat } from "@/components/kit/KitUI";
import { FormMessage } from "@/components/FormMessage";
import { deleteSpend, saveSpend } from "./actions";
import type { RadarData, RadarRow, SpendDay } from "./OrdersCenter";

type Money = (n: number) => string;
const pct = (x: number, d = 0) => (Number.isFinite(x) ? `${(x * 100).toFixed(d)}%` : "—");

/* -------------------------------------------------------- utilidad real */

export function ProfitHero({ totals: t, money, productSelected, hasSpend }: { totals: Totals; money: Money; productSelected: boolean; hasSpend: boolean }) {
  const good = t.profit > 0;
  return (
    <section className="space-y-3">
      <div className={cn("rounded-2xl border-2 p-5", good ? "border-emerald-300 bg-emerald-50" : "border-red-300 bg-red-50")}>
        <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">
          {productSelected ? "Utilidad antes de anuncios de este producto" : "Lo que ganaste de verdad en el periodo"}
        </p>
        <p className={cn("mt-1 text-4xl font-bold tabular-nums", good ? "text-emerald-700" : "text-red-700")}>{money(t.profit)}</p>
        <p className="mt-1 text-sm text-zinc-700">
          Cobraste {money(t.revenue)} de {t.delivered} pedidos entregados · margen real {pct(t.margin, 1)}
        </p>
        {t.pending > 0 && (
          <p className="mt-2 rounded-lg bg-white/70 p-2.5 text-sm text-zinc-700">
            Tienes <strong>{t.pending} {t.pending === 1 ? "pedido" : "pedidos"} en camino o con novedad</strong>. Si terminan como los demás ({pct(t.deliveryRate)}{" "}
            entregados), tu utilidad quedaría en <strong>{money(t.projected)}</strong>.
          </p>
        )}
        {!productSelected && !hasSpend && (
          <p className="mt-2 rounded-lg bg-amber-100/70 p-2.5 text-sm text-amber-900">
            Aún no registras tu gasto en anuncios de este periodo: esta cifra todavía no descuenta la publicidad. Regístralo en «Gasto en publicidad».
          </p>
        )}
        {productSelected && <p className="mt-2 text-xs text-zinc-500">El gasto en anuncios es de todos tus productos, por eso aquí no se descuenta.</p>}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Entregados de los terminados" value={pct(t.deliveryRate, 1)} tone={t.deliveryRate >= 0.75 ? "good" : t.deliveryRate >= 0.6 ? "warn" : "bad"} note={`${t.delivered} entregados · ${t.returned} devueltos`} />
        <Stat label="Cancelados" value={pct(t.cancelRate, 1)} tone={t.cancelRate <= 0.15 ? "good" : t.cancelRate <= 0.25 ? "warn" : "bad"} note={`${t.cancelled} de ${t.generated} pedidos`} />
        <Stat label="CPA real (por entregado)" value={money(t.cpaReal)} tone={t.cpaReal <= t.maxCpaReal ? "good" : Number.isFinite(t.cpaReal) ? "bad" : undefined} note={`Máximo para no perder: ${money(t.maxCpaReal)}`} />
        <Stat label="Te costaron las devoluciones" value={money(t.returns)} tone={t.returns > 0 ? "warn" : undefined} note={`ROAS real: ${Number.isFinite(t.roasReal) ? `${t.roasReal.toFixed(2)}x` : "—"}`} />
      </div>
    </section>
  );
}

export function Funnel({ totals: t }: { totals: Totals }) {
  const items: [string, number, string][] = [
    ["Generados", t.generated, "bg-zinc-100 text-zinc-800"],
    ["Cancelados", t.cancelled, "bg-zinc-100 text-zinc-500"],
    ["En camino", t.inTransit, "bg-brand/10 text-brand"],
    ["Con novedad", t.novelty, "bg-amber-50 text-amber-800"],
    ["Entregados", t.delivered, "bg-emerald-50 text-emerald-700"],
    ["Devueltos", t.returned, "bg-red-50 text-red-700"],
  ];
  return (
    <section className="card p-5">
      <h2 className="font-semibold">Tus pedidos del periodo</h2>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
        {items.map(([label, value, cls]) => (
          <div key={label} className={cn("rounded-xl p-3", cls)}>
            <p className="text-xl font-bold tabular-nums">{value}</p>
            <p className="text-xs">{label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------- tablas */

export function GroupTable({ title, rows, money, showProfit }: { title: string; rows: GroupStat[]; money: Money; showProfit?: boolean }) {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  const shown = all ? rows : rows.slice(0, 10);
  return (
    <section className="card overflow-hidden">
      <h2 className="p-5 pb-3 font-semibold">{title}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
            <tr>
              <th className="px-5 py-2 font-medium">Nombre</th>
              <th className="px-3 py-2 text-right font-medium">Pedidos</th>
              <th className="px-3 py-2 text-right font-medium">Entregados</th>
              <th className="px-3 py-2 text-right font-medium">Devueltos</th>
              <th className="px-3 py-2 text-right font-medium">Efectividad</th>
              {showProfit && <th className="px-5 py-2 text-right font-medium">Utilidad sin anuncios</th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const finalized = r.delivered + r.returned;
              const enough = finalized >= 3;
              return (
                <tr key={r.name} className="border-t border-zinc-100">
                  <td className="max-w-56 truncate px-5 py-2 font-medium">{prettyName(r.name)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.orders}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.delivered}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.returned}</td>
                  <td className="px-3 py-2 text-right">
                    {enough ? (
                      <span className={cn("chip", r.rate >= 0.75 ? "bg-emerald-50 text-emerald-700" : r.rate >= 0.6 ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700")}>
                        {pct(r.rate)}
                      </span>
                    ) : (
                      <span className="text-xs text-zinc-400" title="Menos de 3 pedidos terminados">pocos datos</span>
                    )}
                  </td>
                  {showProfit && <td className={cn("px-5 py-2 text-right font-semibold tabular-nums", r.beforeAds >= 0 ? "text-emerald-700" : "text-red-700")}>{money(r.beforeAds)}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > 10 && (
        <button type="button" onClick={() => setAll(!all)} className="w-full border-t border-zinc-100 py-2 text-sm font-semibold text-brand hover:bg-zinc-50">
          {all ? "Ver menos" : `Ver las ${rows.length}`}
        </button>
      )}
    </section>
  );
}

export function CitiesToExclude({ cities }: { cities: GroupStat[] }) {
  const [copied, setCopied] = useState(false);
  const list = cities.map((c) => prettyName(c.name)).join(", ");
  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 font-semibold"><Megaphone className="size-4 text-red-500" /> Ciudades que te cuestan plata</h2>
      {cities.length === 0 ? (
        <p className="mt-2 text-sm text-zinc-500">Ninguna por ahora. Aparecen cuando una ciudad tiene 5 o más pedidos terminados y entrega claramente menos que tu promedio.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-zinc-500">Entregan mucho menos que tu promedio. Exclúyelas en la segmentación de tus anuncios de Meta o pide pago anticipado ahí.</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {cities.map((c) => (
              <li key={c.name} className="flex justify-between gap-2">
                <span>{prettyName(c.name)}</span>
                <span className="text-zinc-500 tabular-nums">
                  {pct(c.rate)} · {c.delivered + c.returned} terminados
                </span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-secondary btn-sm mt-3 w-full"
            onClick={async () => {
              await navigator.clipboard.writeText(list);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "¡Copiado!" : "Copiar lista para Meta"}
          </button>
        </>
      )}
    </section>
  );
}

/* -------------------------------------------------------- WhatsApp */

const TEMPLATES = [
  {
    id: "confirmar",
    label: "Confirmar pedido",
    text: (c: Contact, first: string, store: string) =>
      `Hola ${first} 👋 Te escribimos de ${store || "la tienda"} para confirmar tu pedido de ${c.product || "tu producto"}. ¿Nos confirmas que lo recibes${c.city ? ` en ${prettyName(c.city)}` : ""}? El pago es contra entrega, cuando lo recibes. ¡Gracias!`,
  },
  {
    id: "novedad",
    label: "Salvar una novedad",
    text: (c: Contact, first: string, store: string) =>
      `Hola ${first}, te escribimos de ${store || "la tienda"}. Tu pedido de ${c.product || "tu producto"}${c.guide ? ` (guía ${c.guide})` : ""} tiene una novedad con la transportadora${c.novelty ? `: ${c.novelty.toLowerCase()}` : ""}. ¿Nos ayudas confirmando tu dirección completa y un horario en el que estés para entregártelo? 🙏`,
  },
  {
    id: "reparto",
    label: "Aviso de reparto hoy",
    text: (c: Contact, first: string, store: string) =>
      `Hola ${first} 🚚 Te escribimos de ${store || "la tienda"}: tu pedido de ${c.product || "tu producto"}${c.guide ? ` (guía ${c.guide})` : ""} va en camino. Ten listo el pago contra entrega para recibirlo. ¡Que lo disfrutes!`,
  },
] as const;

const DONE_KEY = "pedidos-escritos";
const STORE_KEY = "pedidos-tienda";

export function Novelties({ contacts, countryCode }: { contacts: Record<string, Contact>; countryCode: string }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [store, setStore] = useState("");
  const [all, setAll] = useState(false);
  const [template, setTemplate] = useState<(typeof TEMPLATES)[number]["id"] | "auto">("auto");

  useEffect(() => {
    try {
      setDone(JSON.parse(window.localStorage.getItem(DONE_KEY) ?? "{}"));
      setStore(window.localStorage.getItem(STORE_KEY) ?? "");
    } catch {
      /* sin almacenamiento */
    }
  }, []);
  const mark = (id: string) => {
    const next = { ...done, [id]: !done[id] };
    if (!next[id]) delete next[id];
    setDone(next);
    try {
      window.localStorage.setItem(DONE_KEY, JSON.stringify(next));
    } catch {
      /* sin almacenamiento */
    }
  };

  const list = Object.entries(contacts)
    .filter(([, c]) => c.status === "novedad" || c.status === "en_camino")
    .sort(([, a], [, b]) => (a.status === b.status ? (a.date ?? "").localeCompare(b.date ?? "") : a.status === "novedad" ? -1 : 1));
  const shown = all ? list : list.slice(0, 15);
  const pendingCount = list.filter(([id]) => !done[id]).length;

  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><MessageCircle className="size-4 text-emerald-600" /> Pedidos para salvar hoy</h2>
          <p className="text-sm text-zinc-500">
            {list.length ? `${pendingCount} por escribir. Primero las novedades: cada pedido que salvas es plata que no pierdes.` : "Novedades y pedidos en camino del reporte que subiste."}
          </p>
        </div>
        {list.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <input value={store} onChange={(e) => { setStore(e.target.value); try { window.localStorage.setItem(STORE_KEY, e.target.value); } catch { /* */ } }} placeholder="Nombre de tu tienda" className="input w-44 py-1.5" aria-label="Nombre de tu tienda" />
            <select value={template} onChange={(e) => setTemplate(e.target.value as typeof template)} className="input w-auto py-1.5" aria-label="Mensaje">
              <option value="auto">Mensaje según el estado</option>
              {TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {list.length === 0 ? (
        <p className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600">
          Para ver los botones de WhatsApp, sube el reporte de hoy. Por tu privacidad, los teléfonos de tus clientes no se guardan: solo se usan en esta pestaña.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-zinc-100">
          {shown.map(([id, c]) => {
            const first = (c.name || "").trim().split(/\s+/)[0] ? prettyName((c.name || "").trim().split(/\s+/)[0]) : "";
            const t = TEMPLATES.find((x) => x.id === (template === "auto" ? (c.status === "novedad" ? "novedad" : "reparto") : template))!;
            const phone = waPhone(c.phone, countryCode);
            const href = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(t.text(c, first, store))}` : "";
            return (
              <li key={id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 py-3", done[id] && "opacity-50")}>
                <div className="min-w-[15rem] flex-1">
                  <p className="text-sm font-semibold">
                    {c.name || "Cliente"} <span className="font-normal text-zinc-500">· {prettyName(c.city)}</span>
                  </p>
                  <p className="text-xs text-zinc-500">
                    <span className={cn("chip mr-1 whitespace-nowrap", c.status === "novedad" ? "bg-amber-50 text-amber-800" : "bg-brand/10 text-brand")}>{STATUS_LABEL[c.status]}</span>
                    {c.product}
                    {c.guide && ` · guía ${c.guide}`}
                    {c.novelty && ` · ${c.novelty}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => !done[id] && mark(id)}>
                      <MessageCircle className="size-3.5" /> WhatsApp
                    </a>
                  ) : (
                    <span className="text-xs text-zinc-400">Sin teléfono</span>
                  )}
                  <button type="button" onClick={() => mark(id)} className="btn btn-secondary btn-sm">
                    {done[id] ? <Check className="size-3.5" /> : null}
                    {done[id] ? "Escrito" : "Ya escribí"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > 15 && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 text-sm font-semibold text-brand hover:underline">
          {all ? "Ver menos" : `Ver los ${list.length}`}
        </button>
      )}
    </section>
  );
}

/* -------------------------------------------------------- gasto en anuncios */

export function SpendForm({ spend, money, spendInPeriod }: { spend: SpendDay[]; money: Money; spendInPeriod: number }) {
  const today = daysAgo(0);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const recent = spend.slice(0, 10);

  return (
    <section className="card p-5">
      <h2 className="font-semibold">Gasto en publicidad</h2>
      <p className="text-sm text-zinc-500">
        En el periodo: <strong className="text-zinc-900">{money(spendInPeriod)}</strong>. Registra lo que gastaste en Meta y TikTok (un día o un rango).
      </p>
      <form
        className="mt-3 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          start(async () => {
            const res = await saveSpend(from, to, parseFloat(amount.replace(/[^\d.]/g, "")));
            if (res.error) setError(res.error);
            else setAmount("");
          });
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="gasto-desde">Desde</label>
            <input id="gasto-desde" type="date" value={from} max={today} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} className="input py-1.5" />
          </div>
          <div>
            <label className="label" htmlFor="gasto-hasta">Hasta</label>
            <input id="gasto-hasta" type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} className="input py-1.5" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="gasto-monto">Total gastado en esas fechas</label>
          <input id="gasto-monto" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="input" placeholder="Ej: 350000" required />
          <p className="hint">Si eliges varios días, se reparte por igual. Si un día ya tenía gasto, se reemplaza.</p>
        </div>
        <FormMessage error={error} />
        <button type="submit" disabled={pending} className="btn btn-primary btn-sm w-full">{pending ? "Guardando..." : "Guardar gasto"}</button>
      </form>
      {recent.length > 0 && (
        <ul className="mt-4 space-y-1 border-t border-zinc-100 pt-3 text-sm">
          {recent.map((s) => (
            <li key={s.day} className="flex items-center justify-between gap-2">
              <span className="text-zinc-600">{s.day}</span>
              <span className="flex items-center gap-2 tabular-nums">
                {money(s.amount)}
                <button type="button" onClick={() => start(() => deleteSpend(s.day, s.day))} className="text-xs text-zinc-400 hover:text-red-600" aria-label={`Borrar gasto del ${s.day}`}>
                  ✕
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* -------------------------------------------------------- radar */

function RadarList({ title, rows }: { title: string; rows: RadarRow[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-1 text-xs text-zinc-400">Aún no hay suficientes alumnos con datos.</p>
      ) : (
        <ul className="mt-2 space-y-1.5 text-sm">
          {rows.slice(0, 8).map((r) => (
            <li key={r.nombre} className="flex justify-between gap-2">
              <span className="truncate">{prettyName(r.nombre)}</span>
              <span className="shrink-0 text-zinc-500 tabular-nums">
                {r.efectividad !== null ? (
                  <span className={cn("font-semibold", r.efectividad >= 75 ? "text-emerald-700" : r.efectividad >= 60 ? "text-amber-700" : "text-red-700")}>{r.efectividad}%</span>
                ) : (
                  "—"
                )}{" "}
                · {r.pedidos} ped.
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Radar({ radar }: { radar: RadarData | null }) {
  return (
    <section className="card overflow-hidden">
      <div className="bg-gradient-to-br from-brand/10 to-white p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Users className="size-4 text-brand" /> Radar de la comunidad · últimos 30 días{radar?.country ? ` · ${radar.country}` : ""}</h2>
        <p className="text-sm text-zinc-600">
          Efectividad de entrega real de los alumnos de la academia. Los datos son anónimos y solo aparecen cuando hay 3 o más alumnos detrás de cada dato.
        </p>
      </div>
      {radar ? (
        <div className="grid gap-6 p-5 md:grid-cols-3">
          <RadarList title="Productos más pedidos" rows={radar.productos} />
          <RadarList title="Ciudades" rows={radar.ciudades} />
          <RadarList title="Transportadoras" rows={radar.transportadoras} />
        </div>
      ) : (
        <p className="p-5 text-sm text-zinc-500">El radar se activa cuando la comunidad empieza a subir sus pedidos.</p>
      )}
    </section>
  );
}
