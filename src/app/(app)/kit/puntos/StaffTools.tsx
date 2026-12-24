"use client";

import { useState, useTransition } from "react";
import { FormMessage } from "@/components/FormMessage";
import { giftPoints } from "./actions";

type Unmatched = { external_id: string; email: string | null; usd: number | null; created_at: string; points: number };

export function StaffTools({ unmatched }: { unmatched: Unmatched[] }) {
  const [email, setEmail] = useState("");
  const [points, setPoints] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ error?: string; success?: string }>({});
  const [pending, start] = useTransition();
  const run = (e: string, p: number, n: string, id?: string) => start(async () => setMsg(await giftPoints(e, p, n, id)));

  return (
    <section className="card space-y-4 p-5">
      <h2 className="font-semibold">Solo staff: regalar puntos</h2>
      <div className="grid gap-2 sm:grid-cols-[2fr_1fr_2fr_auto]">
        <input className="input" placeholder="Correo del alumno" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" placeholder="Puntos" inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value)} />
        <input className="input" placeholder="Motivo (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => run(email, Number(points), note)}>Regalar</button>
      </div>
      <FormMessage error={msg.error} success={msg.success} />
      {unmatched.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold">Pagos de Whop sin cuenta encontrada</h3>
          <p className="text-xs text-zinc-500">El comprador pagó con un correo distinto al de la academia. Escribe arriba el correo correcto y pulsa Asignar.</p>
          <ul className="mt-2 divide-y divide-zinc-100 text-sm">
            {unmatched.map((u) => (
              <li key={u.external_id} className="flex items-center justify-between gap-2 py-2">
                <span>{u.email ?? "sin correo"} · {u.usd} USD · {u.points} pts · {new Date(u.created_at).toLocaleDateString("es")}</span>
                <button type="button" className="btn btn-secondary btn-sm" disabled={pending || !email} onClick={() => run(email, u.points, "Pago de Whop", u.external_id)}>Asignar</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
