"use client";

import { useRouter } from "next/navigation";
import { Calculator } from "lucide-react";

const KEY = "academia-calculadoras-v1";

/** Lleva precio y costo a la calculadora «Utilidad real» y la abre. */
export function CalcButton({ price, cost, className = "btn btn-secondary" }: { price: number | null; cost: number | null; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        try {
          const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") ?? { currency: "COP", values: {} };
          const utilidad = { ...(saved.values?.utilidad ?? {}) };
          if (price) utilidad.price = String(Math.round(price));
          if (cost) utilidad.cost = String(Math.round(cost));
          const ofertas = { ...(saved.values?.ofertas ?? {}) };
          if (price) ofertas.price1 = String(Math.round(price));
          if (cost) ofertas.cost = String(Math.round(cost));
          window.localStorage.setItem(KEY, JSON.stringify({ ...saved, values: { ...(saved.values ?? {}), utilidad, ofertas } }));
        } catch {
          /* sin almacenamiento: igual abrimos la calculadora */
        }
        router.push("/calculadoras");
      }}
    >
      <Calculator className="size-4" /> Calcular mi utilidad
    </button>
  );
}
