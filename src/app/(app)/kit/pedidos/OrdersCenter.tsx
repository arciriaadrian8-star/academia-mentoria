"use client";

import { useEffect, useMemo, useState } from "react";
import { PackageSearch, Trash2 } from "lucide-react";
import { moneyFormatter } from "@/lib/kit";
import { COUNTRY_CODES, daysAgo, groupBy, citiesToExclude, normalizeText, summarize, type Contact, type OrderRow } from "@/lib/orders";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteAllOrders } from "./actions";
import { ImportOrders } from "./ImportOrders";
import { CitiesToExclude, Funnel, GroupTable, Novelties, ProfitHero, Radar, SpendForm } from "./Sections";

export type SpendDay = { day: string; amount: number };
export type RadarRow = { nombre: string; pedidos: number; alumnos: number; efectividad: number | null };
export type RadarData = { ciudades: RadarRow[]; transportadoras: RadarRow[]; productos: RadarRow[]; country: string | null };

const PERIODS = [
  { id: "7", label: "Últimos 7 días" },
  { id: "15", label: "Últimos 15 días" },
  { id: "30", label: "Últimos 30 días" },
  { id: "90", label: "Últimos 90 días" },
  { id: "todo", label: "Todo" },
] as const;

const COUNTRY_KEY = "pedidos-pais";
const CONTACTS_KEY = "pedidos-contactos";

export function OrdersCenter({ orders, spend, radar, missing }: { orders: OrderRow[]; spend: SpendDay[]; radar: RadarData | null; missing: boolean }) {
  const [country, setCountryState] = useState("Colombia");
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["id"]>("30");
  const [product, setProduct] = useState("");
  const [contacts, setContacts] = useState<Record<string, Contact>>({});

  useEffect(() => {
    try {
      const c = window.localStorage.getItem(COUNTRY_KEY);
      if (c) setCountryState(c);
      // Los teléfonos viven solo en esta pestaña del navegador (se borran al cerrarla).
      const saved = window.sessionStorage.getItem(CONTACTS_KEY);
      if (saved) setContacts(JSON.parse(saved));
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  const setCountry = (c: string) => {
    setCountryState(c);
    try {
      window.localStorage.setItem(COUNTRY_KEY, c);
    } catch {
      /* sin almacenamiento */
    }
  };
  const addContacts = (c: Record<string, Contact>) => {
    setContacts(c);
    try {
      window.sessionStorage.setItem(CONTACTS_KEY, JSON.stringify(c));
    } catch {
      /* sin almacenamiento */
    }
  };

  const meta = COUNTRY_CODES.find((c) => c.country === country) ?? COUNTRY_CODES[0];
  const money = useMemo(() => moneyFormatter(meta.currency), [meta.currency]);

  const products = useMemo(() => groupBy(orders, "product").map((p) => p.name), [orders]);
  const since = period === "todo" ? null : daysAgo(Number(period));
  const filtered = useMemo(
    () =>
      orders.filter(
        (o) =>
          (!since || (o.order_date !== null && o.order_date >= since)) && (!product || normalizeText(o.product ?? "") === normalizeText(product)),
      ),
    [orders, since, product],
  );
  const spendInPeriod = spend.filter((s) => !since || s.day >= since).reduce((sum, s) => sum + s.amount, 0);
  // El gasto en anuncios es de todos los productos: con un producto elegido se muestra la utilidad antes de anuncios.
  const adSpend = product ? 0 : spendInPeriod;
  const totals = summarize(filtered, adSpend);
  const exclude = citiesToExclude(filtered);

  if (missing) {
    return (
      <div className="card border-l-4 border-l-amber-400 p-5">
        <p className="font-semibold">El Centro de pedidos aún no está activado</p>
        <p className="mt-1 text-sm text-zinc-600">Avísale a tu mentor: falta activar esta herramienta en la plataforma.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ImportOrders country={country} setCountry={setCountry} onContacts={addContacts} hasOrders={orders.length > 0} />

      {orders.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 p-10 text-center">
          <PackageSearch className="size-10 text-zinc-300" />
          <p className="font-semibold">Aún no has subido pedidos</p>
          <p className="max-w-lg text-sm text-zinc-500">
            Descarga el reporte de pedidos de Dropi (CSV o Excel) y súbelo arriba. En segundos ves cuánto ganas de verdad, qué ciudades te devuelven
            pedidos y a quién escribirle hoy por WhatsApp.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="periodo">Periodo</label>
              <select id="periodo" value={period} onChange={(e) => setPeriod(e.target.value as typeof period)} className="input w-auto py-1.5">
                {PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="producto">Producto</label>
              <select id="producto" value={product} onChange={(e) => setProduct(e.target.value)} className="input w-auto max-w-72 py-1.5">
                <option value="">Todos los productos</option>
                {products.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <p className="pb-2 text-xs text-zinc-500">
              {filtered.length} pedidos en el periodo · {orders.length} guardados en total
            </p>
          </div>

          <ProfitHero totals={totals} money={money} productSelected={Boolean(product)} hasSpend={spendInPeriod > 0} />
          <Funnel totals={totals} />

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <div className="min-w-0 space-y-6">
              <Novelties contacts={contacts} countryCode={meta.code} />
              <GroupTable title="Efectividad por ciudad" rows={groupBy(filtered, "city")} money={money} />
              <GroupTable title="Efectividad por transportadora" rows={groupBy(filtered, "carrier")} money={money} />
              <GroupTable title="Tus productos" rows={groupBy(filtered, "product")} money={money} showProfit />
            </div>
            <aside className="min-w-0 space-y-6">
              <CitiesToExclude cities={exclude} />
              <SpendForm spend={spend} money={money} spendInPeriod={spendInPeriod} />
              <form action={deleteAllOrders} className="text-right">
                <ConfirmButton message="¿Borrar todos tus pedidos guardados? Podrás volver a subirlos." className="btn-sm">
                  <Trash2 className="size-3.5" /> Borrar mis pedidos guardados
                </ConfirmButton>
              </form>
            </aside>
          </div>
        </>
      )}

      <Radar radar={radar} />
    </div>
  );
}
