"use client";

import React from "react";
import type { Card } from "@/types/card";
import { CardShell } from "@/components/cards/CardShell";

interface CardImageProps {
  card: Card;
  onOpen: () => void;
  onToggleFavorite: () => void;
  isAdmin: boolean;
}

export function CardImage({
  card,
  onOpen,
  onToggleFavorite,
  isAdmin,
}: CardImageProps) {
  const imageSrc = card.thumb_url || card.url || "";

  return (
    <CardShell
      card={card}
      onOpen={onOpen}
      onToggleFavorite={onToggleFavorite}
      isAdmin={isAdmin}
    >
      <div className="relative w-full overflow-hidden">
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={card.title}
            loading="lazy"
            decoding="async"
            className="w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="aspect-square w-full bg-[var(--bg-surface-hover)]" />
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <p className="truncate text-[13px] font-medium text-white">
            {card.title}
          </p>
        </div>
      </div>
    </CardShell>
  );
}
