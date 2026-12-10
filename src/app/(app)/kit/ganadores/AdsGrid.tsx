"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BadgeCheck, CalendarClock, ExternalLink, Globe, MousePointerClick, Package } from "lucide-react";
import { adLibraryUrl, adMedia, shortDate, type WinningAd } from "@/lib/winning";
import { cn } from "@/lib/utils";

export type AdItem = WinningAd & { product?: { id: string; name: string; image: string | null; country: string } };

const FILTERS = [
  { id: "todos", label: "Todos", ok: () => true },
  { id: "video", label: "Video", ok: (a: AdItem) => Boolean(a.video) },
  { id: "imagen", label: "Imagen", ok: (a: AdItem) => !a.video },
  { id: "activos", label: "Activos", ok: (a: AdItem) => a.status !== "inactive" },
  { id: "nuevos", label: "Lanzados esta semana", ok: (a: AdItem) => Boolean(a.start && Date.now() - new Date(a.start).getTime() < 8 * 864e5) },
] as const;

/** Rejilla de anuncios con filtros por formato y estado (estilo biblioteca de DropKiller). */
export function AdsGrid({ ads, countries }: { ads: AdItem[]; countries?: string[] }) {
  const [f, setF] = useState<(typeof FILTERS)[number]["id"]>("todos");
  const [extra, setExtra] = useState("");
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((x) => [x.id, ads.filter(x.ok).length])), [ads]);
  const shown = ads.filter((a) => FILTERS.find((x) => x.id === f)!.ok(a) && (!extra || a.product?.country === extra));
  return (
    <div>
      <div className="flex flex-wrap gap-2 text-sm">
        {FILTERS.filter((x) => counts[x.id] > 0 || x.id === "todos").map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setF(x.id)}
            className={cn("chip py-1", f === x.id ? "bg-zinc-900 text-white" : "bg-white text-zinc-700 ring-1 ring-zinc-200 hover:ring-zinc-400")}
          >
            {x.label} <span className="opacity-60">{counts[x.id]}</span>
          </button>
        ))}
        {countries?.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setExtra(extra === c ? "" : c)}
            className={cn("chip py-1", extra === c ? "bg-brand text-white" : "bg-white text-zinc-700 ring-1 ring-zinc-200 hover:ring-brand/40")}
          >
            {c}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="mt-4 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-500">No hay anuncios con ese filtro.</p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((ad) => {
            const img = adMedia(ad.image);
            const video = adMedia(ad.video);
            const lib = adLibraryUrl(ad);
            const inactive = ad.status === "inactive";
            return (
              <article key={ad.external_id} className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white">
                <div className="relative aspect-[4/5] bg-zinc-900">
                  {video ? (
                    <video src={video} poster={img ?? undefined} controls playsInline preload="none" className="size-full object-contain" />
                  ) : img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt={ad.title} loading="lazy" className="size-full object-contain" />
                  ) : null}
                  <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {video ? "Video" : "Imagen"} · {ad.source === "TIKTOK" ? "TikTok" : "Meta"}
                  </span>
                  <span
                    className={cn(
                      "pointer-events-none absolute top-2 right-2 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      inactive ? "bg-zinc-200 text-zinc-700" : "bg-emerald-500 text-white",
                    )}
                  >
                    {inactive ? "Pausado" : "Activo"}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  {ad.product && (
                    <Link href={`/kit/ganadores/${ad.product.id}`} className="mb-1 flex items-center gap-2 rounded-lg bg-zinc-50 p-1.5 hover:bg-brand/5">
                      <span className="relative size-8 shrink-0 overflow-hidden rounded-md bg-zinc-200">
                        {ad.product.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={ad.product.image} alt="" loading="lazy" className="size-full object-cover" />
                        ) : (
                          <Package className="absolute inset-0 m-auto size-4 text-zinc-400" />
                        )}
                      </span>
                      <span className="min-w-0 text-xs">
                        <span className="block truncate font-semibold text-zinc-900">{ad.product.name}</span>
                        <span className="text-zinc-500">{ad.product.country} · ver producto</span>
                      </span>
                    </Link>
                  )}
                  <p className="flex items-center gap-1 text-xs font-semibold text-zinc-900">
                    <BadgeCheck className="size-3.5 shrink-0 text-brand" /> <span className="truncate">{ad.advertiser}</span>
                  </p>
                  <p className="line-clamp-2 text-sm text-zinc-700">{ad.title}</p>
                  <dl className="mt-auto space-y-0.5 pt-1 text-xs text-zinc-500">
                    <dd className="flex items-center gap-1">
                      <CalendarClock className="size-3.5 shrink-0" />
                      {ad.start ? `Desde el ${shortDate(ad.start)} · ` : ""}
                      {ad.days <= 1 ? "recién lanzado" : `${ad.days} días activo`}
                    </dd>
                    {ad.cta && (
                      <dd className="flex items-center gap-1">
                        <MousePointerClick className="size-3.5 shrink-0" /> Botón «{ad.cta}»
                      </dd>
                    )}
                    {ad.landing && (
                      <dd className="flex items-center gap-1 truncate">
                        <Globe className="size-3.5 shrink-0" /> <span className="truncate">{ad.landing}</span>
                      </dd>
                    )}
                  </dl>
                  {lib && (
                    <a href={lib} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm mt-1.5">
                      <ExternalLink className="size-3.5" /> Ver en la biblioteca de Meta
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
