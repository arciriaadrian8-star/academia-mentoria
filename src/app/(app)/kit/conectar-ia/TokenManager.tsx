"use client";

import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, Trash2 } from "lucide-react";
import { createToken, deleteToken } from "./actions";

type Token = { id: string; name: string; hint: string; created_at: string; last_used_at: string | null };

function CopyBox({ value }: { value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-2">
      <code className="min-w-0 flex-1 truncate text-xs">{value}</code>
      <button
        type="button"
        className="btn-secondary shrink-0 px-2 py-1 text-xs"
        onClick={() => { navigator.clipboard.writeText(value); setOk(true); setTimeout(() => setOk(false), 1500); }}
      >
        {ok ? <Check className="size-4" /> : <Copy className="size-4" />} {ok ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}

export function TokenManager({ endpoint, tokens }: { endpoint: string; tokens: Token[] }) {
  const [name, setName] = useState("Claude");
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="space-y-6">
      <div className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 font-semibold"><KeyRound className="size-5" /> 1. Crea tu enlace personal</h2>
        <div className="flex gap-2">
          <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre (ej. Claude)" />
          <button
            className="btn-primary"
            disabled={pending}
            onClick={() => start(async () => {
              setError(null);
              const r = await createToken(name);
              if (r.error) setError(r.error);
              else if (r.token) setUrl(`${endpoint}?key=${r.token}`);
            })}
          >
            {pending ? "Creando…" : "Crear enlace"}
          </button>
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        {url && (
          <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
            <p className="text-sm font-medium">Copia este enlace ahora: por seguridad no se vuelve a mostrar.</p>
            <CopyBox value={url} />
            <p className="text-xs text-muted-foreground">Es como una contraseña: no lo compartas. Si se filtra, bórralo abajo y crea otro.</p>
          </div>
        )}
      </div>

      <div className="card space-y-2 p-5 text-sm">
        <h2 className="font-semibold">2. Agrégalo a Claude</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Abre <a className="text-primary underline" href="https://claude.ai/settings/connectors" target="_blank" rel="noreferrer">claude.ai → Configuración → Conectores</a>.</li>
          <li>Pulsa <b>Agregar conector personalizado</b>.</li>
          <li>Nombre: <b>MakeDrop</b>. URL: pega tu enlace. Pulsa <b>Agregar</b>.</li>
          <li>En un chat nuevo, activa MakeDrop en el menú de herramientas y pregunta, por ejemplo: <i>“Dame los 10 productos más vendidos en España con sus anuncios”</i> o <i>“¿Qué me falta esta semana de mi plan de 90 días?”</i>.</li>
        </ol>
        <p className="text-xs text-muted-foreground">Los conectores personalizados requieren un plan de pago de Claude. También funciona con cualquier IA compatible con MCP (HTTP).</p>
      </div>

      <div className="card p-5">
        <h2 className="mb-3 font-semibold">Tus enlaces</h2>
        {tokens.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no has creado ninguno.</p>
        ) : (
          <ul className="divide-y divide-border">
            {tokens.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div>
                  <p className="font-medium">{t.name} <span className="text-muted-foreground">…{t.hint}</span></p>
                  <p className="text-xs text-muted-foreground">
                    Creado {new Date(t.created_at).toLocaleDateString("es")} · {t.last_used_at ? `Último uso ${new Date(t.last_used_at).toLocaleString("es")}` : "Sin usar"}
                  </p>
                </div>
                <button className="btn-secondary px-2 py-1 text-xs" disabled={pending} onClick={() => start(() => deleteToken(t.id))}>
                  <Trash2 className="size-4" /> Borrar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
