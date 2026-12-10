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

/** Un anuncio real que está vendiendo el producto (datos de DropKiller). */
export type WinningAd = {
  source: "META" | "TIKTOK";
  external_id: string;
  image: string | null;
  video: string | null;
  days: number;
  advertiser: string;
  title: string;
  cta?: string | null;
  /** Dominio de la tienda a la que lleva el anuncio. */
  landing?: string | null;
  /** Fecha en que empezó a pautarse (YYYY-MM-DD). */
  start?: string | null;
  status?: "active" | "inactive";
};

/** Ventas de un día (historial de DropKiller). */
export type SalesPoint = { d: string; u: number };

const AD_CDN = "https://cdndropkiller.com/";
export const adMedia = (path: string | null) => (path ? (path.startsWith("http") ? path : AD_CDN + path) : null);
export const adLibraryUrl = (ad: WinningAd) =>
  ad.source === "TIKTOK" ? null : `https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=ALL&id=${ad.external_id}`;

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
  /** Ventas de los últimos 7 días. */
  units_sold: number | null;
  /** Ventas de los últimos 30 días. */
  sold_30d: number | null;
  dropi_id: string | null;
  provider_name: string | null;
  provider_verified: boolean;
  winning_ads: WinningAd[] | null;
  /** Facturación de los últimos 7 días. */
  revenue: number | null;
  billing_30d: number | null;
  total_sold: number | null;
  first_seen: string | null;
  sales_history: SalesPoint[] | null;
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

export const compactNumber = (n: number) => new Intl.NumberFormat("es", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** Fecha corta en español: «9 dic». */
export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("es", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso));

const ISO: Record<string, string> = { Colombia: "CO", México: "MX", Ecuador: "EC", Panamá: "PA", Perú: "PE", Chile: "CL", Guatemala: "GT", Paraguay: "PY", Argentina: "AR", España: "ES" };

/** Búsqueda en vivo en la biblioteca de anuncios de Meta (gratis, siempre actualizada). */
export function metaSearchUrl(name: string, country: string | null | undefined) {
  const q = encodeURIComponent(name.replace(/\s*[·|+].*$/, "").trim());
  return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${ISO[country ?? ""] ?? "ALL"}&q=${q}&search_type=keyword_unordered&media_type=all`;
}
