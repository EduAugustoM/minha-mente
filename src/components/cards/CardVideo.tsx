"use client";

import React from "react";
import { Play } from "lucide-react";
import type { Card } from "@/types/card";
import { CardShell } from "@/components/cards/CardShell";

interface CardVideoProps {
  card: Card;
  onOpen: () => void;
  onToggleFavorite: () => void;
  isAdmin: boolean;
}

export function CardVideo({
  card,
  onOpen,
  onToggleFavorite,
  isAdmin,
}: CardVideoProps) {
  const platformLabel =
    card.platform === "youtube"
      ? "YouTube"
      : card.platform === "instagram"
        ? "Instagram"
        : "Vídeo";

  return (
    <CardShell
      card={card}
      onOpen={onOpen}
      onToggleFavorite={onToggleFavorite}
      isAdmin={isAdmin}
    >
      <div
        className="relative w-full overflow-hidden bg-black/40"
        style={{ aspectRatio: String(card.aspect_ratio || 1.778) }}
      >
        {card.thumb_url ? (
          <img
            src={card.thumb_url}
            alt={card.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div
            className="h-full w-full"
            style={{
              background: `linear-gradient(135deg, ${card.colors?.[0] || "#241b2f"}, ${
                card.colors?.[1] || "#5e6ad2"
              }55)`,
            }}
          />
        )}

        {/* Play central minimalista */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15 transition-colors group-hover:bg-black/25">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition-transform duration-200 group-hover:scale-110">
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          </div>
        </div>

        <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-md">
          {platformLabel}
        </span>
      </div>

      <div className="p-3.5">
        <h3 className="line-clamp-2 text-[14px] font-medium leading-snug text-[var(--text-primary)]">
          {card.title}
        </h3>
        <p className="mt-1 truncate text-[12px] text-[var(--text-secondary)]">
          {card.author || platformLabel}
        </p>
      </div>
    </CardShell>
  );
}
