"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Pasos reales del análisis, según la etapa que guarda la función (result._stage). */
const STEPS = [
  { key: "cola", label: "Recibiendo tu video" },
  { key: "subiendo", label: "La IA está viendo tu video" },
  { key: "generando", label: "Analizando el anuncio y escribiendo tu guion" },
];

function stepIndex(stage?: string) {
  if (stage === "generando") return 2;
  if (stage === "subiendo" || stage === "subido") return 1;
  return 0;
}

export function AutoRefresh({ since, stage, attempt }: { since: string; stage?: string; attempt?: number }) {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const refresh = setInterval(() => router.refresh(), 3000);
    return () => {
      clearInterval(tick);
      clearInterval(refresh);
    };
  }, [router]);
  const seconds = Math.max(Math.round((now - new Date(since).getTime()) / 1000), 0);
  const current = stepIndex(stage);
  const slow = seconds > 150;

  return (
    <div className="card p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <Loader2 className="size-6 shrink-0 animate-spin text-brand" />
        <div>
          <p className="font-semibold">Creando tu guion{attempt && attempt > 1 ? ` · intento ${attempt}` : ""}</p>
          <p className="text-sm text-zinc-500 tabular-nums">
            {seconds} s · suele tardar entre 20 segundos y 2 minutos. Puedes salir y volver luego.
          </p>
        </div>
      </div>
      <ol className="mt-5 space-y-2">
        {STEPS.map((s, i) => (
          <li key={s.key} className="flex items-center gap-3 text-sm">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                i < current && "border-emerald-200 bg-emerald-50 text-emerald-700",
                i === current && "border-brand bg-brand/10 text-brand",
                i > current && "border-zinc-200 text-zinc-400",
              )}
            >
              {i < current ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={cn(i === current ? "font-semibold text-zinc-900" : i < current ? "text-zinc-600" : "text-zinc-400")}>{s.label}</span>
          </li>
        ))}
      </ol>
      {slow && (
        <p className="mt-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Está tardando más de lo normal. Si en unos minutos no termina, lo cancelamos solos y podrás pulsar «Reintentar» sin volver a subir el video.
        </p>
      )}
    </div>
  );
}
