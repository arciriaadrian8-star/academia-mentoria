"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import type { MentoringCall } from "@/lib/mentoria";
import { saveCall } from "./actions";

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function CallForm({ studentId, call }: { studentId: string; call?: MentoringCall }) {
  const [state, action] = useActionState(saveCall, null);
  const [local, setLocal] = useState(() => toLocalInput(call ? new Date(call.starts_at) : new Date()));
  const iso = local ? new Date(local).toISOString() : "";
  const router = useRouter();
  const [aiState, setAiState] = useState<{ running: boolean; error?: string }>({ running: false });

  useEffect(() => {
    if (!state?.generate || !state.callId) return;
    let cancelled = false;
    setAiState({ running: true });
    createClient()
      .functions.invoke("resumen-mentoria", { body: { call_id: state.callId } })
      .then(async ({ data, error }) => {
        if (cancelled) return;
        let message = (data as { error?: string } | null)?.error;
        if (error) {
          const ctx = (error as { context?: Response }).context;
          message = (ctx && (await ctx.json().catch(() => null))?.error) || "No pudimos generar el resumen. La llamada sí quedó guardada.";
        }
        if (message) return setAiState({ running: false, error: message });
        router.push(`/mentoria?alumno=${state.studentId}&guardado=1`);
        router.refresh();
      });
    return () => {
      cancelled = true;
    };
  }, [state, router]);

  return (
    <form action={action} className="space-y-4">
      <FormMessage error={state?.error ?? aiState.error} />
      {aiState.running && (
        <p className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-800">
          <Sparkles className="size-4 animate-pulse" /> La IA está leyendo la llamada y escribiendo el resumen y las tareas… (hasta 1 minuto)
        </p>
      )}
      {call && <input type="hidden" name="id" value={call.id} />}
      <input type="hidden" name="student_id" value={studentId} />
      <input type="hidden" name="starts_at" value={iso} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Fecha y hora</label>
          <input type="datetime-local" required value={local} onChange={(e) => setLocal(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label">Título</label>
          <input name="title" defaultValue={call?.title ?? ""} placeholder="Ej: Revisión de tienda y anuncios" className="input" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Enlace de Google Meet (opcional)</label>
          <input name="meet_url" type="url" defaultValue={call?.meet_url ?? ""} placeholder="https://meet.google.com/..." className="input" />
        </div>
        <div>
          <label className="label">Grabación</label>
          <input name="recording_url" type="url" defaultValue={call?.recording_url ?? ""} placeholder="Drive, YouTube (oculto), Loom o Vimeo" className="input" />
        </div>
      </div>
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
        <label className="label flex items-center gap-1.5"><Sparkles className="size-4 text-indigo-600" /> Transcripción de la llamada (resumen con IA)</label>
        <textarea
          name="transcript"
          rows={5}
          defaultValue={call?.transcript ?? ""}
          placeholder="Pega aquí la transcripción de Meet (Documento de Google que llega a tu Drive), Zoom, Fireflies o tl;dv…"
          className="input text-xs"
        />
        <label className="mt-2 flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" name="generate" defaultChecked={!call?.summary} className="size-4 accent-indigo-600" />
          Generar resumen, título y tareas con IA al guardar (reemplaza el resumen y las tareas de abajo)
        </label>
      </div>
      <div>
        <label className="label">Resumen de la llamada</label>
        <textarea
          name="summary"
          rows={8}
          defaultValue={call?.summary ?? ""}
          placeholder={"Pega aquí las notas de Gemini en Meet o escribe el resumen.\n\n## Lo que vimos\n- ...\n\n## Decisiones\n- ..."}
          className="input font-mono text-sm"
        />
        <p className="mt-1 text-xs text-zinc-500">Admite formato: ## títulos, - listas, **negrita**.</p>
      </div>
      <div>
        <label className="label">Tareas para el alumno (una por línea)</label>
        <textarea
          name="tasks"
          rows={4}
          defaultValue={call?.tasks.map((t) => t.text).join("\n") ?? ""}
          placeholder={"Subir 3 creativos nuevos al producto ganador\nCambiar el precio a 89.900\nGrabar video UGC"}
          className="input text-sm"
        />
      </div>
      <SubmitButton disabled={aiState.running}>{call ? "Guardar cambios" : "Guardar llamada"}</SubmitButton>
    </form>
  );
}
