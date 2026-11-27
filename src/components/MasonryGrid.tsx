"use client";

import React, { useEffect, useState } from "react";
import type { Card } from "@/types/card";
import { QuickNoteCard } from "@/components/cards/QuickNoteCard";
import { Card3D } from "@/components/cards/Card3D";
import { CardPromptX } from "@/components/cards/CardPromptX";
import { CardVideo } from "@/components/cards/CardVideo";
import { CardLink } from "@/components/cards/CardLink";
import { CardImage } from "@/components/cards/CardImage";
import { CardNote } from "@/components/cards/CardNote";

interface MasonryGridProps {
  cards: Card[];
  showQuickNote: boolean;
  onQuickSave: (payload: { title?: string; content: string }) => Promise<void>;
  onExpandQuickNote: (draft: { title: string; content: string }) => void;
  onSelectCard: (card: Card) => void;
  onToggleFavorite: (card: Card) => void;
  onTagClick: (tag: string) => void;
  isAdmin: boolean;
}

function getColumnCount(width: number): number {
  if (width >= 1536) return 5;
  if (width >= 1200) return 4;
  if (width >= 860) return 3;
  if (width >= 560) return 2;
  return 1;
}

export function MasonryGrid({
  cards,
  showQuickNote,
  onQuickSave,
  onExpandQuickNote,
  onSelectCard,
  onToggleFavorite,
  onTagClick,
  isAdmin,
}: MasonryGridProps) {
  const [columnCount, setColumnCount] = useState(4);

  useEffect(() => {
    const update = () => setColumnCount(getColumnCount(window.innerWidth));
    update();
    window.addEventListener("resize", update, { passive: true });
    return () => window.removeEventListener("resize", update);
  }, []);

  // Distribui itens da esquerda para direita preservando ordem cronológica no topo
  const columns: Array<Array<{ kind: "quick" } | { kind: "card"; card: Card }>> =
    Array.from({ length: columnCount }, () => []);

  let indexOffset = 0;
  if (showQuickNote) {
    columns[0].push({ kind: "quick" });
    indexOffset = 1;
  }

  cards.forEach((card, idx) => {
    const colIdx = (idx + indexOffset) % columnCount;
    columns[colIdx].push({ kind: "card", card });
  });

  const renderCard = (card: Card) => {
    const commonProps = {
      card,
      onOpen: () => onSelectCard(card),
      onToggleFavorite: () => onToggleFavorite(card),
      onTagClick,
      isAdmin,
    };

    switch (card.block_type) {
      case "3d":
        return <Card3D key={card.id} {...commonProps} />;
      case "prompt_x":
        return <CardPromptX key={card.id} {...commonProps} />;
      case "video":
        return <CardVideo key={card.id} {...commonProps} />;
      case "image":
        return <CardImage key={card.id} {...commonProps} />;
      case "note":
        return <CardNote key={card.id} {...commonProps} />;
      case "link":
      default:
        return <CardLink key={card.id} {...commonProps} />;
    }
  };

  return (
    <div
      className="grid gap-4 pb-24 md:pb-14"
      style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
    >
      {columns.map((items, colIdx) => (
        <div key={colIdx} className="flex min-w-0 flex-col gap-4">
          {items.map((entry) =>
            entry.kind === "quick" ? (
              <QuickNoteCard
                key="quick-note"
                isAdmin={isAdmin}
                onSave={onQuickSave}
                onExpand={onExpandQuickNote}
              />
            ) : (
              renderCard(entry.card)
            )
          )}
        </div>
      ))}
    </div>
  );
}
