/**
 * Importador de productos ganadores desde lo que el mentor copia o exporta de
 * DropKiller, Dropi o una hoja de cálculo. Reconoce las columnas por su nombre
 * (en español o inglés) y, si no hay encabezados, usa el formato corto:
 * Nombre | costo | precio | url proveedor.
 */

export type ImportedProduct = {
  name: string;
  image_url: string | null;
  category: string | null;
  supplier_cost: number | null;
  suggested_price: number | null;
  compare_price: number | null;
  units_sold: number | null;
  revenue: number | null;
  stock: number | null;
  active_ads: number | null;
  days_running: number | null;
  trend: "subiendo" | "estable" | "bajando" | null;
  supplier_url: string | null;
  reference_url: string | null;
};

type Field = Exclude<keyof ImportedProduct, never>;

/** Orden importa: los nombres más específicos van primero («precio proveedor» antes que «precio»). */
const ALIASES: [Field, string[]][] = [
  ["image_url", ["imagen", "image", "foto", "img", "thumbnail", "picture"]],
  ["supplier_url", ["link proveedor", "url proveedor", "enlace proveedor", "supplier url", "supplier link", "link dropi", "url dropi"]],
  ["reference_url", ["link", "url", "enlace", "tienda", "store", "dropkiller"]],
  ["supplier_cost", ["proveedor", "costo", "coste", "cost", "mayorista", "precio dropi", "wholesale", "precio compra"]],
  ["compare_price", ["tachado", "compare", "antes", "precio anterior"]],
  ["revenue", ["facturacion", "facturado", "revenue", "ingresos", "ventas totales $", "gmv"]],
  ["units_sold", ["unidades", "vendidos", "vendidas", "ventas", "sales", "units", "pedidos", "orders"]],
  ["suggested_price", ["precio venta", "precio sugerido", "pvp", "venta", "precio", "price"]],
  ["stock", ["stock", "inventario", "existencias"]],
  ["category", ["categoria", "category", "nicho"]],
  ["active_ads", ["anuncios", "ads", "creativos"]],
  ["days_running", ["dias", "days", "antiguedad"]],
  ["trend", ["tendencia", "trend"]],
  ["name", ["nombre", "producto", "name", "titulo", "title", "product"]],
];

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Divide una línea respetando comillas dobles (CSV). */
function splitLine(line: string, sep: string): string[] {
  if (sep !== ",") return line.split(sep).map((x) => x.trim());
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (c === "," && !q) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

function detectSep(lines: string[]): string {
  const head = lines.slice(0, 5).join("\n");
  for (const s of ["\t", "|", ";", ","]) if (head.includes(s)) return s;
  return "\t";
}

/** «$ 1.234.567», «1,234.50», «45.900 COP», «12k» → número. */
export function parseNumber(raw: string | null | undefined): number | null {
  if (!raw) return null;
  let s = raw.toLowerCase().replace(/[^\d.,km-]/g, "");
  if (!s || !/\d/.test(s)) return null;
  let mult = 1;
  if (s.endsWith("k")) {
    mult = 1000;
    s = s.slice(0, -1);
  } else if (s.endsWith("m")) {
    mult = 1_000_000;
    s = s.slice(0, -1);
  }
  s = s.replace(/[km-]/g, "");
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    // El separador que va último es el decimal.
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma >= 0) {
    s = /,\d{3}$/.test(s) && mult === 1 ? s.replace(/,/g, "") : s.replace(/,/g, ".");
  } else if (lastDot >= 0) {
    if (/\.\d{3}$/.test(s) && mult === 1) s = s.replace(/\./g, "");
  }
  const n = Number(s) * mult;
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

const url = (raw: string | undefined) => {
  const s = (raw ?? "").trim();
  return /^https?:\/\/\S+$/i.test(s) ? s.slice(0, 600) : null;
};

function trendOf(raw: string | undefined): ImportedProduct["trend"] {
  const s = norm(raw ?? "");
  if (!s) return null;
  if (/sub|up|crec|alza|\+/.test(s)) return "subiendo";
  if (/baj|down|cae|-/.test(s)) return "bajando";
  if (/estab|stable|igual/.test(s)) return "estable";
  return null;
}

function mapHeader(cells: string[]): (Field | null)[] | null {
  const used = new Set<Field>();
  const map = cells.map((cell) => {
    const h = norm(cell);
    if (!h) return null;
    for (const [field, aliases] of ALIASES) {
      if (used.has(field)) continue;
      if (aliases.some((a) => h.includes(a))) {
        used.add(field);
        return field;
      }
    }
    return null;
  });
  // Es un encabezado si reconoce el nombre y al menos otra columna, y no trae números sueltos.
  const looksHeader = used.has("name") && used.size >= 2 && !cells.some((c) => /^\s*[$]?\s*\d[\d.,\s]*$/.test(c));
  return looksHeader ? map : null;
}

function emptyProduct(name: string): ImportedProduct {
  return {
    name: name.slice(0, 120),
    image_url: null,
    category: null,
    supplier_cost: null,
    suggested_price: null,
    compare_price: null,
    units_sold: null,
    revenue: null,
    stock: null,
    active_ads: null,
    days_running: null,
    trend: null,
    supplier_url: null,
    reference_url: null,
  };
}

const int = (raw: string | undefined, max: number) => {
  const n = parseNumber(raw);
  return n === null ? null : Math.min(Math.round(n), max);
};

export function parseWinningImport(text: string, limit = 50): { products: ImportedProduct[]; withHeader: boolean; columns: Field[] } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return { products: [], withHeader: false, columns: [] };
  const sep = detectSep(lines);
  const header = mapHeader(splitLine(lines[0], sep));

  if (!header) {
    // Formato corto: Nombre | costo | precio | url proveedor
    const products = lines
      .map((l) => l.split(/\s*[|\t;]\s*/).map((x) => x.trim()))
      .filter((p) => p[0] && p[0].length >= 2)
      .slice(0, limit)
      .map((p) => ({ ...emptyProduct(p[0]), supplier_cost: parseNumber(p[1]), suggested_price: parseNumber(p[2]), supplier_url: url(p[3]) }));
    return { products, withHeader: false, columns: ["name", "supplier_cost", "suggested_price", "supplier_url"] };
  }

  const products: ImportedProduct[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitLine(line, sep);
    const get = (f: Field) => {
      const i = header.indexOf(f);
      return i >= 0 ? cells[i] : undefined;
    };
    const name = (get("name") ?? "").trim();
    if (name.length < 2) continue;
    products.push({
      ...emptyProduct(name),
      image_url: url(get("image_url")),
      category: get("category")?.trim().slice(0, 60) || null,
      supplier_cost: parseNumber(get("supplier_cost")),
      suggested_price: parseNumber(get("suggested_price")),
      compare_price: parseNumber(get("compare_price")),
      units_sold: int(get("units_sold"), 100_000_000),
      revenue: parseNumber(get("revenue")),
      stock: int(get("stock"), 100_000_000),
      active_ads: int(get("active_ads"), 1_000_000),
      days_running: int(get("days_running"), 10_000),
      trend: trendOf(get("trend")),
      supplier_url: url(get("supplier_url")),
      reference_url: url(get("reference_url")),
    });
    if (products.length >= limit) break;
  }
  return { products, withHeader: true, columns: header.filter((f): f is Field => Boolean(f)) };
}
