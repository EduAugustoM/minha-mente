"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { Card } from "@/types/card";
import { CardShell } from "@/components/cards/CardShell";

interface CardPromptXProps {
  card: Card;
  onOpen: () => void;
  onToggleFavorite: () => void;
  isAdmin: boolean;
}

export function CardPromptX({
  card,
  onOpen,
  onToggleFavorite,
  isAdmin,
}: CardPromptXProps) {
  const [copied, setCopied] = useState(false);

  const promptText = card.content || card.summary || card.title;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignora erro de clipboard
    }
  };

  return (
    <CardShell
      card={card}
      onOpen={onOpen}
      onToggleFavorite={onToggleFavorite}
      isAdmin={isAdmin}
    >
      {card.thumb_url && (
        <div className="relative w-full overflow-hidden border-b border-[var(--border-subtle)]">
          <img
            src={card.thumb_url}
            alt={card.title}
            loading="lazy"
            decoding="async"
            className="max-h-48 w-full object-cover"
          />
        </div>
      )}

      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2 pr-6">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono-code inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[var(--text-primary)] text-[11px] font-bold text-[var(--bg-canvas)]">
              𝕏
            </span>
            <span className="truncate text-[12px] font-medium text-[var(--text-secondary)]">
              {card.author_handle || card.author || "Prompt X"}
            </span>
          </div>
        </div>

        <p className="font-mono-code line-clamp-7 whitespace-pre-wrap text-[12px] leading-relaxed text-[var(--text-primary)]">
          {promptText}
        </p>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5">
          <span className="truncate text-[11px] text-[var(--text-tertiary)]">
            {card.tags?.slice(0, 2).map((t) => `#${t}`).join(" ") || "prompt"}
          </span>

          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              copied
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copiar</span>
              </>
            )}
          </button>
        </div>
      </div>
    </CardShell>
  );
}
