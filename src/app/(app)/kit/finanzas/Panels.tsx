"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Link2, RefreshCw, Trash2, Upload } from "lucide-react";
import { FormMessage } from "@/components/FormMessage";
import { daysAgo, parseCsv, parseDate, parseMoney, parseXlsx, splitHeader } from "@/lib/orders";
import { PLATFORM_LABEL, detectSpendColumns, type ExpenseRow, type SpendRow } from "@/lib/finance";
import { addExpense, connectMeta, deleteExpense, deleteSpendDay, disconnectMeta, saveSpendRows, syncMeta, updateMetaRate } from "./actions";
import type { MetaLink } from "./FinanceDashboard";

type Money = (n: number) => string;
const num = (s: string) => parseFloat(s.replace(/[^\d.,]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));

async function readRows(file: File) {
  const buf = await file.arrayBuffer();
  if (/\.xlsx?$/i.test(file.name)) return parseXlsx(buf);
  const utf8 = new TextDecoder("utf-8").decode(buf);
  return parseCsv(utf8.includes("�") ? new TextDecoder("windows-1252").decode(buf) : utf8);
}

/* ------------------------------------------------------------------ Meta */

export function MetaPanel({ meta }: { meta: MetaLink | null }) {
  const [token, setToken] = useState("");
  const [account, setAccount] = useState("");
  const [rate, setRate] = useState(String(meta?.fx_rate ?? 1));
  const [msg, setMsg] = useState<{ error?: string; success?: string }>({});
  const [pending, start] = useTransition();
  const auto = useRef(false);

  const run = (fn: () => Promise<{ error?: string; saved?: number }>) =>
    start(async () => {
      const r = await fn();
      setMsg(r.error ? { error: r.error } : { success: `Listo: ${r.saved ?? 0} días de gasto real de Meta.` });
    });

  // Se actualiza solo al abrir el tablero si pasaron más de 6 horas.
  useEffect(() => {
    if (!meta || auto.current) return;
    auto.current = true;
    const age = meta.last_sync_at ? Date.now() - new Date(meta.last_sync_at).getTime() : Infinity;
    if (age > 6 * 3600e3) start(async () => { await syncMeta(14); });
  }, [meta]);

  if (meta) {
    return (
      <section className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Link2 className="size-4 text-blue-600" /> Meta Ads conectado</h2>
        <p className="text-sm text-zinc-600">
          {meta.account_name ?? "Cuenta"} · act_{meta.ad_account_id} · {meta.account_currency ?? "—"}
          <br />
          <span className="text-xs text-zinc-400">{meta.last_sync_at ? `Actualizado ${new Date(meta.last_sync_at).toLocaleString("es")}` : "Sin actualizar"}</span>
        </p>
        {meta.last_error && <p className="text-xs text-red-600">Último error: {meta.last_error}</p>}
        <div>
          <label className="label">Tasa de cambio (1 {meta.account_currency ?? "moneda de Meta"} = ? en tu moneda)</label>
          <div className="flex gap-2">
            <input className="input py-1.5" value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" />
            <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => run(() => updateMetaRate(num(rate)))}>Guardar</button>
          </div>
          <p className="hint">Déjala en 1 si tu cuenta de Meta ya está en la misma moneda que vendes.</p>
        </div>
        <FormMessage error={msg.error} success={msg.success} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => run(() => syncMeta(90))}>
            <RefreshCw className={pending ? "size-4 animate-spin" : "size-4"} /> {pending ? "Actualizando..." : "Actualizar ahora"}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => start(() => disconnectMeta())}>Desconectar</button>
        </div>
      </section>
    );
  }

  return (
    <section className="card space-y-3 p-5">
      <h2 className="flex items-center gap-2 font-semibold"><Link2 className="size-4 text-blue-600" /> Conectar Meta Ads</h2>
      <p className="text-sm text-zinc-500">Trae solo el gasto real de cada día desde tu cuenta publicitaria. Se actualiza solo cada vez que abres el tablero.</p>
      <details className="rounded-lg bg-zinc-50 p-3 text-xs text-zinc-600">
        <summary className="cursor-pointer font-medium text-zinc-800">¿Cómo saco la llave?</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>Entra a <a className="text-blue-600 underline" href="https://business.facebook.com/settings/system-users" target="_blank" rel="noreferrer">Business Manager → Usuarios del sistema</a> y crea uno (rol Administrador).</li>
          <li>Pulsa <b>Asignar activos</b> → tu cuenta publicitaria → permiso <b>Ver rendimiento</b>.</li>
          <li>Pulsa <b>Generar token</b>, elige tu app y marca <b>ads_read</b>. Copia la llave.</li>
          <li>El ID de la cuenta está en el <a className="text-blue-600 underline" href="https://adsmanager.facebook.com/adsmanager/manage/campaigns" target="_blank" rel="noreferrer">Administrador de anuncios</a> (número después de act=).</li>
        </ol>
        <p className="mt-2">Si no tienes app, crea una gratis en <a className="text-blue-600 underline" href="https://developers.facebook.com/apps/creation/" target="_blank" rel="noreferrer">developers.facebook.com</a> (tipo Empresa). O sube el reporte de Meta en el panel de pauta.</p>
      </details>
      <input className="input" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Llave de acceso (EAA...)" type="password" autoComplete="off" />
      <input className="input" value={account} onChange={(e) => setAccount(e.target.value)} placeholder="ID de cuenta publicitaria (ej. 123456789)" inputMode="numeric" />
      <div>
        <input className="input" value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" placeholder="Tasa de cambio" />
        <p className="hint">Tasa de cambio: 1 si Meta te cobra en la misma moneda que vendes; si Meta está en USD y vendes en COP, escribe por ejemplo 4000.</p>
      </div>
      <FormMessage error={msg.error} success={msg.success} />
      <button type="button" className="btn btn-primary btn-sm w-full" disabled={pending} onClick={() => run(() => connectMeta(token, account, num(rate)))}>
        {pending ? "Conectando..." : "Conectar y traer últimos 90 días"}
      </button>
    </section>
  );
}

/* ----------------------------------------------------------------- Pauta */

export function SpendPanel({ spend, money }: { spend: SpendRow[]; money: Money }) {
  const today = daysAgo(0);
  const [platform, setPlatform] = useState("tiktok");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [amount, setAmount] = useState("");
  const [msg, setMsg] = useState<{ error?: string; success?: string }>({});
  const [pending, start] = useTransition();

  const saveManual = () => {
    const total = num(amount);
    const a = new Date(`${from}T12:00:00Z`), b = new Date(`${to || from}T12:00:00Z`);
    const days = Math.round((b.getTime() - a.getTime()) / 864e5) + 1;
    if (!(total >= 0) || days < 1 || days > 366) return setMsg({ error: "Revisa las fechas y el monto." });
    const rows = Array.from({ length: days }, (_, i) => ({ day: new Date(a.getTime() + i * 864e5).toISOString().slice(0, 10), amount: total / days }));
    start(async () => {
      const r = await saveSpendRows(platform, rows);
      setMsg(r.error ? { error: r.error } : { success: "Gasto guardado." });
      if (!r.error) setAmount("");
    });
  };

  const importFile = (file: File) =>
    start(async () => {
      try {
        const { headers, body } = splitHeader(await readRows(file));
        const c = detectSpendColumns(headers);
        if (c.day < 0 || c.amount < 0) return setMsg({ error: "No encontré las columnas de fecha (Día) y de gasto (Importe gastado). En Meta exporta el informe con desglose por día." });
        const byDay = new Map<string, number>();
        for (const r of body) {
          const d = parseDate(r[c.day]);
          if (d) byDay.set(d, (byDay.get(d) ?? 0) + parseMoney(r[c.amount]));
        }
        const res = await saveSpendRows(platform, [...byDay].map(([day, a]) => ({ day, amount: a })));
        setMsg(res.error ? { error: res.error } : { success: `Importados ${res.saved} días de ${PLATFORM_LABEL[platform]}.` });
      } catch (e) {
        setMsg({ error: `No se pudo leer el archivo: ${(e as Error).message}` });
      }
    });

  return (
    <section className="card space-y-3 p-5">
      <h2 className="font-semibold">Pauta: TikTok, Meta y otros</h2>
      <select className="input py-1.5" value={platform} onChange={(e) => setPlatform(e.target.value)}>
        <option value="tiktok">TikTok Ads</option>
        <option value="meta">Meta Ads (sin conexión automática)</option>
        <option value="otros">Otros (Google, influencers…)</option>
      </select>
      <label className="btn btn-secondary btn-sm w-full cursor-pointer">
        <Upload className="size-4" /> Subir reporte por día (CSV o Excel)
        <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ""; }} />
      </label>
      <p className="hint">En el administrador de anuncios: informe con desglose por <b>día</b> y la columna <b>importe gastado</b>.</p>
      <div className="grid grid-cols-2 gap-2">
        <input type="date" value={from} max={today} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} className="input py-1.5" />
        <input type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} className="input py-1.5" />
      </div>
      <div className="flex gap-2">
        <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="Total gastado en esas fechas" />
        <button type="button" className="btn btn-primary btn-sm" disabled={pending || !amount} onClick={saveManual}>Guardar</button>
      </div>
      <FormMessage error={msg.error} success={msg.success} />
      {spend.length > 0 && (
        <ul className="max-h-48 space-y-1 overflow-y-auto border-t border-zinc-100 pt-3 text-sm">
          {spend.slice(0, 40).map((s) => (
            <li key={`${s.day}-${s.platform}`} className="flex items-center justify-between gap-2">
              <span className="text-zinc-600">{s.day} · <span className="text-xs text-zinc-400">{PLATFORM_LABEL[s.platform] ?? s.platform}</span></span>
              <span className="flex items-center gap-2 tabular-nums">
                {money(s.amount)}
                <button type="button" onClick={() => start(() => deleteSpendDay(s.day, s.platform))} className="text-zinc-400 hover:text-red-600" aria-label="Borrar"><Trash2 className="size-3.5" /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- Gastos */

const CONCEPTS = ["Shopify", "Herramientas / apps", "Confirmación de pedidos", "Creativos / UGC", "Sueldos", "Dominio", "Otros"];

export function ExpensesPanel({ expenses, money }: { expenses: ExpenseRow[]; money: Money }) {
  const [day, setDay] = useState(daysAgo(0));
  const [concept, setConcept] = useState("");
  const [amount, setAmount] = useState("");
  const [msg, setMsg] = useState<{ error?: string; success?: string }>({});
  const [pending, start] = useTransition();

  return (
    <section className="card space-y-3 p-5">
      <h2 className="font-semibold">Gastos del negocio</h2>
      <p className="text-sm text-zinc-500">Todo lo que no es pauta: suscripciones, confirmadoras, creativos, sueldos.</p>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await addExpense(day, concept, num(amount));
            setMsg(r.error ? { error: r.error } : { success: "Gasto agregado." });
            if (!r.error) { setAmount(""); setConcept(""); }
          });
        }}
      >
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="input py-1.5" />
        <input list="conceptos" className="input" value={concept} onChange={(e) => setConcept(e.target.value)} placeholder="Concepto (ej. Shopify)" />
        <datalist id="conceptos">{CONCEPTS.map((c) => <option key={c} value={c} />)}</datalist>
        <div className="flex gap-2">
          <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="Monto" />
          <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>Agregar</button>
        </div>
      </form>
      <FormMessage error={msg.error} success={msg.success} />
      {expenses.length > 0 && (
        <ul className="max-h-48 space-y-1 overflow-y-auto border-t border-zinc-100 pt-3 text-sm">
          {expenses.slice(0, 40).map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-2">
              <span className="truncate text-zinc-600">{x.day} · {x.concept}</span>
              <span className="flex items-center gap-2 tabular-nums">
                {money(x.amount)}
                <button type="button" onClick={() => start(() => deleteExpense(x.id))} className="text-zinc-400 hover:text-red-600" aria-label="Borrar"><Trash2 className="size-3.5" /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
