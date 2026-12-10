import { ExternalLink, Megaphone } from "lucide-react";
import { metaSearchUrl, type WinningAd } from "@/lib/winning";
import { AdsGrid } from "./AdsGrid";

/** Galería de anuncios reales que están vendiendo el producto (datos de DropKiller). */
export function AdsGallery({ ads, competitors, name, country }: { ads: WinningAd[]; competitors: number | null; name: string; country: string }) {
  const search = metaSearchUrl(name, country);
  return (
    <section className="card mb-6 p-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-bold">
            <Megaphone className="size-5 text-brand" /> Anuncios que están vendiendo
          </h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            Mira qué gancho, oferta y formato usan. Inspírate, no copies: crea tu versión con tu ángulo.
            {competitors ? ` ${competitors} anuncios detectados.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={search} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
            <ExternalLink className="size-3.5" /> Buscar más en Meta
          </a>
          <span className="chip bg-zinc-900 text-white">Datos: DropKiller</span>
        </div>
      </div>
      {ads.length === 0 && competitors == null ? (
        <div className="mt-4 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-700">
          <p>Para este producto todavía no cargamos anuncios. Míralos en vivo en la biblioteca de Meta: filtra por tu país y fíjate en los que llevan más días activos (esos son los que venden).</p>
          <a href={search} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm mt-3">
            <ExternalLink className="size-3.5" /> Ver anuncios activos en Meta
          </a>
        </div>
      ) : ads.length === 0 ? (
        <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
          Sin anuncios activos detectados en este país: el producto está casi virgen. Tienes la ventaja de ser de los primeros.
        </p>
      ) : (
        <div className="mt-4">
          <AdsGrid ads={ads} />
        </div>
      )}
    </section>
  );
}
