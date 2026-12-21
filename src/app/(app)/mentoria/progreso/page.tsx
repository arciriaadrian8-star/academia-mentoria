import Link from "next/link";
import { CheckCircle2, Circle, Flag, MessageSquareQuote, Target, TrendingUp } from "lucide-react";
import { requireActive } from "@/lib/auth";
import {
  currentStage,
  CURRENCIES,
  MILESTONES,
  money,
  progressPercent,
  weekStart,
  type Checkin,
  type MentoringProgress,
} from "@/lib/mentoria";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import { saveGoal, saveMentorNote, toggleMilestone } from "../actions";
import { StudentPicker, type Student } from "../parts";
import { getStudents } from "../students";
import { CheckinForm } from "./CheckinForm";

export const metadata = { title: "Progreso · Mentoría 1 a 1" };

const shortWeek = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es", { day: "numeric", month: "short" });

export default async function ProgresoPage({ searchParams }: { searchParams: Promise<{ alumno?: string; reporte?: string }> }) {
  const { alumno, reporte } = await searchParams;
  const { supabase, user, isStaff } = await requireActive();

  if (isStaff && !alumno) return <Overview />;
  const studentId = isStaff ? alumno! : user.id;
  const students = isStaff ? await getStudents() : [];

  const [{ data: p }, { data: c }] = await Promise.all([
    supabase.from("mentoring_progress").select("student_id, milestones, goal, currency, mentor_note").eq("student_id", studentId).maybeSingle(),
    supabase.from("mentoring_checkins").select("*").eq("student_id", studentId).order("week_start", { ascending: false }).limit(52),
  ]);
  const progress = (p as MentoringProgress | null) ?? { student_id: studentId, milestones: {}, goal: null, currency: "COP", mentor_note: null };
  const checkins = (c ?? []) as Checkin[];
  const cur = progress.currency;
  const percent = progressPercent(progress);
  const stage = currentStage(progress);
  const thisWeek = weekStart();
  const currentCheckin = checkins.find((x) => x.week_start === thisWeek);

  const last4 = checkins.slice(0, 4);
  const sum = (xs: Checkin[], k: "revenue" | "orders" | "ad_spend") => xs.reduce((a, x) => a + Number(x[k] ?? 0), 0);
  const rev4 = sum(last4, "revenue");
  const spend4 = sum(last4, "ad_spend");
  const roas = spend4 > 0 ? rev4 / spend4 : null;
  const totalProfit = checkins.reduce((a, x) => a + Number(x.profit ?? 0), 0);
  const best = checkins.reduce<Checkin | null>((b, x) => (!b || Number(x.revenue) > Number(b.revenue) ? x : b), null);
  const chart = [...checkins.slice(0, 12)].reverse();
  const max = Math.max(1, ...chart.map((x) => Math.max(Number(x.revenue), Number(x.ad_spend))));
  const sid = isStaff ? studentId : undefined;

  const body = (
    <div className="space-y-6">
      {reporte && <FormMessage success="¡Reporte guardado! Tu mentor lo verá antes de la próxima llamada." />}

      {/* Encabezado */}
      <section className="grid gap-5 rounded-3xl bg-gradient-to-br from-zinc-900 to-indigo-950 p-6 text-white sm:p-8 lg:grid-cols-[auto_1fr]">
        <Ring percent={percent} />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-300">Tu progreso en la mentoría</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{stage ? stage.title : "Ruta completada 🚀"}</h1>
          <p className="mt-1 text-sm text-zinc-300">{stage ? `Etapa ${MILESTONES.indexOf(stage) + 1} de ${MILESTONES.length} · ${stage.hint}` : "Ahora a escalar y sistematizar."}</p>
          <form action={saveGoal} className="mt-4 flex flex-wrap items-end gap-2">
            {sid && <input type="hidden" name="student_id" value={sid} />}
            <div className="min-w-56 flex-1">
              <label className="mb-1 block text-xs text-zinc-400">🎯 Tu meta</label>
              <input name="goal" defaultValue={progress.goal ?? ""} placeholder="Ej: 30 millones al mes en 90 días" className="input border-white/10 bg-white/10 text-white placeholder:text-zinc-500" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Moneda</label>
              <select name="currency" defaultValue={cur} className="input border-white/10 bg-white/10 text-white">
                {CURRENCIES.map((x) => <option key={x} className="text-zinc-900">{x}</option>)}
              </select>
            </div>
            {isStaff && (
              <div className="w-full">
                <label className="mb-1 block text-xs text-zinc-400">📌 Nota del mentor (la ve el alumno en su inicio)</label>
                <textarea name="mentor_note" rows={2} defaultValue={progress.mentor_note ?? ""} className="input border-white/10 bg-white/10 text-white" />
              </div>
            )}
            <SubmitButton className="bg-white text-zinc-900 hover:bg-zinc-100">Guardar</SubmitButton>
          </form>
        </div>
      </section>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Facturación · 4 semanas" value={money(rev4, cur)} />
        <Kpi label="Pedidos · 4 semanas" value={sum(last4, "orders").toLocaleString("es")} />
        <Kpi label="ROAS · 4 semanas" value={roas ? `${roas.toFixed(2)}x` : "—"} tone={roas == null ? undefined : roas >= 2 ? "good" : roas >= 1.3 ? "mid" : "bad"} />
        <Kpi label="Ganancia acumulada" value={money(totalProfit, cur)} tone={totalProfit > 0 ? "good" : undefined} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          {/* Gráfico */}
          <section className="card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-bold text-zinc-900"><TrendingUp className="size-5 text-indigo-600" /> Facturación vs. gasto en ads</h2>
              <div className="flex gap-3 text-xs text-zinc-500">
                <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-indigo-500" /> Facturación</span>
                <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-rose-300" /> Ads</span>
              </div>
            </div>
            {chart.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">Envía tu primer reporte semanal y aquí verás tu crecimiento.</p>
            ) : (
              <div className="flex h-48 items-end gap-2">
                {chart.map((x) => (
                  <div key={x.id} className="group flex flex-1 flex-col items-center gap-1" title={`${shortWeek(x.week_start)}: ${money(Number(x.revenue), cur)} · ads ${money(Number(x.ad_spend), cur)} · ${x.orders} pedidos`}>
                    <div className="flex h-40 w-full items-end justify-center gap-0.5">
                      <div className="w-1/2 max-w-6 rounded-t bg-indigo-500 transition group-hover:bg-indigo-600" style={{ height: `${(Number(x.revenue) / max) * 100}%` }} />
                      <div className="w-1/2 max-w-6 rounded-t bg-rose-300" style={{ height: `${(Number(x.ad_spend) / max) * 100}%` }} />
                    </div>
                    <span className="text-[10px] text-zinc-500">{shortWeek(x.week_start)}</span>
                  </div>
                ))}
              </div>
            )}
            {best && <p className="mt-3 text-xs text-zinc-500">🏆 Mejor semana: {shortWeek(best.week_start)} con {money(Number(best.revenue), cur)}</p>}
          </section>

          {/* Reporte semanal */}
          <section className="card p-5">
            <h2 className="mb-1 font-bold text-zinc-900">📊 Reporte semanal</h2>
            <p className="mb-4 text-sm text-zinc-500">Llénalo cada domingo o lunes. Tu mentor lo revisa antes de cada llamada.</p>
            <CheckinForm key={currentCheckin?.id ?? "nuevo"} studentId={sid} week={thisWeek} current={currentCheckin} currency={cur} />
          </section>

          {/* Historial */}
          {checkins.length > 0 && (
            <section className="card overflow-hidden">
              <h2 className="border-b border-zinc-100 p-5 font-bold text-zinc-900">Historial</h2>
              <ul className="divide-y divide-zinc-100">
                {checkins.map((x) => {
                  const r = Number(x.ad_spend) > 0 ? Number(x.revenue) / Number(x.ad_spend) : null;
                  return (
                    <li key={x.id} className="space-y-2 p-5">
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                        <span className="font-semibold text-zinc-900">Semana del {shortWeek(x.week_start)}</span>
                        <span className="text-zinc-600">{x.orders} pedidos</span>
                        <span className="text-zinc-600">{money(Number(x.revenue), cur)}</span>
                        <span className="text-zinc-600">ads {money(Number(x.ad_spend), cur)}</span>
                        {r != null && <span className={cn("chip px-2 py-0.5 text-xs", r >= 2 ? "bg-emerald-50 text-emerald-700" : r >= 1.3 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700")}>ROAS {r.toFixed(2)}x</span>}
                        {x.profit != null && <span className="text-zinc-600">ganancia {money(Number(x.profit), cur)}</span>}
                      </div>
                      {x.wins && <p className="text-sm text-zinc-700">🏆 {x.wins}</p>}
                      {x.blockers && <p className="text-sm text-zinc-700">🧱 {x.blockers}</p>}
                      {x.mentor_note && !isStaff && (
                        <p className="flex gap-2 rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900"><MessageSquareQuote className="size-4 shrink-0" /> {x.mentor_note}</p>
                      )}
                      {isStaff && (
                        <form action={saveMentorNote} className="flex gap-2">
                          <input type="hidden" name="id" value={x.id} />
                          <input type="hidden" name="student_id" value={studentId} />
                          <input name="mentor_note" defaultValue={x.mentor_note ?? ""} placeholder="Feedback del mentor para esta semana" className="input flex-1 text-sm" />
                          <SubmitButton className="btn-secondary text-sm">Guardar</SubmitButton>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        {/* Ruta */}
        <aside className="card h-fit p-5 lg:sticky lg:top-28">
          <h2 className="mb-1 flex items-center gap-2 font-bold text-zinc-900"><Flag className="size-5 text-indigo-600" /> Tu ruta</h2>
          <p className="mb-4 text-xs text-zinc-500">Marca cada etapa cuando la completes.</p>
          <ol className="relative space-y-1">
            {MILESTONES.map((m, i) => {
              const doneAt = progress.milestones?.[m.key];
              const isCurrent = stage?.key === m.key;
              return (
                <li key={m.key} className="relative">
                  {i < MILESTONES.length - 1 && <span className={cn("absolute left-[15px] top-8 h-[calc(100%-1rem)] w-0.5", doneAt ? "bg-emerald-300" : "bg-zinc-200")} />}
                  <form action={toggleMilestone}>
                    {sid && <input type="hidden" name="student_id" value={sid} />}
                    <input type="hidden" name="key" value={m.key} />
                    <button type="submit" className={cn("relative flex w-full items-start gap-3 rounded-xl p-1.5 text-left hover:bg-zinc-50", isCurrent && "bg-indigo-50/60")}>
                      {doneAt ? (
                        <CheckCircle2 className="size-8 shrink-0 fill-emerald-500 text-white" />
                      ) : isCurrent ? (
                        <Target className="size-8 shrink-0 rounded-full bg-indigo-600 p-1.5 text-white" />
                      ) : (
                        <Circle className="size-8 shrink-0 text-zinc-300" />
                      )}
                      <span className="min-w-0 pt-1">
                        <span className={cn("block text-sm font-semibold", doneAt ? "text-zinc-500" : "text-zinc-900")}>{m.title}</span>
                        <span className="block text-xs text-zinc-500">
                          {doneAt ? `Completado el ${new Date(doneAt).toLocaleDateString("es", { day: "numeric", month: "short" })}` : m.hint}
                        </span>
                      </span>
                    </button>
                  </form>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );

  if (!isStaff) return body;
  return (
    <div className="grid gap-6 xl:grid-cols-[16rem_1fr]">
      <StudentPicker students={students} selectedId={studentId} base="/mentoria/progreso" />
      <div className="min-w-0">{body}</div>
    </div>
  );
}

function Ring({ percent }: { percent: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-32 place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="url(#g)" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - percent / 100)} />
        <defs>
          <linearGradient id="g" x1="0" x2="1">
            <stop offset="0" stopColor="#818cf8" />
            <stop offset="1" stopColor="#34d399" />
          </linearGradient>
        </defs>
      </svg>
      <span className="text-3xl font-bold">{percent}%</span>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "good" | "mid" | "bad" }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={cn("mt-1 truncate text-xl font-bold", tone === "good" ? "text-emerald-600" : tone === "mid" ? "text-amber-600" : tone === "bad" ? "text-red-600" : "text-zinc-900")}>
        {value}
      </p>
    </div>
  );
}

/** Staff: tablero de todos los alumnos 1 a 1. */
async function Overview() {
  const admin = createAdminClient();
  const [students, { data: p }, { data: c }] = await Promise.all([
    getStudents(),
    admin.from("mentoring_progress").select("student_id, milestones, goal, currency, mentor_note"),
    admin.from("mentoring_checkins").select("*").gte("week_start", new Date(Date.now() - 35 * 864e5).toISOString().slice(0, 10)).order("week_start", { ascending: false }),
  ]);
  const progress = new Map(((p ?? []) as MentoringProgress[]).map((x) => [x.student_id, x]));
  const checkins = (c ?? []) as Checkin[];
  const thisWeek = weekStart();

  return (
    <div>
      <h1 className="text-2xl font-bold text-zinc-900">Progreso de tus alumnos</h1>
      <p className="mb-5 text-sm text-zinc-500">Ruta, resultados de las últimas 4 semanas y si ya enviaron el reporte de esta semana.</p>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="p-3">Alumno</th>
              <th className="p-3">Ruta</th>
              <th className="p-3">Etapa actual</th>
              <th className="p-3 text-right">Facturación 4 sem.</th>
              <th className="p-3 text-right">ROAS</th>
              <th className="p-3">Reporte semana</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {students.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-zinc-500">No hay alumnos 1 a 1 todavía.</td></tr>
            )}
            {students.map((s: Student) => {
              const pr = progress.get(s.id);
              const mine = checkins.filter((x) => x.student_id === s.id).slice(0, 4);
              const rev = mine.reduce((a, x) => a + Number(x.revenue), 0);
              const spend = mine.reduce((a, x) => a + Number(x.ad_spend), 0);
              const pct = progressPercent(pr);
              const sent = mine.some((x) => x.week_start === thisWeek);
              return (
                <tr key={s.id} className="hover:bg-zinc-50">
                  <td className="p-3">
                    <Link href={`/mentoria/progreso?alumno=${s.id}`} className="flex items-center gap-2 font-medium text-zinc-900 hover:text-indigo-600">
                      <Avatar url={s.avatar_url} name={s.full_name ?? s.email ?? "?"} size={28} /> {s.full_name || s.email}
                    </Link>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-zinc-100"><div className="h-full bg-indigo-500" style={{ width: `${pct}%` }} /></div>
                      <span className="text-xs text-zinc-600">{pct}%</span>
                    </div>
                  </td>
                  <td className="p-3 text-zinc-700">{currentStage(pr)?.title ?? "Completada"}</td>
                  <td className="p-3 text-right tabular-nums">{money(rev, pr?.currency)}</td>
                  <td className="p-3 text-right tabular-nums">{spend > 0 ? `${(rev / spend).toFixed(2)}x` : "—"}</td>
                  <td className="p-3">
                    {sent ? <span className="chip bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">Enviado</span> : <span className="chip bg-amber-50 px-2 py-0.5 text-xs text-amber-700">Pendiente</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
