"""Carga en Supabase los productos ganadores sacados de DropKiller (MCP oficial).

Uso:  python3 scripts/dropkiller/load.py datos.json [--dry-run]

datos.json:
{"drops": [{"kind": "top" | "trending", "country": "Colombia",
            "products": [{"dk_id", "name", "image", "category", "cost", "suggested", "stock",
                          "s7", "s30", "total", "dropi_id", "provider", "verified", "dropi_url",
                          "first_seen", "history": [{"d": "YYYY-MM-DD", "u": 12}],
                          "active_ads": 37 | null,
                          "ads": [{"external_id", "image", "video", "days", "advertiser", "title",
                                   "cta", "landing", "start", "status": "active" | "inactive"}]}]}]}

Cada drop nuevo reemplaza al anterior del mismo título (el viejo queda despublicado, no se borra).
Las consultas van a la API de administración de Supabase; el proxy pone la llave.
"""
import datetime
import json
import sys
import urllib.error
import urllib.request

PROJECT = "igamytklamsrylaykazs"
DK = "https://app.dropkiller.com/dashboard/products/"
TITLES = {"top": "Top ventas de la semana · {c}", "trending": "Despegando esta semana · {c}"}
NOTES = {
    "top": "Los productos que más vendieron en Dropi {c} en los últimos 7 días, con sus anuncios, historial diario de ventas y proveedor. Datos de DropKiller al {f}.",
    "trending": "Productos que están empezando a despegar en Dropi {c} (ranking de tendencia de DropKiller). Entra antes de que se saturen. Datos de DropKiller al {f}.",
}
MONTHS = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()


def run(sql):
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{PROJECT}/database/query",
        data=json.dumps({"query": sql}).encode(),
        headers={"Authorization": "Bearer proxy-injected", "Content-Type": "application/json"},
    )
    try:
        return json.loads(urllib.request.urlopen(req, timeout=120).read() or "[]")
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Supabase {e.code}: {e.read().decode()[:800]}")


def q(v):
    return "null" if v is None else "'" + str(v).replace("'", "''") + "'"


def rnd(x, step, minus, floor):
    return max(round(x / step) * step - minus, floor)


def price(country, cost, suggested):
    """Precio de venta sugerido para el alumno (aprox. x3 del costo, redondeado al estilo de cada país)."""
    c = country.lower()
    base = cost * (2.8 if c == "colombia" else 3)
    if suggested and suggested >= cost * 1.8:
        base = max(base, suggested)
    if c == "colombia":
        return rnd(base, 10000, 100, 49900)
    if c in ("méxico", "mexico"):
        return rnd(base, 10, 1, 299)
    if c == "chile":
        return rnd(base, 1000, 10, 14990)
    if c in ("españa", "espana"):
        return round(max(round(base) - 0.01, 19.99), 2)
    if c in ("ecuador", "panamá", "panama"):
        return round(max(round(base) - 0.01, 19.99), 2)
    if c == "guatemala":
        return rnd(base, 5, 1, 149)
    if c in ("perú", "peru"):
        return round(max(round(base) - 0.1, 59.9), 2)
    if c == "paraguay":
        return rnd(base, 1000, 0, 99000)
    if c == "costa rica":
        return rnd(base, 1000, 100, 14900)
    return round(base, 2)


def compare(country, p):
    v = p * 1.7
    c = country.lower()
    if c == "colombia":
        return rnd(v, 10000, 100, 0)
    if c in ("ecuador", "panamá", "panama", "perú", "peru", "españa", "espana"):
        return round(round(v) - 0.01, 2)
    return rnd(v, 10, 1, 0)


def fmt(n):
    return f"{int(n):,}".replace(",", ".")


def product_row(i, country, kind, p):
    cost = float(p["cost"])
    s7, s30 = int(p.get("s7") or 0), int(p.get("s30") or 0)
    sale = price(country, cost, p.get("suggested"))
    ads = p.get("ads") or []
    ratio = s7 * 30 / 7 / max(s30, 1)
    trend = "subiendo" if ratio > 1.15 else "bajando" if ratio < 0.85 else "estable"
    verified = bool(p.get("verified"))
    lead = f"Top #{i} en ventas de {country} esta semana" if kind == "top" else f"#{i} de los que más crecen en {country}"
    notes = (
        f"{lead}: {fmt(s7)} unidades en 7 días y {fmt(s30)} en 30 días entre todos los vendedores de Dropi. "
        f"Proveedor {'verificado' if verified else 'sin verificar (pide muestra antes de escalar)'} con {fmt(p.get('stock') or 0)} en stock."
    )
    hook = next((a.get("title") for a in ads if a.get("title")), None)
    if hook:
        notes += f"\nGancho que está usando la competencia: «{hook}». Toma la idea y hazla tuya con otro ángulo, oferta o formato."
    active = p.get("active_ads")
    vals = [
        "(select id from d)", str(i), q(p["name"]), q(p.get("image")), q(p.get("category")), q(country),
        str(cost), str(sale), str(compare(country, sale)), q(f"{fmt(s30)} ventas en 30 días"),
        "null" if active is None else str(int(active)), q(trend), q(p.get("dropi_url")), q(DK + p["dk_id"]), q(notes),
        str(s7), str(round(s7 * cost, 2)), str(int(p.get("stock") or 0)), "'dropkiller'", str(s30), q(p.get("dropi_id")),
        q(p.get("provider")), "true" if verified else "false", str(round(s30 * cost, 2)), str(int(p.get("total") or 0)),
        q(p.get("first_seen")), q(json.dumps(ads, ensure_ascii=False)) + "::jsonb", q(json.dumps(p.get("history") or [])) + "::jsonb",
    ]
    return "(" + ",".join(vals) + ")"


def main():
    data = json.load(open(sys.argv[1]))
    dry = "--dry-run" in sys.argv
    today = datetime.date.today()
    fecha = f"{today.day} de {MONTHS[today.month - 1]}"
    stmts = []
    # Orden de publicación: los «Despegando» primero y los «Top ventas» al final, para que Top ventas sea la pestaña por defecto.
    drops = sorted(data["drops"], key=lambda d: 0 if d["kind"] == "trending" else 1)
    for n, d in enumerate(drops):
        products = [p for p in d["products"] if p.get("dk_id") and p.get("name") and p.get("cost") is not None]
        if not products:
            continue
        c = d["country"]
        title = TITLES[d["kind"]].format(c=c)
        rows = ",\n".join(product_row(i, c, d["kind"], p) for i, p in enumerate(products, 1))
        stmts.append(f"update public.winning_drops set published = false where title = {q(title)} and published;")
        stmts.append(
            f"""with d as (insert into public.winning_drops (title,country,notes,published,published_at)
  values ({q(title)},{q(c)},{q(NOTES[d['kind']].format(c=c, f=fecha))},true,now() + interval '{n} seconds') returning id)
insert into public.winning_products (drop_id,position,name,image_url,category,country,supplier_cost,suggested_price,compare_price,est_sales,
  active_ads,trend,supplier_url,reference_url,mentor_notes,units_sold,revenue,stock,source,sold_30d,dropi_id,provider_name,provider_verified,
  billing_30d,total_sold,first_seen,winning_ads,sales_history) values
{rows};"""
        )
    if not stmts:
        raise SystemExit("No hay productos para cargar.")
    sql = "begin;\n" + "\n".join(stmts) + "\ncommit;"
    if dry:
        print(sql[:3000])
        return
    run(sql)
    res = run(
        "select d.title, count(p.*) productos, coalesce(sum(jsonb_array_length(p.winning_ads)),0) anuncios "
        "from public.winning_drops d join public.winning_products p on p.drop_id = d.id where d.published group by d.title, d.published_at order by d.published_at desc"
    )
    for r in res:
        print(f"{r['title']}: {r['productos']} productos, {r['anuncios']} anuncios")


if __name__ == "__main__":
    main()
