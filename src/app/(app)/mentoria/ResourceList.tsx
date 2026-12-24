import { BookOpen, Download, ExternalLink, Pencil, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { requireKit } from "@/lib/auth";
import type { MentoringResource } from "@/lib/mentoria";
import { ConfirmButton } from "@/components/ConfirmButton";
import { CopyButton } from "@/components/CopyButton";
import { FormMessage } from "@/components/FormMessage";
import { Markdown } from "@/components/Markdown";
import { SubmitButton } from "@/components/SubmitButton";
import { deleteResource, saveResource } from "./actions";
import { getStudents } from "./students";

const COPY = {
  recurso: {
    title: "Recursos",
    description: "Plantillas, documentos, hojas de cálculo y guías de la mentoría.",
    empty: "Aún no hay recursos. Tu mentor los irá subiendo aquí.",
    icon: BookOpen,
    path: "/mentoria/recursos",
  },
  skill: {
    title: "Skills de Claude",
    description: "Habilidades listas para cargar en Claude: hacen el trabajo de la mentoría con tu método, en segundos.",
    empty: "Aún no hay skills. Tu mentor las irá subiendo aquí.",
    icon: Sparkles,
    path: "/mentoria/skills",
  },
  kit: {
    title: "Recursos de la academia",
    description: "Plantillas, guías, hojas de cálculo y material para avanzar en tu plan de 90 días.",
    empty: "Aún no hay recursos. Muy pronto los verás aquí.",
    icon: BookOpen,
    path: "/kit/recursos",
  },
} as const;

export async function ResourceList({ kind, editId, saved }: { kind: "recurso" | "skill" | "kit"; editId?: string; saved?: boolean }) {
  const { supabase, isStaff } = await requireKit();
  const copy = COPY[kind];
  const [{ data, error }, students] = await Promise.all([
    supabase.from("mentoring_resources").select("*").eq("kind", kind).order("position").order("created_at"),
    isStaff && kind !== "kit" ? getStudents() : Promise.resolve([]),
  ]);
  const items = (data ?? []) as MentoringResource[];
  const editing = items.find((r) => r.id === editId);
  const groups = new Map<string, MentoringResource[]>();
  for (const r of items) groups.set(r.category || "General", [...(groups.get(r.category || "General") ?? []), r]);
  const studentName = (id: string | null) => students.find((s) => s.id === id)?.full_name;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-zinc-900">
          <copy.icon className="size-6 text-indigo-600" /> {copy.title}
        </h1>
        <p className="text-sm text-zinc-500">{copy.description}</p>
      </div>
      {error && <FormMessage error={error.message} />}
      {saved && <FormMessage success="Guardado." />}

      {kind === "skill" && (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 text-sm text-indigo-950">
          <p className="font-bold">Cómo instalar una skill en Claude</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Descarga el archivo .zip de la skill (botón «Descargar»).</li>
            <li>En claude.ai abre <strong>Ajustes → Capacidades → Skills</strong> y pulsa <strong>Subir skill</strong>.</li>
            <li>Actívala y pídele a Claude la tarea: la skill se usa sola cuando aplica.</li>
          </ol>
          <p className="mt-2 text-indigo-800">¿No puedes subir archivos? Copia las instrucciones y pégalas al inicio de tu chat o en un Proyecto de Claude.</p>
        </div>
      )}

      {isStaff && (
        <details className="card p-5" open={Boolean(editing)}>
          <summary className="flex cursor-pointer items-center gap-2 font-semibold text-zinc-900">
            {editing ? <Pencil className="size-4" /> : <Plus className="size-4" />} {editing ? `Editar: ${editing.title}` : `Agregar ${kind === "skill" ? "skill" : "recurso"}`}
          </summary>
          <form action={saveResource} className="mt-4 grid gap-4 sm:grid-cols-2" key={editing?.id ?? "nuevo"}>
            <input type="hidden" name="kind" value={kind} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div>
              <label className="label">Título</label>
              <input name="title" required defaultValue={editing?.title} className="input" placeholder={kind === "skill" ? "Ej: Generador de hooks COD" : "Ej: Plantilla de costos"} />
            </div>
            <div>
              <label className="label">Categoría</label>
              <input name="category" defaultValue={editing?.category ?? ""} className="input" placeholder="Ej: Creativos, Finanzas, Tienda" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Descripción</label>
              <input name="description" defaultValue={editing?.description ?? ""} className="input" placeholder="Para qué sirve, en una frase" />
            </div>
            <div>
              <label className="label">{kind === "skill" ? "Enlace de descarga del .zip (Drive)" : "Enlace (Drive, Notion, Sheets…)"}</label>
              <input name="url" type="url" defaultValue={editing?.url ?? ""} className="input" placeholder="https://drive.google.com/…" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className={kind === "kit" ? "hidden" : ""}>
                <label className="label">Solo para</label>
                <select name="student_id" defaultValue={editing?.student_id ?? ""} className="input">
                  <option value="">Todos los alumnos</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.email}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Orden</label>
                <input name="position" type="number" defaultValue={editing?.position ?? 0} className="input" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label">{kind === "skill" ? "Instrucciones de la skill (SKILL.md)" : "Contenido (opcional)"}</label>
              <textarea name="content" rows={6} defaultValue={editing?.content ?? ""} className="input font-mono text-xs" placeholder={kind === "skill" ? "---\nname: hooks-cod\ndescription: …\n---\n\n# Instrucciones…" : "Texto en formato Markdown"} />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <SubmitButton>Guardar</SubmitButton>
              {editing && <Link href={copy.path} className="btn btn-ghost">Cancelar</Link>}
            </div>
          </form>
        </details>
      )}

      {items.length === 0 ? (
        <div className="card px-6 py-14 text-center text-sm text-zinc-500">{copy.empty}</div>
      ) : (
        [...groups].map(([category, list]) => (
          <section key={category}>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-500">{category}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {list.map((r) => (
                <article key={r.id} className="card flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                      <copy.icon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-zinc-900">{r.title}</h3>
                      {r.description && <p className="text-sm text-zinc-600">{r.description}</p>}
                      {isStaff && r.student_id && <p className="mt-1 text-xs text-amber-700">Solo para {studentName(r.student_id) ?? "un alumno"}</p>}
                    </div>
                  </div>
                  {r.content && kind !== "skill" && <Markdown className="mt-3 text-sm">{r.content}</Markdown>}
                  {r.content && kind === "skill" && (
                    <details className="mt-3 rounded-xl bg-zinc-50 p-3">
                      <summary className="cursor-pointer text-sm font-medium text-zinc-700">Ver instrucciones</summary>
                      <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap text-xs text-zinc-700">{r.content}</pre>
                    </details>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2 pt-1">
                    {r.url && (
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary text-sm">
                        {kind === "skill" ? <><Download className="size-4" /> Descargar</> : <><ExternalLink className="size-4" /> Abrir</>}
                      </a>
                    )}
                    {r.content && kind === "skill" && <CopyButton text={r.content} label="Copiar instrucciones" />}
                    {isStaff && (
                      <>
                        <Link href={`${copy.path}?editar=${r.id}`} className="btn btn-ghost text-sm">Editar</Link>
                        <form action={deleteResource}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="kind" value={kind} />
                          <ConfirmButton message="¿Borrar?" className="btn btn-ghost text-sm text-red-600">Borrar</ConfirmButton>
                        </form>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
