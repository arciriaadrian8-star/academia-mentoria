import { Megaphone } from "lucide-react";
import type { WinningAd } from "@/lib/winning";
import { AdsGrid } from "./AdsGrid";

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
            {competitors ? ` ${competitors} anuncios detectados.` : ""}
          </p>
        </div>
        <span className="chip bg-zinc-900 text-white">Datos: DropKiller</span>
      </div>
      {ads.length === 0 ? (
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
