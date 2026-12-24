import Link from "next/link";
import { ArrowRight, Bot, CheckCircle2, Coins, Route, type LucideIcon } from "lucide-react";
import { formatAccessDate } from "@/lib/accessCodes";
import type { PointsBalance } from "@/lib/landing";
import { FormMessage } from "@/components/FormMessage";
import { RenewForm } from "@/app/kit-acceso/RenewForm";

export type StepStatus = "listo" | "actual" | "pendiente";
export type Step = {
  n: number;
  title: string;
  text: string;
  icon: LucideIcon;
  status: StepStatus;
  detail?: string;
  progress?: number;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
};
export type Agent = { href: string; name: string; role: string; ask: string; icon: LucideIcon; color: string; live?: boolean };
export type Tool = { href: string; title: string; text: string; icon: LucideIcon; tag: string; kitOnly?: boolean };

const STATUS_STYLE: Record<StepStatus, { chip: string; label: string }> = {
  listo: { chip: "bg-emerald-50 text-emerald-700", label: "Listo" },
  actual: { chip: "bg-brand text-white", label: "Tu siguiente paso" },
  pendiente: { chip: "bg-zinc-100 text-zinc-500", label: "Pendiente" },
};

/** Portada del Kit COD: solo presenta (los datos los carga page.tsx). */
export function KitHome({
  steps,
  completed,
  firstName,
  points,
  pointsPct,
  isKitOnly,
  accessUntil,
  progress,
  tools,
  agents,
  stats,
  bienvenido,
  renovado,
}: {
  agents: Agent[];
  stats: { label: string; value: number; href: string }[];
  steps: Step[];
  completed: number;
  firstName: string;
  points: PointsBalance;
  pointsPct: number;
  isKitOnly: boolean;
  accessUntil: string | null;
  progress: number;
  tools: Tool[];
  bienvenido: boolean;
  renovado: boolean;
}) {
  return (
    <>
      {(bienvenido || renovado) && (
        <div className="mb-6">
          <FormMessage success={bienvenido ? "¡Listo! Tu acceso al Kit COD está activo." : "¡Código activado! Tu acceso se renovó."} />
        </div>
      )}

      <section className="card mb-6 overflow-hidden">
        <div className="bg-gradient-to-br from-brand/15 via-brand/5 to-white p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-brand uppercase">Kit COD · MakeDrop IA</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{firstName ? `Hola, ${firstName}` : "Tu Kit COD"}</h1>
              <p className="mt-1 max-w-xl text-sm text-zinc-600">
                Sigue el camino: de elegir el producto a lanzar tus anuncios. Vas en <strong className="text-zinc-900">{completed} de {steps.length}</strong> pasos.
              </p>
            </div>
            <div className="w-full rounded-xl border border-zinc-200 bg-white/80 p-3 sm:w-64">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
                <Coins className="size-3.5 text-amber-500" /> PUNTOS DE IA
              </p>
              {points.balance === null ? (
                <p className="mt-1 text-lg font-bold">Sin límite</p>
              ) : (
                <>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {points.balance} <span className="text-sm font-normal text-zinc-500">de {points.allowance} este mes</span>
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${pointsPct}%` }} />
                  </div>
                  <p className="mt-1.5 flex items-center justify-between text-xs text-zinc-500">
                    Se renuevan el día 1.
                    <Link href="/kit/puntos" className="font-semibold text-brand hover:underline">Recargar →</Link>
                  </p>
                </>
              )}
            </div>
          </div>
          <div className="mt-5 flex gap-1.5" aria-hidden>
            {steps.map((s) => (
              <span key={s.n} className={`h-1.5 flex-1 rounded-full ${s.status === "listo" ? "bg-brand" : s.status === "actual" ? "bg-brand/40" : "bg-zinc-200"}`} />
            ))}
          </div>
        </div>
      </section>

      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((st) => (
          <Link key={st.label} href={st.href} className="card p-4 transition hover:shadow-md">
            <p className="text-2xl font-extrabold tabular-nums">{st.value}</p>
            <p className="text-xs font-medium text-zinc-500">{st.label}</p>
          </Link>
        ))}
      </section>

      <section className="mb-8 overflow-hidden rounded-2xl bg-[#070B1A] p-5 text-white shadow-lg sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-blue-300 uppercase">
              <Bot className="size-4" /> Tu equipo de IA
            </p>
            <h2 className="mt-1 text-xl font-bold sm:text-2xl">Agentes de IA que trabajan por ti</h2>
            <p className="mt-1 max-w-xl text-sm text-slate-400">Cada agente hace una parte del negocio. Ábrelo, dale tu producto y te entrega el trabajo listo.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {agents.map(({ href, name, role, ask, icon: Icon, color, live }) => (
            <Link
              key={href}
              href={href}
              className="group flex flex-col rounded-xl border border-white/10 bg-white/[0.04] p-4 transition hover:-translate-y-0.5 hover:border-blue-400/50 hover:bg-white/[0.07]"
            >
              <div className="flex items-center gap-3">
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-white shadow ${color}`}>
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold">{name}</p>
                  <p className="truncate text-xs text-slate-400">{role}</p>
                </div>
                {live && (
                  <span className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" /> IA
                  </span>
                )}
              </div>
              <p className="mt-3 flex-1 rounded-lg bg-black/30 px-3 py-2 text-xs text-slate-300 italic">“{ask}”</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-blue-300 group-hover:text-white">
                Abrir agente <ArrowRight className="size-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <h2 className="mb-3 text-lg font-bold">Tu camino al primer pedido</h2>
      <ol className="mb-10 space-y-3">
        {steps.map(({ n, title, text, icon: Icon, status: st, detail, progress: pr, primary, secondary }) => (
          <li
            key={n}
            className={`card flex flex-col gap-4 p-5 sm:flex-row sm:items-center ${st === "actual" ? "ring-2 ring-brand/40" : ""}`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <span
                className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${st === "listo" ? "bg-emerald-50 text-emerald-600" : st === "actual" ? "bg-brand text-white" : "bg-zinc-100 text-zinc-400"}`}
              >
                {st === "listo" ? <CheckCircle2 className="size-5" /> : <Icon className="size-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold">
                    <span className="text-zinc-400">{n}.</span> {title}
                  </h2>
                  <span className={`chip ${STATUS_STYLE[st].chip}`}>{STATUS_STYLE[st].label}</span>
                </div>
                <p className="mt-0.5 text-sm text-zinc-600">{text}</p>
                {detail && <p className="mt-1 text-xs font-medium text-zinc-500">{detail}</p>}
                {pr !== undefined && (
                  <div className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pr}%` }} />
                  </div>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
              {secondary && (
                <Link href={secondary.href} className="btn btn-secondary btn-sm">
                  {secondary.label}
                </Link>
              )}
              <Link href={primary.href} className={`btn btn-sm ${st === "actual" ? "btn-primary" : "btn-secondary"}`}>
                {primary.label} <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </li>
        ))}
      </ol>

      {isKitOnly ? (
        <section className="card mb-6 flex flex-wrap items-center gap-4 p-5">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Tu acceso al Kit COD</p>
            <p className="text-sm text-zinc-600">
              {accessUntil ? `Activo hasta el ${formatAccessDate(accessUntil)}.` : "Activo sin fecha de vencimiento."}
            </p>
          </div>
          <details className="w-full sm:w-auto sm:min-w-80">
            <summary className="cursor-pointer text-sm font-semibold text-brand">¿Tienes un código nuevo? Renueva aquí</summary>
            <div className="mt-3">
              <RenewForm compact />
            </div>
          </details>
        </section>
      ) : (
        <Link href="/kit/ruta" className="card mb-6 flex flex-wrap items-center gap-4 p-5 transition hover:shadow-md">
          <Route className="size-8 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Tu Ruta de 30 días</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100">
              <div className="h-full rounded-full bg-brand" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <span className="text-sm font-bold tabular-nums">{progress}%</span>
        </Link>
      )}

      <h2 className="mb-3 text-lg font-bold">Todas las herramientas</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map(({ href, title, text, icon: Icon, tag }) => (
          <Link key={href} href={href} className="card group flex gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-md">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-semibold group-hover:text-brand">{title}</h3>
                <span className="chip shrink-0 bg-zinc-100 text-zinc-600">{tag}</span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-sm text-zinc-600">{text}</p>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
