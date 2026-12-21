"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import type { Checkin } from "@/lib/mentoria";
import { saveCheckin } from "../actions";

export function CheckinForm({ studentId, week, current, currency }: { studentId?: string; week: string; current?: Checkin; currency: string }) {
  const [state, action] = useActionState(saveCheckin, null);
  return (
    <form action={action} className="space-y-4">
      <FormMessage error={state?.error} />
      {studentId && <input type="hidden" name="student_id" value={studentId} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="col-span-2 sm:col-span-1">
          <label className="label">Semana (lunes)</label>
          <input name="week_start" type="date" defaultValue={current?.week_start ?? week} className="input" />
        </div>
        <Field name="orders" label="Pedidos" value={current?.orders} />
        <Field name="revenue" label={`Facturación (${currency})`} value={current?.revenue} />
        <Field name="ad_spend" label={`Gasto en ads (${currency})`} value={current?.ad_spend} />
        <Field name="profit" label={`Ganancia (${currency})`} value={current?.profit ?? undefined} optional />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">🏆 Logros de la semana</label>
          <textarea name="wins" rows={3} defaultValue={current?.wins ?? ""} placeholder="Ej: encontré un creativo con CTR 3%, subí a 15 pedidos diarios…" className="input text-sm" />
        </div>
        <div>
          <label className="label">🧱 Bloqueos o dudas para tu mentor</label>
          <textarea name="blockers" rows={3} defaultValue={current?.blockers ?? ""} placeholder="Ej: muchas devoluciones en Bogotá, el CPA subió…" className="input text-sm" />
        </div>
      </div>
      <SubmitButton>{current ? "Actualizar reporte" : "Enviar reporte semanal"}</SubmitButton>
    </form>
  );
}

function Field({ name, label, value, optional }: { name: string; label: string; value?: number; optional?: boolean }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input name={name} inputMode="decimal" defaultValue={value ?? ""} placeholder={optional ? "Opcional" : "0"} required={!optional} className="input" />
    </div>
  );
}
