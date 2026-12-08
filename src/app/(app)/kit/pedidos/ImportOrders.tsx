"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileSpreadsheet, Loader2, ShieldCheck, Upload } from "lucide-react";
import { COUNTRIES } from "@/lib/kit";
import {
  detectColumns,
  FIELDS,
  parseCsv,
  parseXlsx,
  rowsToOrders,
  splitHeader,
  STATUS_GROUPS,
  STATUS_LABEL,
  type Contact,
  type FieldKey,
  type Mapping,
} from "@/lib/orders";
import { cn } from "@/lib/utils";
import { FormMessage } from "@/components/FormMessage";
import { finishImport, saveOrders } from "./actions";

const MAPPING_KEY = "pedidos-columnas-v1";
const BATCH = 500;

async function readText(file: File) {
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(buf);
  // Excel en español suele guardar el CSV en Windows-1252: si salen caracteres raros, se vuelve a leer así.
  return utf8.includes("�") ? new TextDecoder("windows-1252").decode(buf) : utf8;
}

function loadSavedMapping(headers: string[]): Mapping {
  try {
    const saved = JSON.parse(window.localStorage.getItem(MAPPING_KEY) ?? "{}") as Partial<Record<FieldKey, string>>;
    const out: Mapping = {};
    for (const [k, name] of Object.entries(saved)) {
      const i = headers.indexOf(name as string);
      if (i >= 0) out[k as FieldKey] = i;
    }
    return out;
  } catch {
    return {};
  }
}

export function ImportOrders({
  country,
  setCountry,
  onContacts,
  hasOrders,
}: {
  country: string;
  setCountry: (c: string) => void;
  onContacts: (c: Record<string, Contact>) => void;
  hasOrders: boolean;
}) {
  const router = useRouter();
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [body, setBody] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Mapping>({});
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [open, setOpen] = useState(!hasOrders);

  const preview = useMemo(() => (headers.length && mapping.status !== undefined ? rowsToOrders(body, mapping, country) : null), [headers, body, mapping, country]);

  async function onFile(file: File | undefined) {
    setError("");
    setDone("");
    if (!file) return;
    setReading(true);
    try {
      const name = file.name.toLowerCase();
      let rows: string[][];
      if (name.endsWith(".xlsx")) rows = await parseXlsx(await file.arrayBuffer());
      else if (name.endsWith(".xls")) throw new Error("Ese Excel es de un formato viejo (.xls). Ábrelo y guárdalo como .xlsx o CSV.");
      else rows = parseCsv(await readText(file));
      const { headers: h, body: b } = splitHeader(rows);
      if (h.length < 3 || b.length === 0) throw new Error("No encontramos pedidos en el archivo. Revisa que sea el reporte de pedidos.");
      setHeaders(h);
      setBody(b);
      setMapping({ ...detectColumns(h), ...loadSavedMapping(h) });
      setFileName(file.name);
    } catch (e) {
      setError((e as Error).message || "No pudimos leer el archivo.");
      setHeaders([]);
    } finally {
      setReading(false);
    }
  }

  async function save() {
    if (!preview) return;
    setSaving(true);
    setError("");
    try {
      // Recordar las columnas elegidas para la próxima vez.
      const named: Partial<Record<FieldKey, string>> = {};
      for (const [k, i] of Object.entries(mapping)) if (i !== undefined) named[k as FieldKey] = headers[i];
      window.localStorage.setItem(MAPPING_KEY, JSON.stringify(named));
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
    const { orders, contacts } = preview;
    let saved = 0;
    for (let i = 0; i < orders.length; i += BATCH) {
      const res = await saveOrders(orders.slice(i, i + BATCH));
      if (res.error) {
        setError(res.error);
        setSaving(false);
        return;
      }
      saved += res.saved;
      setProgress(Math.round(((i + BATCH) / orders.length) * 100));
    }
    onContacts(contacts);
    await finishImport();
    router.refresh();
    setSaving(false);
    setProgress(0);
    setHeaders([]);
    setBody([]);
    setDone(`Listo: guardamos ${saved} pedidos. Si ya los habías subido, se actualizaron sin duplicarse.`);
    setOpen(false);
  }

  const counts = preview ? STATUS_GROUPS.map((g) => [g, preview.orders.filter((o) => o.status_group === g).length] as const) : [];

  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <FileSpreadsheet className="size-5" />
          </span>
          <div>
            <h2 className="font-semibold">Subir reporte de pedidos</h2>
            <p className="text-sm text-zinc-500">CSV o Excel (.xlsx) exportado de Dropi. Súbelo cada día o cada semana: no se duplica.</p>
          </div>
        </div>
        {hasOrders && !open && (
          <button type="button" onClick={() => setOpen(true)} className="btn btn-primary btn-sm">
            <Upload className="size-4" /> Subir reporte nuevo
          </button>
        )}
      </div>

      {done && (
        <div className="mt-4">
          <FormMessage success={done} />
        </div>
      )}

      {open && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 p-6 text-center transition hover:border-brand">
              {reading ? <Loader2 className="size-7 animate-spin text-brand" /> : <Upload className="size-7 text-zinc-400" />}
              <span className="text-sm font-semibold">{fileName || "Elige el archivo del reporte"}</span>
              <span className="text-xs text-zinc-500">En Dropi: entra a tus pedidos, filtra por fechas y descarga el reporte en Excel.</span>
              <input type="file" accept=".csv,.xlsx,.txt,text/csv" className="sr-only" disabled={reading || saving} onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            <div>
              <label className="label" htmlFor="pedidos-pais">País de los pedidos</label>
              <select id="pedidos-pais" value={country} onChange={(e) => setCountry(e.target.value)} className="input">
                {COUNTRIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <p className="mt-3 flex gap-1.5 text-xs text-zinc-500">
                <ShieldCheck className="size-4 shrink-0 text-emerald-600" />
                Los nombres, teléfonos y direcciones de tus clientes no se guardan: se quedan solo en este navegador.
              </p>
            </div>
          </div>

          {headers.length > 0 && (
            <div className="space-y-4 rounded-xl border border-zinc-200 p-4">
              <div>
                <h3 className="font-semibold">Revisa las columnas</h3>
                <p className="text-sm text-zinc-500">
                  Encontramos {body.length} filas. Revisa que cada dato apunte a la columna correcta de tu reporte; lo recordamos para la próxima vez.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {FIELDS.map((f) => (
                  <div key={f.key}>
                    <label className="label" htmlFor={`col-${f.key}`}>
                      {f.label}
                      {f.key === "status" && <span className="text-red-600"> *</span>}
                      {f.personal && <span className="ml-1 text-xs font-normal text-zinc-400">(solo en tu navegador)</span>}
                    </label>
                    <select
                      id={`col-${f.key}`}
                      value={mapping[f.key] ?? ""}
                      onChange={(e) =>
                        setMapping((m) => {
                          const next = { ...m };
                          if (e.target.value === "") delete next[f.key];
                          else next[f.key] = Number(e.target.value);
                          return next;
                        })
                      }
                      className={cn("input py-1.5", mapping[f.key] === undefined && "text-zinc-400")}
                    >
                      <option value="">— No está en mi reporte —</option>
                      {headers.map((h, i) => (
                        <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {preview ? (
                <div className="flex flex-wrap gap-2 text-sm">
                  {counts.map(([g, n]) => (
                    <span key={g} className="chip bg-zinc-100 text-zinc-700">
                      {STATUS_LABEL[g]}: <strong>{n}</strong>
                    </span>
                  ))}
                  {preview.skipped > 0 && <span className="chip bg-amber-50 text-amber-800">Sin estado (se omiten): {preview.skipped}</span>}
                </div>
              ) : (
                <FormMessage error="Elige la columna del estado del pedido para continuar." />
              )}

              <FormMessage error={error} />
              <button type="button" disabled={!preview || preview.orders.length === 0 || saving} onClick={save} className="btn btn-primary w-full sm:w-auto">
                {saving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                {saving ? `Guardando… ${Math.min(progress, 100)}%` : `Guardar ${preview?.orders.length ?? 0} pedidos`}
              </button>
            </div>
          )}
          {!headers.length && <FormMessage error={error} />}
        </div>
      )}
    </section>
  );
}
