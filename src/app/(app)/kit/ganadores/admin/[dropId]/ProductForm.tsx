import { COUNTRIES } from "@/lib/kit";
import { TRENDS, type WinningProduct } from "@/lib/winning";
import { SubmitButton } from "@/components/SubmitButton";
import { saveProduct } from "../actions";
import { ProductPhoto } from "../AdminClient";

/** Formulario compacto de un producto (nuevo o existente). */
export function ProductForm({ dropId, product, submitLabel }: { dropId: string; product?: WinningProduct; submitLabel: string }) {
  const p = product;
  const v = (x: number | string | null | undefined) => (x === null || x === undefined ? "" : String(x));
  return (
    <form action={saveProduct} className="space-y-3">
      <input type="hidden" name="drop_id" value={dropId} />
      {p && <input type="hidden" name="id" value={p.id} />}
      <ProductPhoto dropId={dropId} defaultUrl={p?.image_url} defaultPath={p?.image_path} />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_5rem]">
        <div>
          <label className="label">Nombre del producto</label>
          <input name="name" required minLength={2} maxLength={120} defaultValue={p?.name} className="input" placeholder="Ej: Masajeador de cuello" />
        </div>
        <div>
          <label className="label">Orden</label>
          <input name="position" type="number" min={0} max={999} defaultValue={v(p?.position)} className="input" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Costo proveedor</label>
          <input name="supplier_cost" inputMode="decimal" defaultValue={v(p?.supplier_cost)} className="input" placeholder="25000" />
        </div>
        <div>
          <label className="label">Precio de venta</label>
          <input name="suggested_price" inputMode="decimal" defaultValue={v(p?.suggested_price)} className="input" placeholder="89900" />
        </div>
        <div>
          <label className="label">Precio tachado</label>
          <input name="compare_price" inputMode="decimal" defaultValue={v(p?.compare_price)} className="input" placeholder="139900" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Categoría</label>
          <input name="category" maxLength={60} defaultValue={v(p?.category)} className="input" placeholder="Hogar, belleza…" />
        </div>
        <div>
          <label className="label">País</label>
          <select name="country" defaultValue={v(p?.country)} className="input">
            <option value="">El de la tanda</option>
            {COUNTRIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Tendencia</label>
          <select name="trend" defaultValue={v(p?.trend)} className="input">
            <option value="">Sin dato</option>
            {TRENDS.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Ventas estimadas</label>
          <input name="est_sales" maxLength={80} defaultValue={v(p?.est_sales)} className="input" placeholder="120 ventas/día" />
        </div>
        <div>
          <label className="label">Anuncios activos</label>
          <input name="active_ads" inputMode="numeric" defaultValue={v(p?.active_ads)} className="input" placeholder="35" />
        </div>
        <div>
          <label className="label">Días pautándose</label>
          <input name="days_running" inputMode="numeric" defaultValue={v(p?.days_running)} className="input" placeholder="21" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Enlace del proveedor (Dropi)</label>
          <input name="supplier_url" type="url" defaultValue={v(p?.supplier_url)} className="input" placeholder="https://…" />
        </div>
        <div>
          <label className="label">Anuncio de referencia</label>
          <input name="reference_url" type="url" defaultValue={v(p?.reference_url)} className="input" placeholder="https://…" />
        </div>
      </div>
      <div>
        <label className="label">Tus notas para los alumnos</label>
        <textarea name="mentor_notes" rows={2} maxLength={3000} defaultValue={v(p?.mentor_notes)} className="input" placeholder="Por qué lo elegiste, qué ángulo probarías, cuidado con…" />
      </div>
      <SubmitButton className="btn-primary btn-sm" pendingText="Guardando…">{submitLabel}</SubmitButton>
    </form>
  );
}
