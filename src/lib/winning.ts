/** Productos ganadores de la semana: tipos y utilidades compartidas. */

export const WINNING_TOOL_NAME = "Productos ganadores";
export const WINNING_BUCKET = "winning-products";
export const TRENDS = [
  { id: "subiendo", label: "Subiendo", chip: "bg-emerald-50 text-emerald-700" },
  { id: "estable", label: "Estable", chip: "bg-zinc-100 text-zinc-700" },
  { id: "bajando", label: "Bajando", chip: "bg-amber-50 text-amber-800" },
] as const;

export type WinningStrategy = {
  puntaje: number;
  justificacion_puntaje: string;
  por_que_funciona: string;
  publico: string;
  angulos: { nombre: string; gancho: string; promesa: string }[];
  oferta_sugerida: string;
  precio_sugerido: number;
  margen: string;
  riesgos: string[];
  creativos_recomendados: string[];
  checklist_validacion: string[];
};

export type WinningDrop = {
  id: string;
  title: string;
  country: string;
  notes: string | null;
  published: boolean;
  published_at: string | null;
  created_at: string;
};

export type WinningProduct = {
  id: string;
  drop_id: string;
  position: number;
  name: string;
  image_path: string | null;
  image_url: string | null;
  category: string | null;
  country: string | null;
  supplier_cost: number | null;
  suggested_price: number | null;
  compare_price: number | null;
  est_sales: string | null;
  units_sold: number | null;
  revenue: number | null;
  stock: number | null;
  source: "manual" | "dropkiller" | "dropi" | "hoja";
  active_ads: number | null;
  days_running: number | null;
  trend: "subiendo" | "estable" | "bajando" | null;
  supplier_url: string | null;
  reference_url: string | null;
  mentor_notes: string | null;
  strategy: WinningStrategy | null;
  strategy_status: "none" | "procesando" | "listo" | "error";
  strategy_error: string | null;
  strategy_started_at: string | null;
  created_at: string;
};

const CURRENCY_BY_COUNTRY: Record<string, { code: string; decimals: number }> = {
  Colombia: { code: "COP", decimals: 0 },
  México: { code: "MXN", decimals: 0 },
  Ecuador: { code: "USD", decimals: 2 },
  Panamá: { code: "USD", decimals: 2 },
  Perú: { code: "PEN", decimals: 2 },
  Chile: { code: "CLP", decimals: 0 },
  Guatemala: { code: "GTQ", decimals: 2 },
  Paraguay: { code: "PYG", decimals: 0 },
  Argentina: { code: "ARS", decimals: 0 },
  España: { code: "EUR", decimals: 2 },
};

export function currencyOf(country: string | null | undefined) {
  return CURRENCY_BY_COUNTRY[country ?? ""] ?? CURRENCY_BY_COUNTRY.Colombia;
}

export function formatMoney(value: number | null | undefined, country: string | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  const c = currencyOf(country);
  return new Intl.NumberFormat("es", { style: "currency", currency: c.code, maximumFractionDigits: c.decimals, minimumFractionDigits: 0 }).format(Number(value));
}

/** Precio que se muestra: el sugerido por la IA si existe, si no el que puso el mentor. */
export function salePrice(p: Pick<WinningProduct, "suggested_price" | "strategy">) {
  const ai = Number(p.strategy?.precio_sugerido);
  if (p.suggested_price) return Number(p.suggested_price);
  return Number.isFinite(ai) && ai > 0 ? ai : null;
}

/** Cuántas veces cubre el precio al costo del proveedor (en COD se busca 3x o más). */
export function markup(p: Pick<WinningProduct, "suggested_price" | "supplier_cost" | "strategy">) {
  const price = salePrice(p);
  const cost = Number(p.supplier_cost);
  return price && cost > 0 ? price / cost : null;
}

export const isMissingTable = (error: { code?: string; message?: string } | null | undefined) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /winning_(drops|products)/.test(error.message ?? "")));

/** Estrategia «procesando» de hace más de 5 minutos: se considera fallida y se puede reintentar. */
export function isStale(p: Pick<WinningProduct, "strategy_status" | "strategy_started_at">) {
  return p.strategy_status === "procesando" && (!p.strategy_started_at || Date.now() - new Date(p.strategy_started_at).getTime() > 5 * 60 * 1000);
}
