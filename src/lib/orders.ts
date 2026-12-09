/**
 * Centro de pedidos: lectura del reporte de Dropi (CSV o Excel), detección de columnas,
 * normalización de estados y cálculos de utilidad real y efectividad.
 * Todo es lógica pura: no toca la base de datos.
 */

export type StatusGroup = "entregado" | "devuelto" | "cancelado" | "en_camino" | "novedad";
export const STATUS_GROUPS: StatusGroup[] = ["entregado", "devuelto", "cancelado", "en_camino", "novedad"];

export type FieldKey =
  | "id"
  | "date"
  | "name"
  | "phone"
  | "address"
  | "department"
  | "city"
  | "status"
  | "carrier"
  | "guide"
  | "product"
  | "quantity"
  | "total"
  | "productCost"
  | "ship"
  | "returnCost"
  | "novelty";

type FieldDef = {
  key: FieldKey;
  label: string;
  /** Nombres de columna conocidos, ya normalizados (minúsculas, sin tildes). */
  aliases: string[];
  /** Si la columna contiene alguna de estas palabras, no es este campo. */
  exclude?: string[];
  required?: boolean;
  /** Dato personal: solo se queda en el navegador. */
  personal?: boolean;
};

export const FIELDS: FieldDef[] = [
  { key: "id", label: "ID del pedido", aliases: ["id", "id orden", "id de la orden", "id pedido", "numero de orden", "numero de pedido", "orden", "pedido", "order id"], exclude: ["guia", "producto", "tienda", "cliente"] },
  { key: "date", label: "Fecha", aliases: ["fecha", "fecha de creacion", "fecha creacion", "fecha de la orden", "fecha pedido", "fecha de pedido", "created at"], exclude: ["entrega", "novedad", "actualiz"] },
  { key: "status", label: "Estado", aliases: ["estatus", "estado", "status", "estado del pedido", "estado de la orden", "estatus orden"], required: true },
  { key: "city", label: "Ciudad", aliases: ["ciudad destino", "ciudad", "ciudad de destino", "municipio", "ciudad cliente"] },
  { key: "department", label: "Departamento / estado", aliases: ["departamento destino", "departamento", "departamento de destino", "provincia", "region"] },
  { key: "carrier", label: "Transportadora", aliases: ["transportadora", "transportista", "empresa de transporte", "carrier", "paqueteria"] },
  { key: "product", label: "Producto", aliases: ["producto", "productos", "nombre producto", "nombre del producto", "producto(s)"], exclude: ["id", "precio", "valor", "costo", "cantidad", "proveedor x"] },
  { key: "quantity", label: "Cantidad", aliases: ["cantidad", "unidades", "cantidad productos", "cant"], exclude: ["precio", "valor"] },
  { key: "total", label: "Total cobrado al cliente", aliases: ["total de la orden", "total orden", "valor total", "total", "valor de compra", "valor a recaudar", "valor recaudo", "valor facturado", "precio de venta", "total a recaudar"], exclude: ["proveedor", "flete", "ganancia", "comision", "productos"] },
  { key: "productCost", label: "Costo del producto (proveedor)", aliases: ["precio proveedor x cantidad", "total proveedor", "precio proveedor", "costo producto", "costo del producto", "valor proveedor", "costo proveedor"] },
  { key: "ship", label: "Flete de envío", aliases: ["precio flete", "flete", "valor flete", "costo flete", "costo de envio", "valor envio", "costo envio"], exclude: ["devolucion", "retorno"] },
  { key: "returnCost", label: "Costo de devolución", aliases: ["costo devolucion flete", "flete devolucion", "costo de devolucion", "valor devolucion", "costo devolucion", "flete de devolucion"] },
  { key: "novelty", label: "Novedad", aliases: ["novedad", "novedades", "detalle novedad", "descripcion novedad", "ultima novedad"], exclude: ["fecha", "solucion"] },
  { key: "guide", label: "Número de guía", aliases: ["numero guia", "numero de guia", "guia", "no guia", "tracking", "guia transportadora"], exclude: ["fecha", "estado"], personal: true },
  { key: "name", label: "Nombre del cliente", aliases: ["nombre cliente", "nombre del cliente", "cliente", "nombre", "nombres", "nombre completo"], exclude: ["producto", "tienda", "transportadora", "vendedor"], personal: true },
  { key: "phone", label: "Teléfono", aliases: ["telefono", "celular", "telefono cliente", "numero de telefono", "whatsapp", "movil", "telefono del cliente"], personal: true },
  { key: "address", label: "Dirección", aliases: ["direccion", "direccion de entrega", "direccion cliente", "direccion destino"], personal: true },
];

export type Mapping = Partial<Record<FieldKey, number>>;

export function normalizeText(s: string) {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[_\-.:#]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Detecta qué columna corresponde a cada campo. Primero coincidencias exactas, luego parciales. */
export function detectColumns(headers: string[]): Mapping {
  const norm = headers.map(normalizeText);
  const used = new Set<number>();
  const mapping: Mapping = {};
  for (const pass of ["exact", "partial"] as const) {
    for (const f of FIELDS) {
      if (mapping[f.key] !== undefined) continue;
      let best = -1;
      let bestScore = 0;
      norm.forEach((h, i) => {
        if (used.has(i) || !h) return;
        if (f.exclude?.some((x) => h.includes(x))) return;
        for (const a of f.aliases) {
          let score = 0;
          if (pass === "exact" && h === a) score = 1000 + a.length;
          else if (pass === "partial" && a.length >= 4 && (h.includes(a) || (h.length >= 5 && a.includes(h)))) score = a.length;
          if (score > bestScore) {
            bestScore = score;
            best = i;
          }
        }
      });
      if (best >= 0) {
        mapping[f.key] = best;
        used.add(best);
      }
    }
  }
  return mapping;
}

/* ------------------------------------------------------------- lectura */

/** CSV con separador «,» o «;», comillas y saltos de línea dentro de comillas. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : firstLine.includes("\t") && !firstLine.includes(",") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const colIndex = (ref: string) => {
  const letters = ref.replace(/[^A-Z]/gi, "").toUpperCase();
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

/** Excel (.xlsx): descomprime con fflate y lee la primera hoja con DOMParser (solo navegador). */
export async function parseXlsx(buffer: ArrayBuffer): Promise<string[][]> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const files = unzipSync(new Uint8Array(buffer));
  const parser = new DOMParser();
  const xml = (path: string) => (files[path] ? parser.parseFromString(strFromU8(files[path]), "application/xml") : null);

  const shared: string[] = [];
  const sst = xml("xl/sharedStrings.xml");
  if (sst) {
    for (const si of Array.from(sst.getElementsByTagName("si"))) {
      shared.push(Array.from(si.getElementsByTagName("t")).map((t) => t.textContent ?? "").join(""));
    }
  }

  // Primera hoja según el libro; si no se puede leer, la primera que exista.
  let sheetPath = "";
  const wb = xml("xl/workbook.xml");
  const rels = xml("xl/_rels/workbook.xml.rels");
  const firstSheet = wb?.getElementsByTagName("sheet")[0];
  const rid = firstSheet?.getAttribute("r:id") ?? firstSheet?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  if (rid && rels) {
    const rel = Array.from(rels.getElementsByTagName("Relationship")).find((r) => r.getAttribute("Id") === rid);
    const target = rel?.getAttribute("Target") ?? "";
    if (target) sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
  }
  if (!files[sheetPath]) {
    sheetPath = Object.keys(files).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.replace(/\D/g, "")) - parseInt(b.replace(/\D/g, "")))[0] ?? "";
  }
  const sheet = xml(sheetPath);
  if (!sheet) throw new Error("No encontramos ninguna hoja en el archivo de Excel.");

  const rows: string[][] = [];
  for (const r of Array.from(sheet.getElementsByTagName("row"))) {
    const row: string[] = [];
    let next = 0;
    for (const c of Array.from(r.getElementsByTagName("c"))) {
      const ref = c.getAttribute("r");
      const idx = ref ? colIndex(ref) : next;
      next = idx + 1;
      const type = c.getAttribute("t");
      let value = "";
      if (type === "inlineStr") value = Array.from(c.getElementsByTagName("t")).map((t) => t.textContent ?? "").join("");
      else {
        const v = c.getElementsByTagName("v")[0]?.textContent ?? "";
        value = type === "s" ? (shared[Number(v)] ?? "") : v;
      }
      row[idx] = value;
    }
    for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = "";
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => (c ?? "").trim() !== ""));
}

/** La fila de títulos: la primera con 3 o más celdas con texto que no sean números. */
export function splitHeader(rows: string[][]) {
  const idx = rows.findIndex((r) => r.filter((c) => c && c.trim() && !/^[\d.,$\s-]+$/.test(c)).length >= 3);
  const h = idx >= 0 ? idx : 0;
  return { headers: (rows[h] ?? []).map((c) => (c ?? "").trim()), body: rows.slice(h + 1) };
}

/** «$ 89.900», «89900.00», «89,900», «1.234,56» → número. */
export function parseMoney(raw: string | undefined): number {
  if (!raw) return 0;
  let s = String(raw).replace(/[^\d.,-]/g, "");
  if (!s) return 0;
  const dots = (s.match(/\./g) ?? []).length;
  const commas = (s.match(/,/g) ?? []).length;
  if (dots && commas) {
    // El último separador es el decimal.
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (dots > 1 || (dots === 1 && /\.\d{3}$/.test(s) && !/^0\./.test(s))) {
    s = s.replace(/\./g, "");
  } else if (commas > 1 || (commas === 1 && /,\d{3}$/.test(s))) {
    s = s.replace(/,/g, "");
  } else if (commas === 1) {
    s = s.replace(",", ".");
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.abs(n) : 0;
}

/** Fechas «DD-MM-YYYY», «DD/MM/YYYY HH:mm», «YYYY-MM-DD» o número de Excel → «YYYY-MM-DD». */
export function parseDate(raw: string | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  const iso = (y: number, m: number, d: number) =>
    y > 1990 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (m) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    // En LATAM el día va primero; si el «mes» pasa de 12, viene al revés.
    return +m[2] > 12 ? iso(y, +m[1], +m[2]) : iso(y, +m[2], +m[1]);
  }
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(Math.round((parseFloat(s) - 25569) * 86400 * 1000));
    return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  return null;
}

/** Agrupa el estado de Dropi (o de otra plataforma) en 5 grupos. */
export function normalizeStatus(raw: string, novelty = ""): StatusGroup {
  const s = normalizeText(raw);
  if (/(cancel|anulad|no confirm|sin confirmar|duplicad)/.test(s)) return "cancelado";
  if (/(devol|devuelt|rechaz|retorn|regres)/.test(s)) return "devuelto";
  if (/novedad|incidencia|problema/.test(s)) return "novedad";
  if (/entregad/.test(s) && !/transportadora|a transport|en ruta/.test(s)) return "entregado";
  if (/^(pagad|recaudad|finalizad|completad)/.test(s)) return "entregado";
  if (normalizeText(novelty)) return "novedad";
  return "en_camino";
}

export const STATUS_LABEL: Record<StatusGroup, string> = {
  entregado: "Entregado",
  devuelto: "Devuelto",
  cancelado: "Cancelado",
  en_camino: "En camino",
  novedad: "Con novedad",
};

/* ------------------------------------------------------------- filas */

/** Fila que se guarda en la base: sin datos personales. */
export type OrderRow = {
  external_id: string;
  country: string;
  order_date: string | null;
  status_group: StatusGroup;
  status_raw: string | null;
  department: string | null;
  city: string | null;
  carrier: string | null;
  product: string | null;
  quantity: number | null;
  total: number;
  product_cost: number;
  ship_cost: number;
  return_cost: number;
  has_novelty: boolean;
};

/** Datos de contacto: solo viven en el navegador. */
export type Contact = { name: string; phone: string; guide: string; city: string; product: string; status: StatusGroup; novelty: string; date: string | null };

function hash(s: string) {
  let h1 = 0x811c9dc5;
  let h2 = 5381;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2, 33) ^ c;
  }
  return `h${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}

const cut = (s: string | undefined, max: number) => {
  const t = (s ?? "").trim().replace(/\s+/g, " ");
  return t ? t.slice(0, max) : null;
};

/** Nombre bonito de ciudad o transportadora: «BOGOTA D.C» → «Bogota D.C». */
export function prettyName(s: string | null) {
  if (!s) return "";
  return s
    .toLowerCase()
    .replace(/(^|[\s(/-])([a-záéíóúñ])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

export function rowsToOrders(body: string[][], mapping: Mapping, country: string) {
  const get = (r: string[], k: FieldKey) => (mapping[k] === undefined ? "" : (r[mapping[k]!] ?? "").toString().trim());
  const orders: OrderRow[] = [];
  const contacts: Record<string, Contact> = {};
  const byId = new Map<string, OrderRow>();
  let skipped = 0;
  for (const r of body) {
    const status = get(r, "status");
    if (!status) {
      skipped++;
      continue;
    }
    const novelty = get(r, "novelty");
    const group = normalizeStatus(status, novelty);
    const date = parseDate(get(r, "date"));
    const product = cut(get(r, "product"), 200);
    const total = parseMoney(get(r, "total"));
    const guide = get(r, "guide");
    const rawId = cut(get(r, "id"), 120);
    let id = rawId ?? hash([date, guide, product, total, get(r, "phone")].join("|"));
    if (byId.has(id)) {
      // Pedidos con varios productos vienen en varias filas: se suman al mismo pedido.
      const prev = byId.get(id);
      if (prev && rawId) {
        prev.product_cost += parseMoney(get(r, "productCost"));
        prev.quantity = (prev.quantity ?? 0) + (parseInt(get(r, "quantity")) || 0);
        continue;
      }
      id = `${id}-${orders.length}`;
    }
    const qty = parseInt(get(r, "quantity").replace(/\D/g, ""), 10);
    orders.push({
      external_id: id,
      country,
      order_date: date,
      status_group: group,
      status_raw: cut(status, 120),
      department: cut(get(r, "department"), 80),
      city: cut(get(r, "city"), 80),
      carrier: cut(get(r, "carrier"), 80),
      product,
      quantity: Number.isFinite(qty) ? Math.min(qty, 100000) : null,
      total,
      product_cost: parseMoney(get(r, "productCost")),
      ship_cost: parseMoney(get(r, "ship")),
      return_cost: parseMoney(get(r, "returnCost")),
      has_novelty: Boolean(normalizeText(novelty)) || group === "novedad",
    });
    byId.set(id, orders[orders.length - 1]);
    const phone = get(r, "phone");
    if (phone || get(r, "name")) {
      contacts[id] = {
        name: get(r, "name"),
        phone,
        guide,
        city: get(r, "city"),
        product: product ?? "",
        status: group,
        novelty,
        date,
      };
    }
  }
  return { orders, contacts, skipped };
}

/* ------------------------------------------------------------- cálculos */

export type Totals = ReturnType<typeof summarize>;

/** Utilidad real con los costos reales de cada pedido. Misma lógica que la calculadora «Utilidad real». */
export function summarize(orders: OrderRow[], adSpend: number) {
  const count = (g: StatusGroup) => orders.filter((o) => o.status_group === g).length;
  const generated = orders.length;
  const cancelled = count("cancelado");
  const delivered = count("entregado");
  const returned = count("devuelto");
  const novelty = count("novedad");
  const inTransit = count("en_camino");
  const pending = novelty + inTransit;
  const shipped = generated - cancelled;

  const sum = (g: StatusGroup, f: (o: OrderRow) => number) => orders.filter((o) => o.status_group === g).reduce((s, o) => s + f(o), 0);
  const revenue = sum("entregado", (o) => o.total);
  const productCost = sum("entregado", (o) => o.product_cost);
  const shipping = sum("entregado", (o) => o.ship_cost);
  // Si el reporte no trae costo de devolución, se toma el flete (lo normal es pagar el flete de la devolución).
  const returns = sum("devuelto", (o) => o.return_cost || o.ship_cost);
  const beforeAds = revenue - productCost - shipping - returns;
  const profit = beforeAds - adSpend;

  const finalized = delivered + returned;
  const deliveryRate = finalized > 0 ? delivered / finalized : NaN;
  const netPerDelivered = delivered > 0 ? (revenue - productCost - shipping) / delivered : 0;
  const returnPerOrder = returned > 0 ? returns / returned : orders.length ? orders.reduce((s, o) => s + o.ship_cost, 0) / orders.length : 0;
  const rate = Number.isFinite(deliveryRate) ? deliveryRate : 0;
  const projected = profit + pending * rate * netPerDelivered - pending * (1 - rate) * returnPerOrder;

  return {
    generated,
    cancelled,
    shipped,
    delivered,
    returned,
    novelty,
    inTransit,
    pending,
    revenue,
    productCost,
    shipping,
    returns,
    adSpend,
    beforeAds,
    profit,
    projected,
    deliveryRate,
    cancelRate: generated > 0 ? cancelled / generated : NaN,
    effective: generated > 0 ? delivered / generated : NaN,
    margin: revenue > 0 ? profit / revenue : NaN,
    cpaGenerated: generated > 0 && adSpend > 0 ? adSpend / generated : NaN,
    cpaReal: delivered > 0 && adSpend > 0 ? adSpend / delivered : NaN,
    maxCpaReal: delivered > 0 ? beforeAds / delivered : NaN,
    roasReal: adSpend > 0 ? revenue / adSpend : NaN,
  };
}

export type GroupStat = {
  name: string;
  orders: number;
  delivered: number;
  returned: number;
  pending: number;
  cancelled: number;
  rate: number;
  /** Utilidad antes de anuncios de ese grupo. */
  beforeAds: number;
};

/** Efectividad por ciudad, transportadora o producto. */
export function groupBy(orders: OrderRow[], key: "city" | "carrier" | "product" | "department"): GroupStat[] {
  const map = new Map<string, GroupStat & { label: string }>();
  for (const o of orders) {
    const raw = o[key];
    if (!raw) continue;
    const k = normalizeText(raw);
    let g = map.get(k);
    if (!g) {
      g = { name: raw, label: raw, orders: 0, delivered: 0, returned: 0, pending: 0, cancelled: 0, rate: NaN, beforeAds: 0 };
      map.set(k, g);
    }
    g.orders++;
    if (o.status_group === "entregado") {
      g.delivered++;
      g.beforeAds += o.total - o.product_cost - o.ship_cost;
    } else if (o.status_group === "devuelto") {
      g.returned++;
      g.beforeAds -= o.return_cost || o.ship_cost;
    } else if (o.status_group === "cancelado") g.cancelled++;
    else g.pending++;
  }
  return [...map.values()]
    .map((g) => ({ ...g, rate: g.delivered + g.returned > 0 ? g.delivered / (g.delivered + g.returned) : NaN }))
    .sort((a, b) => b.orders - a.orders);
}

/**
 * Ciudades que conviene excluir de los anuncios: con suficientes pedidos terminados
 * y una efectividad claramente por debajo de la del alumno (o menor al 55 %).
 */
export function citiesToExclude(orders: OrderRow[], minFinalized = 5) {
  const all = summarize(orders, 0);
  const base = Number.isFinite(all.deliveryRate) ? all.deliveryRate : 0.7;
  // Por debajo del 55 % siempre cuesta plata; si al alumno le va bien, también lo que esté 12 puntos por debajo de su promedio.
  const threshold = Math.max(0.55, base - 0.12);
  return groupBy(orders, "city")
    .filter((c) => c.delivered + c.returned >= minFinalized && c.rate < threshold)
    .sort((a, b) => a.rate - b.rate);
}

/** Teléfono → número para wa.me (solo dígitos, con indicativo del país). */
export function waPhone(raw: string, countryCode: string) {
  let d = (raw ?? "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith(countryCode) && d.length > countryCode.length + 6) return d;
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  return `${countryCode}${d}`;
}

export const COUNTRY_CODES = [
  { country: "Colombia", code: "57", currency: "COP" },
  { country: "México", code: "52", currency: "MXN" },
  { country: "Ecuador", code: "593", currency: "USD" },
  { country: "Perú", code: "51", currency: "PEN" },
  { country: "Chile", code: "56", currency: "CLP" },
  { country: "Guatemala", code: "502", currency: "GTQ" },
  { country: "Panamá", code: "507", currency: "USD" },
  { country: "Paraguay", code: "595", currency: "PYG" },
  { country: "Argentina", code: "54", currency: "ARS" },
  { country: "España", code: "34", currency: "EUR" },
] as const;

/** Fecha de hace N días en formato YYYY-MM-DD (hora local). */
export function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
