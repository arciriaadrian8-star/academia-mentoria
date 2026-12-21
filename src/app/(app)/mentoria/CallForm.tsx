"use client";

import { useActionState, useState } from "react";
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

  return (
    <form action={action} className="space-y-4">
      <FormMessage error={state?.error} />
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
      <SubmitButton>{call ? "Guardar cambios" : "Guardar llamada"}</SubmitButton>
    </form>
  );
}
