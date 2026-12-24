import Link from "next/link";
import { ArrowRight, Repeat, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getCopPerUsd } from "@/lib/fx";
import { addMonths, formatDay, todayBogota, type AcademyMember, type AcademyMemberPayment } from "@/lib/academyMembers";
import { computeFinance, cop, DEFAULT_FINANCE, fixedCostsTotal, monthLabel, usd, type FinanceSettings } from "@/lib/academyFinance";
import { AREAS, areaLabel, computeLedger, EXPENSE_CATEGORIES, INCOME_CATEGORIES, isMonthKey, type FinanceEntry } from "@/lib/adminFinance";
import { cn } from "@/lib/utils";
import { ConfirmButton } from "@/components/ConfirmButton";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { addEntry, deleteEntry, stopRecurring } from "./actions";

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

export default async function AdminFinancePage({ searchParams }: { searchParams: Promise<{ m?: string; ok?: string; error?: string }> }) {
  const params = await searchParams;
  const { supabase } = await requireAdmin();
  const today = todayBogota();
  const month = params.m === "todo" ? null : isMonthKey(params.m) ? params.m : today.slice(0, 7);
  const mParam = month ?? "todo";

  const [{ data: members }, { data: payments }, { data: settingsRow }, { data: entryRows, error: entriesError }, liveRate] = await Promise.all([
    supabase.from("academy_members").select("*"),
    supabase.from("academy_member_payments").select("*"),
    supabase.from("academy_finance_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("admin_finance_entries").select("*").order("entry_date", { ascending: false }),
    getCopPerUsd(),
  ]);
  const rate = liveRate ?? FALLBACK_COP_PER_USD;
  const settings: FinanceSettings = { ...DEFAULT_FINANCE, ...((settingsRow as Partial<FinanceSettings> | null) ?? {}) };
  const academy = computeFinance((members ?? []) as AcademyMember[], (payments ?? []) as AcademyMemberPayment[], settings, rate, today);
  const ledger = computeLedger(
    (entryRows ?? []) as FinanceEntry[],
    academy.history.map((h) => ({ month: h.month, grossUsd: h.grossUsd, feeUsd: h.feeUsd, confirmedUsd: h.confirmedUsd, estimatedUsd: h.estimatedUsd })),
    fixedCostsTotal(settings),
    rate,
    month,
    today,
  );
  const both = (n: number) => <>{usd(n)} <span className="text-zinc-400">·</span> {cop(n, rate)}</>;
  const maxCat = Math.max(1, ...ledger.expenseCategories.map((c) => c.usd));
  const periodLabel = month ? monthLabel(month) : "todo el historial";
  const monthOptions = Array.from({ length: 12 }, (_, i) => addMonths(`${today.slice(0, 7)}-01`, -i).slice(0, 7));
  const r = academy.renewal;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Mis finanzas"
        description="Tu contabilidad: cuánto entra por la academia y por la mentoría 1 a 1, cuánto se va en comisiones y gastos del negocio, y cuánto te queda después de tus gastos personales."
      />
      {entriesError && <div className="mb-4"><FormMessage error="Falta aplicar la actualización de la base de datos (upgrade-31-contabilidad-admin.sql). Mientras tanto solo se ve la academia." /></div>}
      {params.ok && <div className="mb-4"><FormMessage success={params.ok === "borrado" ? "Movimiento borrado." : "Guardado."} /></div>}
      {params.error && <div className="mb-4"><FormMessage error={params.error} /></div>}

      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-zinc-500">Ver:</span>
        {monthOptions.slice(0, 4).map((m) => (
          <Link key={m} href={`/finanzas?m=${m}`} className={cn("rounded-full border px-3 py-1 capitalize", month === m ? "border-brand bg-brand text-white" : "border-zinc-200 hover:bg-zinc-50")}>
            {monthLabel(m)}
          </Link>
        ))}
        <Link href="/finanzas?m=todo" className={cn("rounded-full border px-3 py-1", !month ? "border-brand bg-brand text-white" : "border-zinc-200 hover:bg-zinc-50")}>Todo</Link>
      </div>

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Resumen · <span className="normal-case">{periodLabel}</span></h2>
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Ingresos del negocio (bruto)" value={usd(ledger.business.income)} sub={cop(ledger.business.income, rate)} />
        <Kpi label="Comisiones" value={usd(ledger.business.fees)} tone={ledger.business.fees ? "bad" : undefined} sub="Skool, Whop, pasarelas…" />
        <Kpi label="Gastos del negocio" value={usd(ledger.business.expenses)} tone={ledger.business.expenses ? "bad" : undefined} sub="Claude, anuncios, herramientas, plataforma" />
        <Kpi label="Utilidad del negocio" value={usd(ledger.business.net)} tone={ledger.business.net >= 0 ? "good" : "bad"} sub={cop(ledger.business.net, rate)} />
      </div>
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Gastos personales" value={usd(ledger.personal.expenses)} tone={ledger.personal.expenses ? "bad" : undefined} sub={cop(ledger.personal.expenses, rate)} />
        <Kpi label="Otros ingresos personales" value={usd(ledger.personal.income)} sub="Lo que no viene del negocio" />
        <Kpi label="Te queda (después de todo)" value={usd(ledger.leftover)} tone={ledger.leftover >= 0 ? "good" : "bad"} sub={cop(ledger.leftover, rate)} />
        <Kpi
          label="Academia: MRR neto y renovación"
          value={usd(academy.mrr.net)}
          sub={<>al mes · renovación {r.pct === null ? "—" : `${Math.round(r.pct)}%`} ({r.renewed} de {r.due}) · <Link href="/miembros/control/finanzas" className="underline">ver detalle</Link></>}
        />
      </div>

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Por área</h2>
      <div className="mb-8 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {AREAS.map((a) => {
          const t = ledger.areas[a.id];
          return (
            <div key={a.id} className="card p-4 text-sm">
              <p className="font-semibold">{a.label}</p>
              <p className="mb-3 text-xs text-zinc-500">{a.hint}</p>
              <ul className="space-y-1">
                <li className="flex justify-between"><span>Ingresos</span><span className="font-medium">{usd(t.income)}</span></li>
                <li className="flex justify-between text-red-700"><span>− Comisiones</span><span>{usd(t.fees)}</span></li>
                <li className="flex justify-between text-red-700"><span>− Gastos</span><span>{usd(t.expenses)}</span></li>
                <li className={cn("flex justify-between border-t border-zinc-100 pt-1 font-bold", t.net >= 0 ? "text-emerald-700" : "text-red-700")}><span>= {a.id === "personal" ? "Balance" : "Utilidad"}</span><span>{usd(t.net)}</span></li>
              </ul>
              {a.id === "academia" && (
                <p className="mt-2 text-xs text-zinc-500">
                  Sale solo del Control de membresías: {usd(ledger.academy.confirmed)} confirmado y {usd(ledger.academy.estimated)} estimado. Incluye el plan de Skool.
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mb-8 grid gap-3 lg:grid-cols-2">
        <div className="card p-5">
          <p className="mb-3 font-semibold">¿En qué se va la plata? <span className="font-normal text-zinc-500">({periodLabel})</span></p>
          {ledger.expenseCategories.length === 0 ? (
            <p className="text-sm text-zinc-500">Todavía no hay gastos anotados. Agrégalos abajo.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {ledger.expenseCategories.map((c) => (
                <li key={c.name}>
                  <div className="flex justify-between"><span>{c.name} <span className="text-xs text-zinc-400">{areaLabel(c.area)}</span></span><span className="font-medium">{usd(c.usd)}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-zinc-100"><div className={cn("h-1.5 rounded-full", c.area === "personal" ? "bg-amber-500" : "bg-red-500")} style={{ width: `${(c.usd / maxCat) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-100 text-left text-xs font-semibold text-zinc-500">
              <tr><th className="px-4 py-2.5">Mes</th><th className="px-4 py-2.5">Ingresos</th><th className="px-4 py-2.5">Comisiones</th><th className="px-4 py-2.5">Gastos negocio</th><th className="px-4 py-2.5">Personales</th><th className="px-4 py-2.5">Te queda</th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {ledger.months.map((m) => (
                <tr key={m.month}>
                  <td className="px-4 py-2 capitalize">{monthLabel(m.month)}</td>
                  <td className="px-4 py-2">{usd(m.income)}</td>
                  <td className="px-4 py-2 text-red-700">{usd(m.fees)}</td>
                  <td className="px-4 py-2 text-red-700">{usd(m.business)}</td>
                  <td className="px-4 py-2 text-amber-700">{usd(m.personal)}</td>
                  <td className={cn("px-4 py-2 font-semibold", m.leftover >= 0 ? "text-emerald-700" : "text-red-700")}>{usd(m.leftover)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Anotar un movimiento</h2>
      <form action={addEntry} className="card mb-8 grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="m" value={mParam} />
        <div>
          <label className="label" htmlFor="kind">Tipo</label>
          <select id="kind" name="kind" className="input" defaultValue="gasto">
            <option value="gasto">Gasto</option>
            <option value="ingreso">Ingreso</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="area">Área</label>
          <select id="area" name="area" className="input" defaultValue="general">
            {AREAS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="category">Categoría</label>
          <input id="category" name="category" list="categories" className="input" placeholder="Ej.: Claude / IA, Comida, Mentoría" />
          <datalist id="categories">
            {[...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="entry_date">Fecha</label>
          <input id="entry_date" name="entry_date" type="date" defaultValue={today} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="amount">Valor</label>
          <input id="amount" name="amount" inputMode="decimal" required className="input" placeholder="20 o 80.000" />
        </div>
        <div>
          <label className="label" htmlFor="currency">Moneda</label>
          <select id="currency" name="currency" className="input" defaultValue="USD">
            <option value="USD">USD</option>
            <option value="COP">COP</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="fee">Comisión (solo ingresos)</label>
          <input id="fee" name="fee" inputMode="decimal" className="input" placeholder="Lo que se quedó la plataforma" />
        </div>
        <div>
          <label className="label" htmlFor="channel">Medio</label>
          <input id="channel" name="channel" className="input" placeholder="Nequi, tarjeta, Whop…" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">Detalle</label>
          <input id="description" name="description" className="input" placeholder="Ej.: Mentoría de Juan, plan Claude Pro, almuerzo" />
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" name="recurring" className="size-4" /> Se repite cada mes
        </label>
        <div className="self-end"><SubmitButton pendingText="Guardando...">Guardar</SubmitButton></div>
      </form>

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Movimientos anotados · <span className="normal-case">{periodLabel}</span></h2>
      <div className="card mb-6 overflow-x-auto">
        {ledger.rows.length === 0 ? (
          <p className="p-5 text-sm text-zinc-500">No hay movimientos anotados en este periodo. Los cobros de la academia ya se suman solos.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-100 text-left text-xs font-semibold text-zinc-500">
              <tr><th className="px-4 py-2.5">Fecha</th><th className="px-4 py-2.5">Área</th><th className="px-4 py-2.5">Categoría</th><th className="px-4 py-2.5">Detalle</th><th className="px-4 py-2.5 text-right">Valor</th><th className="px-4 py-2.5" /></tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {ledger.rows.map(({ entry: e, usd: v, feeUsd, months }) => (
                <tr key={e.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {formatDay(e.entry_date)}
                    {e.recurring && <span className="ml-1 inline-flex items-center gap-0.5 text-xs text-zinc-500"><Repeat className="size-3" />{e.ends_on ? `hasta ${formatDay(e.ends_on)}` : "mensual"}</span>}
                  </td>
                  <td className="px-4 py-2.5">{areaLabel(e.area)}</td>
                  <td className="px-4 py-2.5">{e.category}</td>
                  <td className="px-4 py-2.5 text-zinc-600">{e.description}{e.channel ? ` · ${e.channel}` : ""}</td>
                  <td className={cn("px-4 py-2.5 text-right font-medium whitespace-nowrap", e.kind === "ingreso" ? "text-emerald-700" : "text-red-700")}>
                    {e.kind === "ingreso" ? "+" : "−"}{e.currency === "COP" ? `$${Number(e.amount).toLocaleString("es-CO")} COP` : usd(Number(e.amount))}
                    {e.currency === "COP" && <span className="block text-xs font-normal text-zinc-500">≈ {usd(v)}</span>}
                    {feeUsd > 0 && <span className="block text-xs font-normal text-zinc-500">comisión {usd(feeUsd)}</span>}
                    {months > 1 && <span className="block text-xs font-normal text-zinc-500">× {months} meses</span>}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1">
                      {e.recurring && !e.ends_on && (
                        <form action={stopRecurring}>
                          <input type="hidden" name="id" value={e.id} />
                          <input type="hidden" name="m" value={mParam} />
                          <ConfirmButton message="¿Dejar de repetir este movimiento desde hoy?" className="rounded-lg border border-zinc-200 px-2 py-1 text-xs hover:bg-zinc-50">Terminar</ConfirmButton>
                        </form>
                      )}
                      <form action={deleteEntry}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="m" value={mParam} />
                        <ConfirmButton message="¿Borrar este movimiento?" className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-700" aria-label="Borrar"><Trash2 className="size-4" /></ConfirmButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-xs text-zinc-500">
        Todo se suma en dólares; lo que anotes en pesos se convierte con el dólar {liveRate ? "de hoy" : "aproximado"} (${Math.round(rate).toLocaleString("es-CO")} COP).
        Las comisiones de la academia salen de los ajustes de <Link href="/miembros/control/finanzas" className="underline">Finanzas de la academia <ArrowRight className="inline size-3" /></Link>.
      </p>
    </div>
  );
}
