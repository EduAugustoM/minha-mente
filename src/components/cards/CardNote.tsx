"use client";

import React from "react";
import type { Card } from "@/types/card";
import { CardShell } from "@/components/cards/CardShell";

interface CardNoteProps {
  card: Card;
  onOpen: () => void;
  onToggleFavorite: () => void;
  isAdmin: boolean;
}

export function CardNote({
  card,
  onOpen,
  onToggleFavorite,
  isAdmin,
}: CardNoteProps) {
  const body = card.content || card.summary || "";

  return (
    <CardShell
      card={card}
      onOpen={onOpen}
      onToggleFavorite={onToggleFavorite}
      isAdmin={isAdmin}
    >
      <div className="flex flex-col gap-2.5 p-4">
        <span className="font-mono-code text-[10px] tracking-[0.12em] text-[var(--text-tertiary)] uppercase">
          Nota
        </span>

        {card.title && (
          <h3 className="font-serif-editorial pr-6 text-xl leading-snug text-[var(--text-primary)]">
            {card.title}
          </h3>
        )}

        {body && (
          <p className="line-clamp-8 whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {body}
          </p>
        )}

        {card.tags?.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
            {card.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="font-mono-code text-[10px] text-[var(--text-tertiary)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </CardShell>
  );
}
