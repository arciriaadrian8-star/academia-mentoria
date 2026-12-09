import { requireKit } from "@/lib/auth";
import { KitNav } from "@/components/kit/KitNav";

/** Todo el Kit COD comparte una navegación propia por secciones (Investigar, Crear, Vender, Medir). */
export default async function KitLayout({ children }: { children: React.ReactNode }) {
  const { isKitOnly } = await requireKit();
  return (
    <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-6">
      <KitNav isKitOnly={isKitOnly} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
