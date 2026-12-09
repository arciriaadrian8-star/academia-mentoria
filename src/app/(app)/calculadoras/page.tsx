import { requireKit } from "@/lib/auth";
import { PageHeader } from "@/components/PageHeader";
import { Calculators } from "./Calculators";

export default async function ToolsPage() {
  await requireKit();
  return (
    <>
      <PageHeader
        title="Calculadoras"
        description="Mete tus números reales y mira cuánto estás ganando de verdad después de cancelaciones, devoluciones y publicidad. También: precio ideal, métricas y flujo de caja."
      />
      <Calculators />
    </>
  );
}
