"use client";

import { useActionState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { COUNTRIES } from "@/lib/kit";
import type { PointsBalance } from "@/lib/landing";
import { FormMessage } from "@/components/FormMessage";
import { createVideoPack, type VideoPackState } from "./actions";

export function VideoPackForm({ product, points, cost }: { product?: string; points: PointsBalance; cost: number }) {
  const [state, action, pending] = useActionState<VideoPackState, FormData>(createVideoPack, null);
  const noPoints = points.balance !== null && points.balance < cost;
  return (
    <form action={action} className="card space-y-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-brand" /> Nuevo producto</h2>
        <span className="chip bg-brand/10 text-brand">{cost} puntos</span>
      </div>
      <div>
        <label className="label" htmlFor="product">Producto</label>
        <input id="product" name="product" required maxLength={120} defaultValue={product} className="input" placeholder="Ej: Camisilla con copa incorporada" />
        <p className="hint">Usa el nombre común: con él buscamos anuncios parecidos en la biblioteca.</p>
      </div>
      <div>
        <label className="label" htmlFor="country">País</label>
        <select id="country" name="country" className="input" defaultValue="Colombia">
          {COUNTRIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <details className="rounded-lg border border-zinc-200 p-3">
        <summary className="cursor-pointer text-sm font-medium text-zinc-700">Agregar detalles y oferta (opcional)</summary>
        <div className="mt-3 space-y-4">
          <div>
            <label className="label" htmlFor="description">Cómo es el tuyo</label>
            <textarea id="description" name="description" rows={3} maxLength={2000} className="input" placeholder="Colores, tallas, material, qué trae" />
            <p className="hint">Con esto los guiones salen más precisos. La IA no inventa colores, tallas ni materiales.</p>
          </div>
          <div>
            <label className="label" htmlFor="offer">Oferta</label>
            <input id="offer" name="offer" maxLength={200} className="input" placeholder="Ej: 2 por $99.900, pago al recibir" />
          </div>
        </div>
      </details>
      <FormMessage error={state?.error || (noPoints ? `No te alcanzan los puntos: cada producto cuesta ${cost} y te quedan ${points.balance}.` : null)} />
      <button type="submit" disabled={pending || noPoints} className="btn btn-primary w-full">
        {pending && <Loader2 className="size-4 animate-spin" />}
        {pending ? "Enviando a la IA..." : "Analizar y crear 3 guiones"}
      </button>
      <p className="text-xs text-zinc-500">Incluye el análisis, 3 guiones y sus mensajes para Google Flow. La voz y la edición son gratis y sin límite. Tarda de 1 a 2 minutos.</p>
    </form>
  );
}
