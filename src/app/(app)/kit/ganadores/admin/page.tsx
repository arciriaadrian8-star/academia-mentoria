import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { COUNTRIES } from "@/lib/kit";
import { isMissingTable, type WinningDrop } from "@/lib/winning";
import { timeAgo } from "@/lib/utils";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { createDrop } from "./actions";

export default async function WinningAdminPage() {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.from("winning_drops").select("*, winning_products(count)").order("created_at", { ascending: false }).limit(60);
  const drops = (data ?? []) as (WinningDrop & { winning_products: { count: number }[] })[];
  const defaultTitle = `Semana del ${new Date().toLocaleDateString("es", { day: "numeric", month: "long" })}`;

  return (
    <>
      <Link href="/kit/ganadores" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Ver la vitrina
      </Link>
      <PageHeader
        title="Administrar productos ganadores"
        description="Cada semana: crea la tanda, carga tus productos (o pégalos todos de una vez), genera las estrategias con IA, revisa y publica."
      />
      {isMissingTable(error) ? (
        <div className="card border-l-4 border-l-amber-400 p-5 text-sm">
          Falta activar esta herramienta: ejecuta <code>supabase/upgrade-17-productos-ganadores.sql</code> en el SQL Editor de Supabase.
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <form action={createDrop} className="card space-y-3 p-5">
            <h2 className="flex items-center gap-2 font-semibold"><Plus className="size-4 text-brand" /> Nueva tanda</h2>
            <div>
              <label className="label" htmlFor="title">Título</label>
              <input id="title" name="title" maxLength={120} defaultValue={defaultTitle} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="country">País principal</label>
              <select id="country" name="country" className="input" defaultValue="Colombia">
                {COUNTRIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="notes">Mensaje para tus alumnos (opcional)</label>
              <textarea id="notes" name="notes" rows={3} maxLength={2000} className="input" placeholder="Ej: Esta semana vienen fuertes los productos de hogar…" />
            </div>
            <button type="submit" className="btn btn-primary w-full">Crear tanda</button>
          </form>

          <div className="space-y-3">
            <h2 className="font-semibold">Tandas</h2>
            {drops.length === 0 ? (
              <EmptyState title="Aún no has creado tandas">Crea la primera con el formulario.</EmptyState>
            ) : (
              drops.map((d) => (
                <Link key={d.id} href={`/kit/ganadores/admin/${d.id}`} className="card flex items-center gap-3 p-4 transition hover:shadow-md">
                  {d.published ? <Eye className="size-5 shrink-0 text-emerald-600" /> : <EyeOff className="size-5 shrink-0 text-zinc-400" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{d.title}</p>
                    <p className="text-xs text-zinc-500">
                      {d.country} · {d.winning_products?.[0]?.count ?? 0} productos · creada {timeAgo(d.created_at)}
                    </p>
                  </div>
                  <span className={`chip ${d.published ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"}`}>{d.published ? "Publicada" : "Borrador"}</span>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
}
