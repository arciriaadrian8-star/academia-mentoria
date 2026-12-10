import Link from "next/link";
import { BadgeCheck, Megaphone, Package, TrendingDown, TrendingUp } from "lucide-react";
import { adMedia, formatMoney, markup, salePrice, TRENDS, type WinningProduct } from "@/lib/winning";
import { cn } from "@/lib/utils";

const SOURCE_LABEL = { dropkiller: "DropKiller", dropi: "Dropi", hoja: "Hoja de cálculo", manual: "Mentor" } as const;
const compact = (n: number) => new Intl.NumberFormat("es", { notation: "compact", maximumFractionDigits: 1 }).format(n);

function scoreTone(score: number) {
  return score >= 75 ? "bg-emerald-600" : score >= 55 ? "bg-amber-500" : "bg-zinc-500";
}

/** Tarjeta de un producto ganador en la vitrina. */
export function ProductCard({ p, dropCountry }: { p: WinningProduct; dropCountry: string }) {
  const country = p.country ?? dropCountry;
  const price = salePrice(p);
  const mk = markup(p);
  const trend = TRENDS.find((t) => t.id === p.trend);
  const score = p.strategy?.puntaje;
  const ads = p.winning_ads ?? [];
  return (
    <Link href={`/kit/ganadores/${p.id}`} className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-zinc-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.image_url ? (
          <img src={p.image_url} alt={p.name} className="size-full object-cover" />
        ) : (
          <Package className="absolute inset-0 m-auto size-10 text-zinc-300" />
        )}
        {typeof score === "number" && (
          <span className={cn("absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold text-white shadow", scoreTone(score))}>{score}/100</span>
        )}
        {trend && (
          <span className={cn("chip absolute top-3 right-3 shadow-sm", trend.chip)}>
            {trend.id === "bajando" ? <TrendingDown className="size-3" /> : <TrendingUp className="size-3" />} {trend.label}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <span className="font-semibold text-zinc-400">#{p.position}</span>
          {p.category && <span>{p.category}</span>}
          <span>· {country}</span>
        </div>
        <h3 className="mt-0.5 font-bold group-hover:text-brand">{p.name}</h3>
        {p.strategy?.por_que_funciona && <p className="mt-1 line-clamp-2 text-sm text-zinc-600">{p.strategy.por_que_funciona}</p>}
        <div className="mt-auto grid grid-cols-3 gap-2 pt-3 text-center">
          <div className="rounded-lg bg-zinc-50 p-2">
            <p className="text-[11px] text-zinc-500">Costo</p>
            <p className="text-sm font-semibold tabular-nums">{formatMoney(p.supplier_cost, country)}</p>
          </div>
          <div className="rounded-lg bg-zinc-50 p-2">
            <p className="text-[11px] text-zinc-500">Venta</p>
            <p className="text-sm font-semibold tabular-nums">{formatMoney(price, country)}</p>
          </div>
          <div className={cn("rounded-lg p-2", mk && mk >= 3 ? "bg-emerald-50 text-emerald-700" : mk ? "bg-amber-50 text-amber-800" : "bg-zinc-50")}>
            <p className="text-[11px] opacity-80">Precio/costo</p>
            <p className="text-sm font-semibold tabular-nums">{mk ? `${mk.toFixed(1)}x` : "—"}</p>
          </div>
        </div>
        {(p.units_sold || p.sold_30d || p.stock) ? (
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-brand/5 p-2">
              <p className="text-[11px] text-zinc-500">Ventas 7d</p>
              <p className="text-sm font-bold tabular-nums text-brand">{p.units_sold ? compact(p.units_sold) : "—"}</p>
            </div>
            <div className="rounded-lg bg-brand/5 p-2">
              <p className="text-[11px] text-zinc-500">Ventas 30d</p>
              <p className="text-sm font-bold tabular-nums text-brand">{p.sold_30d ? compact(p.sold_30d) : "—"}</p>
            </div>
            <div className="rounded-lg bg-brand/5 p-2">
              <p className="text-[11px] text-zinc-500">Stock</p>
              <p className="text-sm font-bold tabular-nums text-brand">{p.stock ? compact(p.stock) : "—"}</p>
            </div>
          </div>
        ) : null}
        {(p.dropi_id || p.provider_name) && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs">
            <span className="flex min-w-0 items-center gap-1 truncate text-zinc-700">
              {p.provider_verified && <BadgeCheck className="size-3.5 shrink-0 text-sky-600" />}
              <span className="truncate">{p.provider_name ?? "Proveedor"}</span>
            </span>
            {p.dropi_id && <span className="shrink-0 font-mono font-semibold text-zinc-900">Dropi #{p.dropi_id}</span>}
          </div>
        )}
        {ads.length > 0 && (
          <div className="mt-2 flex items-center gap-2">
            <div className="flex -space-x-2">
              {ads.slice(0, 3).map((a) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={a.external_id} src={adMedia(a.image) ?? ""} alt="" loading="lazy" className="size-8 rounded-md border-2 border-white object-cover shadow-sm" />
              ))}
            </div>
            <span className="text-xs font-medium text-zinc-600">
              <Megaphone className="mr-1 inline size-3.5 text-brand" />
              {ads.length} anuncio{ads.length === 1 ? "" : "s"} vendiendo · ver
            </span>
          </div>
        )}
        {((p.active_ads && !ads.length) || p.days_running || (!p.units_sold && p.est_sales)) && (
          <p className="mt-2 text-xs text-zinc-500">
            {[!p.units_sold ? p.est_sales : null, p.active_ads && !ads.length ? `${p.active_ads} competidores pautando` : null, p.days_running ? `${p.days_running} días pautándose` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {p.source && p.source !== "manual" && (
          <p className="mt-2 text-[11px] font-semibold tracking-wide text-zinc-400 uppercase">Datos: {SOURCE_LABEL[p.source]}</p>
        )}
      </div>
    </Link>
  );
}
