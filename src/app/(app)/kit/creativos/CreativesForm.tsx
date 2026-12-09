"use client";

import { useActionState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { COUNTRIES } from "@/lib/kit";
import { CREATIVE_FOCUS } from "@/lib/creatives";
import type { PointsBalance } from "@/lib/landing";
import { FormMessage } from "@/components/FormMessage";
import { createCreatives, type CreativesState } from "./actions";

export type CreativesPrefill = {
  landing_id?: string;
  product?: string;
  description?: string;
  country?: string;
  price?: string;
  offer?: string;
  audience?: string;
};

export function CreativesForm({ prefill, points, cost }: { prefill: CreativesPrefill; points: PointsBalance; cost: number }) {
  const [state, action, pending] = useActionState<CreativesState, FormData>(createCreatives, null);
  const noPoints = points.balance !== null && points.balance < cost;

  return (
    <form action={action} className="card space-y-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-brand" /> Nuevo paquete de creativos</h2>
        <span className="chip bg-brand/10 text-brand">{cost} puntos</span>
      </div>
      {prefill.landing_id && (
        <p className="rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-800">Datos traídos de tu landing. Revísalos y ajusta lo que quieras.</p>
      )}
      <input type="hidden" name="landing_id" value={prefill.landing_id ?? ""} />
      <div>
        <label className="label" htmlFor="product">Producto</label>
        <input id="product" name="product" required maxLength={120} defaultValue={prefill.product} className="input" placeholder="Ej: Corrector de postura" />
      </div>
      <div>
        <label className="label" htmlFor="description">Descripción</label>
        <textarea
          id="description"
          name="description"
          required
          rows={4}
          maxLength={2000}
          defaultValue={prefill.description}
          className="input"
          placeholder="Qué es, qué problema resuelve, para quién es y qué lo hace especial"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="country">País</label>
          <select id="country" name="country" className="input" defaultValue={prefill.country || "Colombia"}>
            {COUNTRIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="price">Precio</label>
          <input id="price" name="price" maxLength={40} defaultValue={prefill.price} className="input" placeholder="$89.900" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="offer">Oferta</label>
        <input id="offer" name="offer" maxLength={200} defaultValue={prefill.offer} className="input" placeholder="2x1 + envío gratis + pago al recibir" />
      </div>
      <div>
        <label className="label" htmlFor="audience">Público (opcional)</label>
        <input id="audience" name="audience" maxLength={60} defaultValue={prefill.audience} className="input" placeholder="Ej: mujeres de 25 a 45 que trabajan sentadas" />
      </div>
      <div>
        <label className="label" htmlFor="focus">Enfoque</label>
        <select id="focus" name="focus" className="input" defaultValue="auto">
          {CREATIVE_FOCUS.map((f) => (
            <option key={f.id} value={f.id}>{f.label}</option>
          ))}
        </select>
      </div>

      <FormMessage error={state?.error || (noPoints ? `No te alcanzan los puntos: este paquete cuesta ${cost} y te quedan ${points.balance}.` : null)} />
      <button type="submit" disabled={pending || noPoints} className="btn btn-primary w-full">
        {pending && <Loader2 className="size-4 animate-spin" />}
        {pending ? "Enviando a la IA..." : "Crear mis creativos"}
      </button>
      <p className="text-xs text-zinc-500">
        Recibes 3 ángulos, 5 imágenes y un video listos para producir gratis con tu cuenta de Google, más los textos del anuncio. Tarda menos de 1 minuto.
      </p>
    </form>
  );
}
