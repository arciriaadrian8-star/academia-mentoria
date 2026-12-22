import { ResourceList } from "../../mentoria/ResourceList";

export const metadata = { title: "Recursos de la academia" };

export default async function Page({ searchParams }: { searchParams: Promise<{ editar?: string; guardado?: string }> }) {
  const { editar, guardado } = await searchParams;
  return <ResourceList kind="kit" editId={editar} saved={Boolean(guardado)} />;
}
