"use client";

import React from "react";
import { ArrowUpRight, Globe } from "lucide-react";
import type { Card } from "@/types/card";
import { CardShell } from "@/components/cards/CardShell";
import { getDomainLabel } from "@/lib/metadata";

interface CardLinkProps {
  card: Card;
  onOpen: () => void;
  onToggleFavorite: () => void;
  isAdmin: boolean;
}

export function CardLink({
  card,
  onOpen,
  onToggleFavorite,
  isAdmin,
}: CardLinkProps) {
  const domain = getDomainLabel(card.url) || card.author || "web";

  return (
    <CardShell
      card={card}
      onOpen={onOpen}
      onToggleFavorite={onToggleFavorite}
      isAdmin={isAdmin}
    >
      {card.thumb_url ? (
        <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--border-subtle)] bg-black/20">
          <img
            src={card.thumb_url}
            alt={card.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
      ) : (
        <div
          className="flex h-24 w-full items-end border-b border-[var(--border-subtle)] p-4"
          style={{
            background: `linear-gradient(135deg, ${card.colors?.[0] || "#1f222c"}, ${
              card.colors?.[1] || "#ff6b4a"
            }26)`,
          }}
        >
          <span className="font-mono-code text-[11px] text-[var(--text-secondary)]">
            {domain}
          </span>
        </div>
      )}

      <div className="p-4">
        <h3 className="font-serif-editorial text-xl leading-snug text-[var(--text-primary)]">
          {card.title}
        </h3>
        {card.summary && (
          <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-[var(--text-secondary)]">
            {card.summary}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[var(--text-tertiary)]">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Globe className="h-3 w-3 shrink-0" />
            <span className="truncate">{domain}</span>
          </span>
          {card.url && (
            <a
              href={card.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              aria-label={`Abrir ${card.title}`}
              className="inline-flex items-center gap-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span>Abrir</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </CardShell>
  );
}
