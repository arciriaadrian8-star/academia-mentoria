import { CHANNELS, PLAN_LENGTHS, type AcademyMember } from "@/lib/academyMembers";

/** Campos del alumno (crear y editar). */
export function MemberFields({ member }: { member?: AcademyMember }) {
  return (
    <>
      <div>
        <label className="label" htmlFor="full_name">Nombre</label>
        <input id="full_name" name="full_name" required maxLength={120} defaultValue={member?.full_name ?? ""} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="skool_name">Nombre en Skool (si es distinto)</label>
        <input id="skool_name" name="skool_name" maxLength={120} defaultValue={member?.skool_name ?? ""} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="email">Correo</label>
        <input id="email" name="email" type="email" maxLength={200} defaultValue={member?.email ?? ""} placeholder="Con este se vincula su cuenta del Kit COD" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="whatsapp">WhatsApp</label>
        <input id="whatsapp" name="whatsapp" maxLength={40} defaultValue={member?.whatsapp ?? ""} placeholder="+57 300 000 0000 (con indicativo del país)" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="channel">Paga por</label>
        <select id="channel" name="channel" defaultValue={member?.channel ?? "skool"} className="input">
          {CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.label}{c.auto ? " (cobro automático)" : ""}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="interval_days">Plan</label>
        <select id="interval_days" name="interval_days" defaultValue={member?.interval_days ?? 30} className="input">
          {PLAN_LENGTHS.map((p) => <option key={p.days} value={p.days}>{p.label}</option>)}
          {member && !PLAN_LENGTHS.some((p) => p.days === member.interval_days) && (
            <option value={member.interval_days}>Cada {member.interval_days} días</option>
          )}
        </select>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div>
          <label className="label" htmlFor="price">Valor por periodo</label>
          <input id="price" name="price" inputMode="decimal" defaultValue={member ? String(Number(member.price)) : ""} placeholder="Ej.: 24 o 59900" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="currency">Moneda</label>
          <select id="currency" name="currency" defaultValue={member?.currency ?? "USD"} className="input">
            <option value="USD">USD</option>
            <option value="COP">COP</option>
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="joined_on">Se unió el</label>
        <input id="joined_on" name="joined_on" type="date" defaultValue={member?.joined_on ?? ""} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="paid_until">Pagado hasta (próximo cobro)</label>
        <input id="paid_until" name="paid_until" type="date" defaultValue={member?.paid_until ?? ""} className="input" />
        {!member && <p className="mt-1 text-xs text-zinc-500">Vacío = un periodo desde que se unió.</p>}
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="notes">Notas</label>
        <textarea id="notes" name="notes" rows={3} maxLength={2000} defaultValue={member?.notes ?? ""} className="input" />
      </div>
    </>
  );
}
