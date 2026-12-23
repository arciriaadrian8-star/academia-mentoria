// Conector MCP de MakeDrop IA (transporte HTTP, JSON-RPC 2.0).
// Autenticación: llave personal (?key=mdk_... o Authorization: Bearer mdk_...), creada en /kit/conectar-ia.
import { createClient } from "npm:@supabase/supabase-js@2";
import { ALL_TASKS, PLAN90, START_KEY } from "./plan90.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = "https://makedrop.online";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS, DELETE",
};

type User = { id: string; name: string; role: string; staff: boolean; mentoria: boolean };
type Args = Record<string, unknown>;

async function sha256(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

async function auth(req: Request): Promise<User | null> {
  const url = new URL(req.url);
  const key = url.searchParams.get("key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!key.startsWith("mdk_")) return null;
  const { data: tok } = await db.from("mcp_tokens").select("id,user_id").eq("token_hash", await sha256(key)).maybeSingle();
  if (!tok) return null;
  const { data: p } = await db.from("profiles").select("id,full_name,role,active,access_until").eq("id", tok.user_id).maybeSingle();
  if (!p?.active) return null;
  if (p.role === "kit" && p.access_until && new Date(p.access_until) < new Date()) return null;
  db.from("mcp_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tok.id).then(() => {});
  const staff = p.role === "admin" || p.role === "coach";
  return { id: p.id, name: p.full_name ?? "", role: p.role, staff, mentoria: staff || p.role === "member" };
}

const COUNTRIES = ["Colombia", "México", "España", "Chile", "Ecuador", "Guatemala", "Perú", "Panamá", "Paraguay", "Costa Rica"];
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const country = (s?: unknown) => COUNTRIES.find((c) => norm(c) === norm(String(s ?? "colombia"))) ?? null;

const TOOLS = [
  {
    name: "productos_ganadores",
    description: "Productos ganadores de la semana (datos de DropKiller cargados en MakeDrop): ventas, precios, proveedor y anuncios activos. Países: " + COUNTRIES.join(", ") + ".",
    inputSchema: {
      type: "object",
      properties: {
        pais: { type: "string", description: "País, por ejemplo Colombia o España. Por defecto Colombia." },
        tipo: { type: "string", enum: ["top", "despegando"], description: "top = más vendidos; despegando = crecimiento reciente." },
        limite: { type: "number", description: "Cuántos productos (1-30, por defecto 10)." },
        categoria: { type: "string", description: "Filtrar por texto en la categoría o el nombre (opcional)." },
      },
    },
  },
  {
    name: "detalle_producto",
    description: "Ficha completa de un producto ganador: historial de ventas, anuncios (texto, enlace, días activo) y estrategia generada si existe.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "id devuelto por productos_ganadores" } }, required: ["id"] },
  },
  {
    name: "mi_plan_90",
    description: "Progreso del alumno en el Plan de 90 días: día actual, fase, semana, tareas hechas y pendientes con su clave.",
    inputSchema: { type: "object", properties: { solo_pendientes: { type: "boolean" } } },
  },
  {
    name: "marcar_tarea_plan",
    description: "Marca o desmarca una tarea del Plan de 90 días. Usa la clave (p90-w1-1...) que devuelve mi_plan_90.",
    inputSchema: { type: "object", properties: { clave: { type: "string" }, hecho: { type: "boolean" } }, required: ["clave", "hecho"] },
  },
  {
    name: "recursos",
    description: "Busca en los recursos de la academia (plantillas, guías, guiones). Sin texto devuelve la lista.",
    inputSchema: { type: "object", properties: { buscar: { type: "string" } } },
  },
];
const STAFF_TOOLS = [
  {
    name: "alumnos_progreso",
    description: "(Solo admin) Lista de alumnos con su rol, acceso y avance en el Plan de 90 días.",
    inputSchema: { type: "object", properties: { buscar: { type: "string" } } },
  },
];

const fmt = (n: unknown) => (n == null ? null : Number(n));

async function call(u: User, name: string, a: Args) {
  switch (name) {
    case "productos_ganadores": {
      const c = country(a.pais);
      if (!c) return { error: `País no disponible. Usa uno de: ${COUNTRIES.join(", ")}` };
      const title = `${a.tipo === "despegando" ? "Despegando esta semana" : "Top ventas de la semana"} · ${c}`;
      const { data: drop } = await db.from("winning_drops").select("id,published_at").eq("published", true).eq("title", title).order("published_at", { ascending: false }).limit(1).maybeSingle();
      if (!drop) return { error: `Aún no hay datos de "${title}".` };
      let q = db.from("winning_products").select("id,position,name,category,supplier_cost,suggested_price,compare_price,sold_30d,total_sold,billing_30d,stock,active_ads,provider_name,provider_verified,supplier_url,first_seen,winning_ads").eq("drop_id", drop.id).order("position");
      if (a.categoria) q = q.or(`category.ilike.%${String(a.categoria).replace(/[%,()]/g, "")}%,name.ilike.%${String(a.categoria).replace(/[%,()]/g, "")}%`);
      const { data } = await q.limit(Math.min(Math.max(Number(a.limite) || 10, 1), 30));
      return {
        lista: title,
        actualizado: drop.published_at,
        ver_en_web: `${SITE}/kit/ganadores`,
        productos: (data ?? []).map((p) => ({
          id: p.id, puesto: p.position, nombre: p.name, categoria: p.category,
          costo_proveedor: fmt(p.supplier_cost), precio_sugerido: fmt(p.suggested_price), precio_tachado: fmt(p.compare_price),
          ventas_30d: p.sold_30d, ventas_totales: p.total_sold, facturacion_30d: fmt(p.billing_30d), stock: p.stock,
          anuncios_activos: p.active_ads, anuncios_guardados: Array.isArray(p.winning_ads) ? p.winning_ads.length : 0,
          proveedor: p.provider_name, proveedor_verificado: p.provider_verified, url_proveedor: p.supplier_url, visto_desde: p.first_seen,
        })),
      };
    }
    case "detalle_producto": {
      const { data: p } = await db.from("winning_products").select("*").eq("id", String(a.id)).maybeSingle();
      if (!p) return { error: "Producto no encontrado." };
      const { image_path: _i, strategy_error: _e, strategy_started_at: _s, mentor_notes, ...rest } = p;
      return { ...rest, notas_mentor: mentor_notes, ver_en_web: `${SITE}/kit/ganadores` };
    }
    case "mi_plan_90": {
      const { data } = await db.from("roadmap_progress").select("task_key,done_at").eq("user_id", u.id).like("task_key", "p90-%");
      const done = new Map((data ?? []).map((r) => [r.task_key, r.done_at]));
      const start = done.get(START_KEY);
      const day = start ? Math.min(90, Math.floor((Date.now() - new Date(start).getTime()) / 864e5) + 1) : null;
      const total = ALL_TASKS.length, hechas = ALL_TASKS.filter((t) => done.has(t.key)).length;
      return {
        empezado: Boolean(start), dia: day, semana_actual: day ? Math.min(12, Math.ceil(day / 7.5)) : null,
        avance: `${hechas}/${total} (${Math.round((hechas / total) * 100)}%)`,
        nota: start ? undefined : `El plan no ha empezado: entra a ${SITE}/kit/plan-90 y pulsa "Empezar mi plan hoy".`,
        fases: PLAN90.map((f) => ({
          fase: f.n, titulo: f.title, dias: f.days, meta: f.milestone,
          semanas: f.weeks.map((w) => ({
            semana: w.n, titulo: w.title, meta: w.goal,
            tareas: w.tasks.filter((t) => !(a.solo_pendientes && done.has(t.key))).map((t) => ({ clave: t.key, tarea: t.title, hecha: done.has(t.key), enlace: t.href ? SITE + t.href : undefined })),
          })).filter((w) => w.tareas.length),
        })).filter((f) => f.semanas.length),
      };
    }
    case "marcar_tarea_plan": {
      const key = String(a.clave);
      if (!ALL_TASKS.some((t) => t.key === key)) return { error: "Clave de tarea no válida." };
      if (a.hecho) await db.from("roadmap_progress").upsert({ user_id: u.id, task_key: key, done_at: new Date().toISOString() }, { onConflict: "user_id,task_key" });
      else await db.from("roadmap_progress").delete().eq("user_id", u.id).eq("task_key", key);
      return { ok: true, clave: key, hecha: Boolean(a.hecho) };
    }
    case "recursos": {
      const kinds = u.mentoria ? ["kit", "recurso", "skill"] : ["kit"];
      let q = db.from("mentoring_resources").select("title,description,category,url,content,kind,student_id").in("kind", kinds).order("position");
      if (a.buscar) { const s = String(a.buscar).replace(/[%,()]/g, ""); q = q.or(`title.ilike.%${s}%,description.ilike.%${s}%,content.ilike.%${s}%,category.ilike.%${s}%`); }
      const { data } = await q.limit(30);
      return (data ?? []).filter((r) => u.staff || !r.student_id || r.student_id === u.id).map(({ student_id: _s, ...r }) => r);
    }
    case "alumnos_progreso": {
      if (!u.staff) return { error: "Solo para administradores." };
      let q = db.from("profiles").select("id,full_name,email,role,active,access_until,created_at").order("created_at", { ascending: false });
      if (a.buscar) { const s = String(a.buscar).replace(/[%,()]/g, ""); q = q.or(`full_name.ilike.%${s}%,email.ilike.%${s}%`); }
      const { data: ps } = await q.limit(200);
      const { data: pr } = await db.from("roadmap_progress").select("user_id,task_key,done_at").like("task_key", "p90-%");
      const by = new Map<string, { n: number; start?: string }>();
      for (const r of pr ?? []) { const e = by.get(r.user_id) ?? { n: 0 }; if (r.task_key === START_KEY) e.start = r.done_at; else e.n++; by.set(r.user_id, e); }
      return (ps ?? []).map((p) => { const e = by.get(p.id); return { nombre: p.full_name, email: p.email, rol: p.role, activo: p.active, acceso_hasta: p.access_until, plan90_empezado: e?.start ?? null, plan90_tareas: `${e?.n ?? 0}/${ALL_TASKS.length}` }; });
    }
  }
  return { error: `Herramienta desconocida: ${name}` };
}

const rpc = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id, result });
const rpcErr = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });

async function handle(u: User, m: { id?: unknown; method: string; params?: Args }) {
  switch (m.method) {
    case "initialize":
      return rpc(m.id, {
        protocolVersion: (m.params?.protocolVersion as string) ?? "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "makedrop", title: "MakeDrop IA", version: "1.0.0" },
        instructions: `Conector de la academia MakeDrop IA (${SITE}). Usuario: ${u.name || "alumno"}. Responde en español. Muestra precios en la moneda del país.`,
      });
    case "ping": return rpc(m.id, {});
    case "tools/list": return rpc(m.id, { tools: u.staff ? [...TOOLS, ...STAFF_TOOLS] : TOOLS });
    case "tools/call": {
      const name = String(m.params?.name);
      if (!u.staff && STAFF_TOOLS.some((t) => t.name === name)) return rpcErr(m.id, -32602, "Herramienta no disponible");
      try {
        const out = await call(u, name, (m.params?.arguments as Args) ?? {});
        const isError = !!(out && typeof out === "object" && "error" in out && !Array.isArray(out));
        return rpc(m.id, { content: [{ type: "text", text: JSON.stringify(out) }], isError });
      } catch (e) {
        return rpc(m.id, { content: [{ type: "text", text: `Error: ${(e as Error).message}` }], isError: true });
      }
    }
    default: return m.id === undefined ? null : rpcErr(m.id, -32601, `Método no soportado: ${m.method}`);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return new Response("MakeDrop MCP: usa POST", { status: 405, headers: { ...cors, Allow: "POST" } });
  const u = await auth(req);
  if (!u) return Response.json(rpcErr(null, -32001, "Llave inválida o vencida. Crea una en " + SITE + "/kit/conectar-ia"), { status: 401, headers: cors });
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json(rpcErr(null, -32700, "JSON inválido"), { status: 400, headers: cors }); }
  const msgs = Array.isArray(body) ? body : [body];
  const out = (await Promise.all(msgs.map((m) => handle(u, m)))).filter(Boolean);
  if (!out.length) return new Response(null, { status: 202, headers: cors });
  return Response.json(Array.isArray(body) ? out : out[0], { headers: cors });
});
