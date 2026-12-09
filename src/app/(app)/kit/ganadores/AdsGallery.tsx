import { BadgeCheck, CalendarClock, ExternalLink, Megaphone } from "lucide-react";
import { adLibraryUrl, adMedia, type WinningAd } from "@/lib/winning";

/** Galería de anuncios reales que están vendiendo el producto (datos de DropKiller). */
export function AdsGallery({ ads, competitors }: { ads: WinningAd[]; competitors: number | null }) {
  return (
    <section className="card mb-6 p-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-bold">
            <Megaphone className="size-5 text-brand" /> Anuncios que están vendiendo
          </h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            Mira qué gancho, oferta y formato usan. Inspírate, no copies: crea tu versión con tu ángulo.
            {competitors ? ` Hay ${competitors} anunciantes pautando este producto.` : ""}
          </p>
        </div>
        <span className="chip bg-zinc-900 text-white">Datos: DropKiller</span>
      </div>
      {ads.length === 0 ? (
        <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
          Sin anuncios activos detectados en este país: el producto está casi virgen. Tienes la ventaja de ser de los primeros.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ads.map((ad) => {
            const img = adMedia(ad.image);
            const video = adMedia(ad.video);
            const lib = adLibraryUrl(ad);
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
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <p className="flex items-center gap-1 text-xs font-semibold text-zinc-900">
                    <BadgeCheck className="size-3.5 text-brand" /> {ad.advertiser}
                  </p>
                  <p className="line-clamp-2 text-sm text-zinc-700">{ad.title}</p>
                  <p className="mt-auto flex items-center gap-1 pt-1 text-xs text-zinc-500">
                    <CalendarClock className="size-3.5" /> {ad.days <= 1 ? "Recién lanzado" : `${ad.days} días activo`}
                  </p>
                  {lib && (
                    <a href={lib} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm mt-1">
                      <ExternalLink className="size-3.5" /> Ver en la biblioteca de Meta
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
