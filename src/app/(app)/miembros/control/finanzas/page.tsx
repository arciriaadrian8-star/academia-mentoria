import Link from "next/link";
import { ArrowLeft, Settings2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getCopPerUsd } from "@/lib/fx";
import { channelLabel, CHANNELS, formatDay, type AcademyMember, type AcademyMemberPayment } from "@/lib/academyMembers";
import { computeFinance, cop, DEFAULT_FINANCE, monthLabel, usd, type FinanceSettings } from "@/lib/academyFinance";
import { cn } from "@/lib/utils";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { saveFinanceSettings } from "./actions";

const FALLBACK_COP_PER_USD = 3700;

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: React.ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={cn("text-2xl font-bold", tone === "good" && "text-emerald-700", tone === "bad" && "text-red-700")}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-zinc-500">{sub}</p>}
    </div>
  );
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { supabase } = await requireAdmin();
  const [{ data: rows }, { data: paymentRows }, { data: settingsRow, error: settingsError }, liveRate] = await Promise.all([
    supabase.from("academy_members").select("*"),
    supabase.from("academy_member_payments").select("*"),
    supabase.from("academy_finance_settings").select("*").eq("id", 1).maybeSingle(),
    getCopPerUsd(),
  ]);
  const rate = liveRate ?? FALLBACK_COP_PER_USD;
  const settings: FinanceSettings = { ...DEFAULT_FINANCE, ...((settingsRow as Partial<FinanceSettings> | null) ?? {}) };
  const f = computeFinance((rows ?? []) as AcademyMember[], (paymentRows ?? []) as AcademyMemberPayment[], settings, rate);
  const both = (n: number) => <>{usd(n)} <span className="text-zinc-400">·</span> {cop(n, rate)}</>;
  const maxMonth = Math.max(1, ...f.history.map((h) => h.grossUsd));
  const last = f.projection[f.projection.length - 1];
  const r = f.renewal;
  const GOAL = 86;
  const pctText = (n: number | null) => (n === null ? "—" : `${Math.round(n)}%`);
  const costRows = [...settings.fixed_costs, { name: "", usd: 0 }, { name: "", usd: 0 }, { name: "", usd: 0 }];

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/miembros/control" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Control de membresías
      </Link>
      <PageHeader
        title="Finanzas de la academia"
        description="Lo que ya entró, tu MRR real después de comisiones y gastos, y hacia dónde va. Todo sale del Control de membresías."
      />
      {settingsError && <div className="mb-4"><FormMessage error="Falta aplicar la actualización de la base de datos (upgrade-25-finanzas-academia.sql). Se usan los valores por defecto." /></div>}
      {ok && <div className="mb-4"><FormMessage success="Ajustes guardados." /></div>}
      {error && <div className="mb-4"><FormMessage error={error} /></div>}

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Lo que ya entró</h2>
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Total recibido (bruto)" value={usd(f.collected.gross)} sub={<>{cop(f.collected.gross, rate)} · {f.collected.payments} pagos</>} />
        <Kpi label="Confirmado" value={usd(f.collected.confirmed)} tone="good" sub={<>{f.collected.confirmedPayments} pagos registrados (Skool, Whop y los «Pagó» del panel)</>} />
        <Kpi label="Estimado (sin registro)" value={usd(f.collected.estimated)} sub={<>{f.collected.estimatedPayments} periodos que según sus fechas pagó, sobre todo Nequi. Márcalos con «Pagó» para confirmarlos.</>} />
        <Kpi label="Te quedó (sin comisiones)" value={usd(f.collected.net)} tone="good" sub={<>Comisiones: {usd(f.collected.fee)} · {cop(f.collected.net, rate)}</>} />
      </div>
      <div className="mb-8 grid gap-3 sm:grid-cols-2">
        <Kpi label="Recibido este mes" value={usd(f.thisMonth.grossUsd)} sub={<>{cop(f.thisMonth.grossUsd, rate)} · {f.thisMonth.payments} pagos ({usd(f.thisMonth.confirmedUsd)} confirmado)</>} />
        <Kpi label="Falta por entrar este mes" value={usd(f.pending.usd)} sub={<>{f.pending.count} cobros pendientes hasta fin de mes</>} />
      </div>

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Renovación</h2>
      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <Kpi
          label="% de renovación (por cobro)"
          value={pctText(r.pct)}
          tone={r.pct === null ? undefined : r.pct >= GOAL ? "good" : "bad"}
          sub={<>{r.renewed} de {r.due} cobros de renovación pasaron · meta {GOAL}%</>}
        />
        <Kpi label="Renovaron el 2º mes" value={pctText(r.firstPct)} sub={<>{r.firstRenewed} de {r.firstDue} alumnos a los que ya les tocaba</>} />
        <Kpi label="No renovaron" value={String(r.misses.length)} tone={r.misses.length ? "bad" : undefined} sub={<>Cuenta cuando pasan los 3 días de gracia sin pago. Solo alumnos desde el 14/11.</>} />
      </div>
      {r.misses.length > 0 && (
        <div className="card mb-8 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-100 text-left text-xs font-semibold text-zinc-500">
              <tr><th className="px-4 py-2.5">Alumno</th><th className="px-4 py-2.5">Medio</th><th className="px-4 py-2.5">Le tocaba renovar</th><th className="px-4 py-2.5">Estado</th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {r.misses.map((x) => (
                <tr key={x.id}>
                  <td className="px-4 py-2.5 font-medium"><Link href={`/miembros/control/${x.id}`} className="hover:underline">{x.name}</Link></td>
                  <td className="px-4 py-2.5">{channelLabel(x.channel)}</td>
                  <td className="px-4 py-2.5">{formatDay(x.dueOn)}</td>
                  <td className="px-4 py-2.5">{x.status === "cancelado" ? "Se fue" : <span className="text-red-700">Sin pagar</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">MRR (ingreso mensual recurrente)</h2>
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="MRR bruto" value={usd(f.mrr.gross)} sub={<>{cop(f.mrr.gross, rate)}{f.counts.expired > 0 && <> · sin los {f.counts.expired} vencidos ({usd(f.mrr.expired)}/mes)</>}</>} />
        <Kpi label="MRR neto (lo que te queda al mes)" value={usd(f.mrr.net)} tone={f.mrr.net >= 0 ? "good" : "bad"} sub={cop(f.mrr.net, rate)} />
        <Kpi label="Personas pagando" value={String(f.counts.paying)} sub={<>{f.counts.upToDate} al día · {f.counts.grace} en gracia · {f.counts.expired} vencidos{f.counts.free ? ` · ${f.counts.free} sin precio` : ""}</>} />
        <Kpi label="MRR en riesgo (en gracia)" value={usd(f.mrr.atRisk)} tone={f.mrr.atRisk > 0 ? "bad" : undefined} sub={<>Si pagan los vencidos, el MRR sube {usd(f.mrr.expired)}. Cóbrales desde el Control.</>} />
      </div>
      <div className="mb-8 grid gap-3 lg:grid-cols-[1fr_1.4fr]">
        <div className="card p-5 text-sm">
          <p className="mb-3 font-semibold">De bruto a neto, cada mes</p>
          <ul className="space-y-1.5">
            <li className="flex justify-between"><span>MRR bruto</span><span className="font-semibold">{both(f.mrr.gross)}</span></li>
            <li className="flex justify-between text-red-700"><span>− Comisiones (Skool, Whop…)</span><span>{both(f.mrr.fees)}</span></li>
            <li className="flex justify-between text-red-700"><span>− Gastos fijos</span><span>{both(f.mrr.costs)}</span></li>
            <li className="flex justify-between border-t border-zinc-100 pt-1.5 text-base font-bold"><span>= MRR neto</span><span>{both(f.mrr.net)}</span></li>
          </ul>
          <p className="mt-3 text-xs text-zinc-500">
            Ticket promedio: {usd(f.mrr.arpu)}/mes por alumno.
            {f.ltvNet !== null && <> Cada alumno te deja en promedio {usd(f.ltvNet)} neto en toda su vida (con {settings.churn_pct}% de bajas al mes).</>}
          </p>
        </div>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-100 text-left text-xs font-semibold text-zinc-500">
              <tr><th className="px-4 py-2.5">Medio de pago</th><th className="px-4 py-2.5">Personas</th><th className="px-4 py-2.5">Bruto/mes</th><th className="px-4 py-2.5">Comisión/mes</th><th className="px-4 py-2.5">Neto/mes</th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {f.channels.map((c) => (
                <tr key={c.channel}>
                  <td className="px-4 py-2.5 font-medium">{c.label}</td>
                  <td className="px-4 py-2.5">{c.people}</td>
                  <td className="px-4 py-2.5">{usd(c.grossUsd)}</td>
                  <td className="px-4 py-2.5 text-red-700">{usd(c.feeUsd)}</td>
                  <td className="px-4 py-2.5 font-semibold">{usd(c.netUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Ingresos por mes</h2>
      <div className="card mb-8 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-100 text-left text-xs font-semibold text-zinc-500">
            <tr><th className="px-4 py-2.5">Mes</th><th className="px-4 py-2.5">Pagos</th><th className="w-1/3 px-4 py-2.5">Bruto</th><th className="px-4 py-2.5">Confirmado</th><th className="px-4 py-2.5">Estimado</th><th className="px-4 py-2.5">Comisiones</th><th className="px-4 py-2.5">Neto</th></tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {f.history.map((h) => (
              <tr key={h.month}>
                <td className="px-4 py-2.5 font-medium capitalize">{monthLabel(h.month)}</td>
                <td className="px-4 py-2.5">{h.payments}</td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="h-2 rounded-full bg-brand" style={{ width: `${Math.max(4, (h.grossUsd / maxMonth) * 100)}%` }} />
                    <span className="shrink-0">{usd(h.grossUsd)}</span>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-emerald-700">{usd(h.confirmedUsd)}</td>
                <td className="px-4 py-2.5 text-zinc-500">{usd(h.estimatedUsd)}</td>
                <td className="px-4 py-2.5 text-red-700">{usd(h.feeUsd)}</td>
                <td className="px-4 py-2.5 font-semibold">{usd(h.netUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-4 py-2 text-xs text-zinc-500">Confirmado: pagos registrados, por la fecha en que entraron. Estimado: periodos que según las fechas de cada alumno ya se pagaron pero no tienen pago registrado. Incluye a los que ya se fueron.</p>
      </div>

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Proyección a 12 meses</h2>
      <p className="mb-3 text-sm text-zinc-600">
        Si cada mes entra un <b>{settings.growth_pct}%</b> de alumnos nuevos y se va un <b>{settings.churn_pct}%</b>, en 12 meses tendrías{" "}
        <b>{Math.round(last.people)} alumnos</b>, un MRR de <b>{usd(last.mrrUsd)}</b> ({cop(last.mrrUsd, rate)}) y habrías ganado <b>{usd(last.cumulativeNetUsd)} neto</b> en el año.
      </p>
      <div className="card mb-8 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-100 text-left text-xs font-semibold text-zinc-500">
            <tr><th className="px-4 py-2.5">Mes</th><th className="px-4 py-2.5">Alumnos</th><th className="px-4 py-2.5">MRR bruto</th><th className="px-4 py-2.5">Neto del mes</th><th className="px-4 py-2.5">Neto acumulado</th></tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {f.projection.map((p) => (
              <tr key={p.month}>
                <td className="px-4 py-2 capitalize">{monthLabel(p.month)}</td>
                <td className="px-4 py-2">{Math.round(p.people)}</td>
                <td className="px-4 py-2">{usd(p.mrrUsd)}</td>
                <td className="px-4 py-2">{usd(p.netUsd)}</td>
                <td className="px-4 py-2 font-semibold">{usd(p.cumulativeNetUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <details className="card mb-6 p-5">
        <summary className="cursor-pointer font-semibold"><Settings2 className="mr-1 inline size-4" />Ajustes: comisiones, gastos y proyección</summary>
        <form action={saveFinanceSettings} className="mt-4 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="growth_pct">Alumnos nuevos al mes (%)</label>
              <input id="growth_pct" name="growth_pct" inputMode="decimal" defaultValue={settings.growth_pct} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="churn_pct">Bajas al mes (%)</label>
              <input id="churn_pct" name="churn_pct" inputMode="decimal" defaultValue={settings.churn_pct} className="input" />
            </div>
          </div>
          <div>
            <p className="label">Comisión por cada pago</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {CHANNELS.filter((c) => c.id !== "gratis").map((c) => (
                <div key={c.id} className="flex items-center gap-2 text-sm">
                  <span className="w-28 shrink-0">{c.label}</span>
                  <input name={`fee_pct_${c.id}`} inputMode="decimal" defaultValue={settings.fees[c.id]?.pct ?? 0} className="input w-20" aria-label={`% ${c.label}`} />
                  <span>% +</span>
                  <input name={`fee_fixed_${c.id}`} inputMode="decimal" defaultValue={settings.fees[c.id]?.fixed_usd ?? 0} className="input w-20" aria-label={`US$ fijo ${c.label}`} />
                  <span>US$</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Gastos fijos al mes (US$)</p>
            <div className="space-y-2">
              {costRows.map((c, i) => (
                <div key={i} className="flex gap-2">
                  <input name="cost_name" defaultValue={c.name} placeholder="Ej.: Supabase, Claude, editor…" className="input flex-1" />
                  <input name="cost_usd" inputMode="decimal" defaultValue={c.usd || ""} placeholder="US$" className="input w-28" />
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-zinc-500">Para borrar un gasto, deja su nombre vacío. Guarda y vuelve a abrir para agregar más filas.</p>
          </div>
          <SubmitButton pendingText="Guardando...">Guardar ajustes</SubmitButton>
        </form>
      </details>
      <p className="text-xs text-zinc-500">
        Dólar {liveRate ? "de hoy" : "aproximado"}: ${Math.round(rate).toLocaleString("es-CO")} COP. Las comisiones son aproximadas: ajústalas arriba con lo que de verdad te cobra cada plataforma.
      </p>
    </div>
  );
}
