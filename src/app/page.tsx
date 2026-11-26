import { listCards } from "@/lib/repository";
import { MindShell } from "@/components/MindShell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { cards, mode, isAdmin } = await listCards({ sort: "recent" });

  return (
    <MindShell
      initialCards={cards}
      initialMode={mode}
      initialIsAdmin={isAdmin}
    />
  );
}
