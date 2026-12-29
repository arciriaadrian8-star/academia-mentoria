import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCopPerUsd } from "@/lib/fx";
import { monthlyValue, todayBogota, type AcademyMember } from "@/lib/academyMembers";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";

/** Consumo de la IA (Gemini / AI Studio) por alumno y herramienta: cuánto le cuesta cada uno a la academia. */

const FALLBACK_COP_PER_USD = 3700;

const TOOLS: Record<string, string> = {
  landing: "Landing IA",
  guion_video: "Guion de video",
  creativos: "Creativos",
  video_producto: "Creador de videos",
  estrategia: "Estrategia de producto",
  respuestas: "Respuestas a clientes",
  resumen_mentoria: "Resumen de mentoría",
  rehacer_foto: "Rehacer foto",
};
const toolLabel = (t: string) => TOOLS[t] ?? t;

const PERIODS = [
  { id: "mes", label: "Este mes" },
  { id: "30d", label: "Últimos 30 días" },
  { id: "todo", label: "Todo" },
] as const;

type LogRow = { user_id: string | null; tool: string; model: string | null; ref_id: string | null; usd: number; prompt_tokens: number; output_tokens: number; thoughts_tokens: number; created_at: string };
type Profile = { id: string; full_name: string | null; email: string | null; role: string };

const usd = (n: number) => `US$${n.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: n < 1 ? 3 : 2 })}`;
const cop = (n: number, rate: number) => `$${Math.round(n * rate).toLocaleString("es-CO")} COP`;

function Kpi({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-zinc-500">{sub}</p>}
    </div>
  );
}

export default async function AiUsagePage({ searchParams }: { searchParams: Promise<{ periodo?: string; alumno?: string }> }) {
  const { periodo, alumno } = await searchParams;
  const period = PERIODS.some((p) => p.id === periodo) ? periodo! : "mes";
  await requireAdmin();
  const admin = createAdminClient();

  const today = todayBogota();
  const since =
    period === "mes" ? `${today.slice(0, 8)}01T05:00:00Z`
    : period === "30d" ? new Date(Date.now() - 30 * 86_400_000).toISOString()
    : "2000-01-01T00:00:00Z";

  const [{ data: logData, error: logError }, { data: landingData }, { data: pointsData }, { data: profileData }, { data: memberData }, liveRate] = await Promise.all([
    admin.from("ai_usage_log").select("user_id, tool, model, ref_id, usd, prompt_tokens, output_tokens, thoughts_tokens, created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(20000),
    admin.from("ai_landings").select("id, user_id, product, result, created_at").gte("created_at", since),
    admin.from("ai_points_usage").select("user_id, action, points, created_at").gte("created_at", since),
    admin.from("profiles").select("id, full_name, email, role"),
    admin.from("academy_members").select("*"),
    getCopPerUsd(),
  ]);
  const rate = liveRate ?? FALLBACK_COP_PER_USD;
  const logs = (logData ?? []) as LogRow[];
  const profiles = new Map(((profileData ?? []) as Profile[]).map((p) => [p.id, p]));
  const members = (memberData ?? []) as AcademyMember[];

  // Landings de antes del registro: se usa el gasto que cada landing guardó (result.costo).
  const logged = new Set(logs.map((l) => l.ref_id).filter(Boolean));
  const history = ((landingData ?? []) as { id: string; user_id: string; product: string; result: { costo?: { total_usd?: number; rehacer_usd?: number } } | null; created_at: string }[])
    .filter((l) => !logged.has(l.id) && l.result?.costo)
    .map((l) => ({ user_id: l.user_id, tool: "landing", usd: Number(l.result?.costo?.total_usd ?? 0) + Number(l.result?.costo?.rehacer_usd ?? 0), ref_id: l.id, created_at: l.created_at }));

  type Spend = { usd: number; calls: number; jobs: Set<string>; tools: Map<string, number>; points: number; last: string };
  const byUser = new Map<string, Spend>();
  const byTool = new Map<string, { usd: number; jobs: Set<string>; calls: number }>();
  const byModel = new Map<string, { usd: number; calls: number }>();
  const get = (id: string) => {
    let s = byUser.get(id);
    if (!s) byUser.set(id, (s = { usd: 0, calls: 0, jobs: new Set(), tools: new Map(), points: 0, last: "" }));
    return s;
  };
  const add = (row: { user_id: string | null; tool: string; usd: number; ref_id: string | null; created_at: string }, calls: number) => {
    const s = get(row.user_id ?? "sin_usuario");
    const jobKey = row.ref_id ?? `${row.tool}-${row.created_at.slice(0, 16)}`;
    s.usd += Number(row.usd);
    s.calls += calls;
    s.jobs.add(jobKey);
    s.tools.set(row.tool, (s.tools.get(row.tool) ?? 0) + Number(row.usd));
    if (row.created_at > s.last) s.last = row.created_at;
    const t = byTool.get(row.tool) ?? { usd: 0, jobs: new Set<string>(), calls: 0 };
    t.usd += Number(row.usd);
    t.calls += calls;
    t.jobs.add(jobKey);
    byTool.set(row.tool, t);
  };
  for (const l of logs) {
    add(l, 1);
    const m = byModel.get(l.model ?? "—") ?? { usd: 0, calls: 0 };
    m.usd += Number(l.usd);
    m.calls += 1;
    byModel.set(l.model ?? "—", m);
  }
  for (const h of history) add(h, 1);
  for (const p of (pointsData ?? []) as { user_id: string; points: number }[]) get(p.user_id).points += Number(p.points);

  const total = [...byUser.values()].reduce((sum, s) => sum + s.usd, 0);
  const historyUsd = history.reduce((sum, h) => sum + h.usd, 0);
  const memberOf = (id: string) => {
    const p = profiles.get(id);
    return members.find((m) => m.profile_id === id || (p?.email && m.email?.toLowerCase() === p.email.toLowerCase()));
  };

  const rows = [...byUser.entries()]
    .map(([id, s]) => {
      const p = profiles.get(id);
      const m = memberOf(id);
      const paysUsd = m && m.status === "activo" ? monthlyValue(m, rate).usd : null;
      return { id, name: p?.full_name || p?.email || (id === "sin_usuario" ? "Sin alumno (tareas internas)" : "Cuenta borrada"), email: p?.email ?? null, role: p?.role ?? "—", ...s, paysUsd };
    })
    .sort((a, b) => b.usd - a.usd);
  const active = rows.filter((r) => r.id !== "sin_usuario").length;
  const tools = [...byTool.entries()].sort((a, b) => b[1].usd - a[1].usd);
  const maxTool = Math.max(0.0001, ...tools.map(([, t]) => t.usd));
  const detail = alumno ? logs.filter((l) => l.user_id === alumno).slice(0, 200) : [];
  const detailName = alumno ? rows.find((r) => r.id === alumno)?.name : null;
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const all = { periodo: period, alumno, ...patch };
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v);
    return `?${p.toString()}`;
  };

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/miembros/control" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Control de membresías
      </Link>
      <PageHeader
        title="Consumo de IA"
        description="Lo que gasta Google AI Studio (Gemini) por cada alumno y herramienta: landings, guiones, creativos, estrategias y respuestas. Costo real con los tokens que devuelve Gemini."
      />
      {logError && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Falta aplicar la actualización de la base de datos (upgrade-28-consumo-ia.sql).</p>}

      <div className="mb-4 flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <Link key={p.id} href={qs({ periodo: p.id })} className={cn("rounded-full border px-3 py-1 text-sm", p.id === period ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 text-zinc-600 hover:bg-zinc-50")}>
            {p.label}
          </Link>
        ))}
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Gasto total en IA" value={usd(total)} sub={cop(total, rate)} />
        <Kpi label="Alumnos que usaron la IA" value={String(active)} sub={active ? <>Promedio {usd(total / active)} por alumno</> : "—"} />
        <Kpi label="Trabajos generados" value={String(tools.reduce((n, [, t]) => n + t.jobs.size, 0))} sub={<>{logs.length} llamadas a Gemini registradas</>} />
        <Kpi label="Lo que más gasta" value={tools[0] ? toolLabel(tools[0][0]) : "—"} sub={tools[0] ? <>{usd(tools[0][1].usd)} · {Math.round((tools[0][1].usd / Math.max(total, 0.0001)) * 100)}% del total</> : "Aún sin datos"} />
      </div>
      {historyUsd > 0 && (
        <p className="mb-6 text-xs text-zinc-500">
          Incluye {usd(historyUsd)} de landings hechas antes del 26/12/2026, tomado del gasto que guardó cada landing. Desde esa fecha cada llamada a Gemini se registra sola, en todas las herramientas.
        </p>
      )}

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Por herramienta</h2>
      <div className="card mb-6 divide-y divide-zinc-100">
        {tools.length === 0 && <p className="p-4 text-sm text-zinc-500">Todavía no hay consumo en este periodo.</p>}
        {tools.map(([tool, t]) => (
          <div key={tool} className="flex items-center gap-3 p-3 text-sm">
            <span className="w-44 shrink-0 font-medium">{toolLabel(tool)}</span>
            <div className="h-2 flex-1 rounded-full bg-zinc-100">
              <div className="h-2 rounded-full bg-blue-600" style={{ width: `${(t.usd / maxTool) * 100}%` }} />
            </div>
            <span className="w-24 text-right text-zinc-500">{t.jobs.size} trabajos</span>
            <span className="w-28 text-right font-semibold">{usd(t.usd)}</span>
            <span className="hidden w-24 text-right text-xs text-zinc-500 sm:block">{t.jobs.size ? `${usd(t.usd / t.jobs.size)} c/u` : ""}</span>
          </div>
        ))}
      </div>

      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Por alumno</h2>
      <div className="card mb-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
            <tr>
              <th className="p-3">Alumno</th>
              <th className="p-3">En qué gastó</th>
              <th className="p-3 text-right">Trabajos</th>
              <th className="p-3 text-right">Puntos</th>
              <th className="p-3 text-right">Gasto IA</th>
              <th className="p-3 text-right">Paga al mes</th>
              <th className="p-3 text-right">% de lo que paga</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {rows.length === 0 && (
              <tr><td colSpan={7} className="p-4 text-zinc-500">Todavía no hay consumo en este periodo.</td></tr>
            )}
            {rows.map((r) => {
              const pct = r.paysUsd ? (r.usd / r.paysUsd) * 100 : null;
              return (
                <tr key={r.id} className={cn(alumno === r.id && "bg-blue-50")}>
                  <td className="p-3">
                    <Link href={qs({ alumno: r.id })} className="font-medium hover:underline">{r.name}</Link>
                    <p className="text-xs text-zinc-500">{r.email ?? ""}{r.role !== "—" ? ` · ${r.role}` : ""}</p>
                  </td>
                  <td className="p-3 text-xs text-zinc-600">
                    {[...r.tools.entries()].sort((a, b) => b[1] - a[1]).map(([t, v]) => `${toolLabel(t)} ${usd(v)}`).join(" · ")}
                  </td>
                  <td className="p-3 text-right">{r.jobs.size}</td>
                  <td className="p-3 text-right">{r.points || "—"}</td>
                  <td className="p-3 text-right font-semibold">{usd(r.usd)}<p className="text-xs font-normal text-zinc-500">{cop(r.usd, rate)}</p></td>
                  <td className="p-3 text-right">{r.paysUsd !== null ? usd(r.paysUsd) : <span className="text-zinc-400">—</span>}</td>
                  <td className={cn("p-3 text-right", pct !== null && pct >= 30 && "font-semibold text-red-700", pct !== null && pct >= 10 && pct < 30 && "text-amber-700")}>
                    {pct !== null ? `${pct < 1 ? pct.toFixed(1) : Math.round(pct)}%` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {alumno && (
        <>
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Detalle: {detailName}</h2>
          <div className="card mb-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
                <tr><th className="p-3">Fecha</th><th className="p-3">Herramienta</th><th className="p-3">Modelo</th><th className="p-3 text-right">Tokens</th><th className="p-3 text-right">Costo</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {detail.length === 0 && <tr><td colSpan={5} className="p-4 text-zinc-500">Sin llamadas registradas en este periodo (las landings antiguas solo tienen el total).</td></tr>}
                {detail.map((l, i) => (
                  <tr key={i}>
                    <td className="p-3 text-zinc-600">{new Date(l.created_at).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "short", timeStyle: "short" })}</td>
                    <td className="p-3">{toolLabel(l.tool)}</td>
                    <td className="p-3 text-xs text-zinc-500">{l.model}</td>
                    <td className="p-3 text-right text-zinc-600">{(l.prompt_tokens + l.output_tokens + l.thoughts_tokens).toLocaleString("es-CO")}</td>
                    <td className="p-3 text-right font-medium">{usd(Number(l.usd))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {byModel.size > 0 && (
        <>
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-500 uppercase">Por modelo de Gemini</h2>
          <div className="card mb-6 divide-y divide-zinc-100 text-sm">
            {[...byModel.entries()].sort((a, b) => b[1].usd - a[1].usd).map(([model, m]) => (
              <div key={model} className="flex justify-between p-3"><span>{model}</span><span>{m.calls} llamadas · <b>{usd(m.usd)}</b></span></div>
            ))}
          </div>
        </>
      )}
      <p className="text-xs text-zinc-400">
        Costo calculado con los precios públicos de Gemini y los tokens de cada respuesta. La factura real de Google puede variar un poco (impuestos, nivel gratuito). Tasa usada: ${Math.round(rate).toLocaleString("es-CO")} COP por dólar.
      </p>
    </div>
  );
}
