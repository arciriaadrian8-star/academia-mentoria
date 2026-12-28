"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { toggleDone } from "../actions";

/** Botón principal: copia el prompt y abre la herramienta de Google en otra pestaña (2 clics en total: este y pegar). */
export function CopyAndOpen({ text, url, label }: { text: string; url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-primary btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          /* si el navegador bloquea el portapapeles, igual abrimos la herramienta */
        }
        setCopied(true);
        window.open(url, "_blank", "noopener,noreferrer");
        setTimeout(() => setCopied(false), 4000);
      }}
    >
      {copied ? <Check className="size-3.5" /> : <ExternalLink className="size-3.5" />}
      {copied ? "Copiado · pégalo con Ctrl+V" : `Copiar y ${label[0].toLowerCase() + label.slice(1)}`}
    </button>
  );
}

export function CopyText({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "¡Copiado!" : label}
    </button>
  );
}

/** Casilla «Ya lo hice»: se guarda en el servidor y se ve al instante. */
export function DoneToggle({ id, task, done }: { id: string; task: string; done: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(done);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={optimistic}
      onClick={() =>
        start(async () => {
          setOptimistic(!optimistic);
          await toggleDone(id, task, !optimistic);
        })
      }
      className={cn(
        "btn btn-sm border",
        optimistic ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50",
      )}
    >
      <span className={cn("flex size-4 items-center justify-center rounded border", optimistic ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-400")}>
        {optimistic && <Check className="size-3" />}
      </span>
      {optimistic ? "Listo" : "Ya lo hice"}
    </button>
  );
}
