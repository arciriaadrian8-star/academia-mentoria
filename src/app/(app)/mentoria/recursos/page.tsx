import { ResourceList } from "../ResourceList";

export const metadata = { title: "Recursos · Mentoría 1 a 1" };

export default async function Page({ searchParams }: { searchParams: Promise<{ editar?: string; guardado?: string }> }) {
  const { editar, guardado } = await searchParams;
  return <ResourceList kind="recurso" editId={editar} saved={Boolean(guardado)} />;
}
