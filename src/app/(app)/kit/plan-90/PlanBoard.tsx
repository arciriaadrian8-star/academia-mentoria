"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Flag, Lock, Rocket, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { ALL_TASKS, PLAN90, START_KEY } from "@/lib/plan90";
import { restartPlan, togglePlanTask } from "./actions";

const COLORS: Record<string, { bar: string; soft: string; text: string; ring: string }> = {
  indigo: { bar: "bg-indigo-500", soft: "bg-indigo-50", text: "text-indigo-700", ring: "ring-indigo-200" },
  amber: { bar: "bg-amber-500", soft: "bg-amber-50", text: "text-amber-700", ring: "ring-amber-200" },
  emerald: { bar: "bg-emerald-500", soft: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-200" },
};

export function PlanBoard({ done, startedAt }: { done: string[]; startedAt: string | null }) {
  const [, start] = useTransition();
  const [state, setState] = useOptimistic(new Set(done), (s: Set<string>, a: { key: string; on: boolean }) => {
    const next = new Set(s);
    if (a.on) next.add(a.key);
    else next.delete(a.key);
    return next;
  });
  const started = state.has(START_KEY) || Boolean(startedAt);
  const day = startedAt ? Math.min(90, Math.max(1, Math.floor((Date.now() - new Date(startedAt).getTime()) / 864e5) + 1)) : 1;
  const currentWeek = Math.min(12, Math.ceil(day / 7.5));
  const [open, setOpen] = useState<number>(currentWeek);

  const total = ALL_TASKS.length;
  const doneCount = ALL_TASKS.filter((t) => state.has(t.key)).length;
  const pct = Math.round((doneCount / total) * 100);

  const toggle = (key: string) => {
    const on = !state.has(key);
    start(async () => {
      setState({ key, on });
      await togglePlanTask(key, on);
    });
  };

  if (!started) {
    return (
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-900 to-indigo-950 p-8 text-center text-white sm:p-12">
        <Rocket className="mx-auto size-12 text-indigo-300" />
        <h2 className="mt-4 text-2xl font-bold sm:text-3xl">Tu plan de 90 días</h2>
        <p className="mx-auto mt-2 max-w-lg text-zinc-300">
          3 fases, 12 semanas y una meta clara cada semana: de cero a tu primera venta, a un producto rentable y a 10 pedidos diarios.
        </p>
        <div className="mx-auto mt-6 grid max-w-2xl gap-3 sm:grid-cols-3">
          {PLAN90.map((p) => (
            <div key={p.n} className="rounded-2xl bg-white/5 p-4 text-left ring-1 ring-white/10">
              <p className="text-xs text-zinc-400">{p.days}</p>
              <p className="mt-1 font-semibold">{p.title}</p>
              <p className="mt-1 text-xs text-indigo-200">🎯 {p.milestone}</p>
            </div>
          ))}
        </div>
        <button onClick={() => toggle(START_KEY)} className="btn mt-8 bg-white px-6 text-zinc-900 hover:bg-zinc-100">
          Empezar mi plan hoy <ArrowRight className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Resumen */}
      <section className="grid gap-4 rounded-3xl bg-gradient-to-br from-zinc-900 to-indigo-950 p-6 text-white sm:grid-cols-[auto_1fr] sm:p-8">
        <div className="relative grid size-28 place-items-center">
          <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
            <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="10" />
            <circle cx="60" cy="60" r="52" fill="none" stroke="#34d399" strokeWidth="10" strokeLinecap="round" strokeDasharray={326.7} strokeDashoffset={326.7 * (1 - pct / 100)} />
          </svg>
          <span className="text-2xl font-bold">{pct}%</span>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-300">Día {day} de 90 · Semana {currentWeek}</p>
          <h2 className="mt-1 text-2xl font-bold">{PLAN90.flatMap((p) => p.weeks)[currentWeek - 1].title}</h2>
          <p className="text-sm text-zinc-300">Meta de esta semana: {PLAN90.flatMap((p) => p.weeks)[currentWeek - 1].goal}</p>
          <p className="mt-2 text-xs text-zinc-400">{doneCount} de {total} tareas completadas</p>
        </div>
      </section>

      {/* Fases */}
      <section className="grid gap-3 sm:grid-cols-3">
        {PLAN90.map((p) => {
          const tasks = p.weeks.flatMap((w) => w.tasks);
          const d = tasks.filter((x) => state.has(x.key)).length;
          const c = COLORS[p.color];
          const complete = d === tasks.length;
          return (
            <div key={p.n} className={cn("card p-4 ring-1", complete ? c.ring : "ring-transparent")}>
              <div className="flex items-center justify-between">
                <span className={cn("chip px-2 py-0.5 text-xs font-semibold", c.soft, c.text)}>Fase {p.n} · {p.days}</span>
                {complete && <Trophy className="size-5 text-amber-500" />}
              </div>
              <p className="mt-2 font-bold text-zinc-900">{p.title}</p>
              <p className="text-xs text-zinc-500">🎯 {p.milestone}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                <div className={cn("h-full rounded-full transition-all", c.bar)} style={{ width: `${(d / tasks.length) * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-zinc-500">{d}/{tasks.length} tareas</p>
            </div>
          );
        })}
      </section>

      {/* Semanas */}
      {PLAN90.map((p) => (
        <section key={p.n}>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-zinc-500">
            <Flag className="size-4" /> Fase {p.n} · {p.title}
          </h3>
          <div className="space-y-2">
            {p.weeks.map((w) => {
              const d = w.tasks.filter((x) => state.has(x.key)).length;
              const complete = d === w.tasks.length;
              const future = w.n > currentWeek + 1;
              const isOpen = open === w.n;
              return (
                <div key={w.n} className={cn("card overflow-hidden", w.n === currentWeek && "ring-2 ring-indigo-500")}>
                  <button onClick={() => setOpen(isOpen ? 0 : w.n)} className="flex w-full items-center gap-3 p-4 text-left">
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold",
                        complete ? "bg-emerald-500 text-white" : w.n === currentWeek ? "bg-indigo-600 text-white" : "bg-zinc-100 text-zinc-600",
                      )}
                    >
                      {complete ? <Check className="size-4" /> : w.n}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-semibold text-zinc-900">
                        Semana {w.n} · {w.title} {future && !d && <Lock className="size-3.5 text-zinc-400" />}
                      </span>
                      <span className="block text-xs text-zinc-500">🎯 {w.goal} · {d}/{w.tasks.length}</span>
                    </span>
                    <ChevronDown className={cn("size-4 text-zinc-400 transition", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <ul className="space-y-1 border-t border-zinc-100 p-3">
                      {w.tasks.map((task) => {
                        const on = state.has(task.key);
                        return (
                          <li key={task.key} className="flex items-center gap-2">
                            <button
                              onClick={() => toggle(task.key)}
                              className="flex flex-1 items-start gap-3 rounded-xl px-2 py-2 text-left text-sm hover:bg-zinc-50"
                            >
                              <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border", on ? "border-emerald-500 bg-emerald-500 text-white" : "border-zinc-300")}>
                                {on && <Check className="size-3.5" />}
                              </span>
                              <span className={cn(on && "text-zinc-400 line-through")}>{task.title}</span>
                            </button>
                            {task.href && (
                              <Link href={task.href} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50">
                                Abrir →
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <form action={restartPlan} className="text-center">
        <button type="submit" className="text-xs text-zinc-400 underline hover:text-zinc-600" onClick={(e) => { if (!confirm("¿Reiniciar tu plan? Se borra tu avance.")) e.preventDefault(); }}>
          Reiniciar mi plan
        </button>
      </form>
    </div>
  );
}
