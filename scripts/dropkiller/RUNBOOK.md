# Actualización automática de Productos ganadores (cada 3 días)

Objetivo: llevar a makedrop.online (Kit COD → Productos ganadores y Biblioteca de anuncios) los
datos más recientes de DropKiller, sacados SOLO con el MCP oficial de DropKiller (nunca scraping
de la web ni del CDN). La web lee la base de datos en cada visita: no hace falta publicar en Netlify.

## Presupuesto
- Cuota del MCP: 10.000 consultas/mes. Revisa `whoami` al empezar; si quedan menos de 600, carga solo
  Colombia y México y dilo en el resumen.
- Una corrida completa usa unas 600–700 consultas (unas 6.500 al mes con 10 corridas). Si `whoami`
  muestra que con esta corrida se pasaría del 90 % del tope del mes, baja a 15 productos por país.

## Países
- Grandes (30 en Top ventas + 15 en Despegando): Colombia (CO), México (MX), España (ES), Chile (CL),
  Ecuador (EC), Guatemala (GT).
- Pequeños (20 en Top ventas, sin Despegando): Perú (PE), Panamá (PA), Paraguay (PY), Costa Rica (CR).
- España vende por Dropi Pro: para ES NO pases `platformType` (o usa "DROPI_PRO"); `dropi_url` va en null
  y `dropi_id` en null si no hay externalUrl. Moneda EUR.
Incluye un país solo si `find_winning_products` devuelve al menos 5 productos útiles; si no, sáltalo y
dilo en el resumen.

## Pasos
1. `whoami` (gratis) para ver la cuota.
2. Por país, `find_winning_products` con `platformType: "DROPI"` (salvo España):
   - Top ventas: `window: "7d"`, `limit: 50` → quédate con los 30 mejores tras filtrar (20 en países pequeños).
   - Despegando (solo países grandes): `window: "trending"`, `limit: 30` → 15 productos que NO estén ya
     en el top del mismo país.
3. Filtra antes de gastar más consultas:
   - Fuera productos de marca registrada o de terceros famosos (JBL, Apple, Samsung, Nike, Medicube,
     NeoCell, Dr. Althea, etc.) y los que empiezan con «priv-».
   - Fuera `stockStatus` agotado o con stock < 50, y `salesConfidence: "low"`.
   - Fuera medicamentos con receta. Suplementos y belleza sí, pero no prometas curas en los textos.
4. Por cada producto que quede:
   - `get_product` con `historyDays: 30` → historial diario (`history` como `[{"d","u"}]` con las
     unidades vendidas de cada día), `first_seen` (fecha más antigua que veas) y la categoría.
   - Top ventas y Despegando: `semantic_search_ads` con `imageUrl` = la imagen del producto,
     `countryCodes: [país]`, `limit: 15`, `mediaAvailable` si existe. Toma hasta 10 anuncios del mismo
     producto (descarta los que claramente son otro producto), primero los ACTIVOS y con más días
     corriendo. Pide `mode: "full"` si existe, para traer el copy completo, CTA y landing.
   - Despegando: puedes saltarte `get_product` (ahorra cuota): `history: []` y `first_seen: null`.
5. Nombres en español bien escritos (mayúscula inicial, sin códigos ni «x und»), categoría en español
   (Salud, Belleza, Hogar, Cocina, Moda, Niños, Tecnología, Mascotas, Herramientas, Deportes…).
6. Arma `/tmp/dk/datos.json` con el formato descrito al inicio de `scripts/dropkiller/load.py`:
   - `cost` = salePrice de DropKiller (precio del proveedor), `suggested` = suggestedPrice.
   - `s7`, `s30`, `total` = soldUnitsLast7Days, soldUnitsLast30Days, totalSoldUnits.
   - `dropi_url` = externalUrl; `dropi_id` = el número del parámetro `search` de esa URL.
   - `provider`, `verified` = provider, providerVerified; `image` = imageUrl.
   - Anuncios: `external_id` (id de Meta del anuncio), `image`, `video` (URLs completas tal cual las da
     el MCP), `days` (días activo), `advertiser`, `title` (copy o titular corto), `cta`, `landing`
     (URL de destino), `start` (YYYY-MM-DD), `status` "active"/"inactive". `active_ads` = número de
     anuncios activos que el MCP reporte para ese producto si lo da; si no, el número de anuncios activos
     encontrados.
7. Prueba: `python3 scripts/dropkiller/load.py /tmp/dk/datos.json --dry-run | head -40`.
8. Carga: `python3 scripts/dropkiller/load.py /tmp/dk/datos.json`. Cada drop nuevo despublica al anterior
   del mismo título (no borra nada).
9. Comprueba con la salida del script que cada drop tiene sus productos y anuncios.

## Reglas
- No inventes cifras: todo número sale del MCP. Si un dato falta, déjalo en null.
- No modifiques el código de la app ni hagas commits; esta tarea solo carga datos.
- Si la API de Supabase responde 401, la llave guardada venció: detente y dilo en el resumen.
- Termina con un resumen corto: países cargados, productos y anuncios por drop, consultas usadas y
  cualquier país saltado o problema.
