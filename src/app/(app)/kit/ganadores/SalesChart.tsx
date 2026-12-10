import { shortDate, type SalesPoint } from "@/lib/winning";

/** Mini gráfico de tendencia para la tabla. */
export function Sparkline({ data, className }: { data: SalesPoint[] | null; className?: string }) {
  const pts = data ?? [];
  if (pts.length < 2) return <span className="text-xs text-zinc-400">—</span>;
  const max = Math.max(1, ...pts.map((p) => p.u));
  const w = 96;
  const h = 28;
  const step = w / (pts.length - 1);
  const line = pts.map((p, i) => `${(i * step).toFixed(1)},${(h - 2 - (p.u / max) * (h - 4)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className ?? "h-7 w-24"} aria-hidden>
      <polygon points={`0,${h} ${line} ${w},${h}`} className="fill-brand/10" />
      <polyline points={line} fill="none" strokeWidth={1.75} strokeLinejoin="round" className="stroke-brand" />
    </svg>
  );
}

/** Ventas por día en barras, estilo DropKiller. */
export function SalesChart({ data }: { data: SalesPoint[] }) {
  const max = Math.max(1, ...data.map((p) => p.u));
  const total = data.reduce((a, p) => a + p.u, 0);
  const best = data.reduce((a, p) => (p.u > a.u ? p : a), data[0]);
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <p>
          <span className="text-zinc-500">Vendidas en el periodo: </span>
          <span className="font-bold tabular-nums">{total.toLocaleString("es")}</span>
        </p>
        <p>
          <span className="text-zinc-500">Mejor día: </span>
          <span className="font-bold tabular-nums">
            {best.u.toLocaleString("es")} el {shortDate(best.d)}
          </span>
        </p>
      </div>
      <div className="flex h-44 items-end gap-1 sm:gap-2" role="img" aria-label={`Ventas diarias: ${data.map((p) => `${shortDate(p.d)} ${p.u}`).join(", ")}`}>
        {data.map((p) => (
          <div key={p.d} className="group flex h-full min-w-0 flex-1 flex-col justify-end">
            <span className="mb-1 text-center text-[10px] font-semibold text-zinc-500 tabular-nums opacity-0 transition group-hover:opacity-100 sm:opacity-100">
              {p.u > 0 ? p.u.toLocaleString("es") : ""}
            </span>
            <div
              className={p.u > 0 ? "rounded-t-md bg-brand/80 transition group-hover:bg-brand" : "h-0.5 rounded bg-zinc-200"}
              style={p.u > 0 ? { height: `${Math.max(4, (p.u / max) * 100)}%` } : undefined}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1 sm:gap-2">
        {data.map((p) => (
          <span key={p.d} className="min-w-0 flex-1 truncate text-center text-[10px] text-zinc-500">
            {shortDate(p.d)}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-zinc-500">Los días en 0 suelen ser fines de semana o días sin corte de Dropi; mira la tendencia de la semana, no un día suelto.</p>
    </div>
  );
}
