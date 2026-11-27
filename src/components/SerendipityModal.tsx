"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Heart,
  Sparkles,
  X,
} from "lucide-react";
import type { Card } from "@/types/card";

interface SerendipityModalProps {
  open: boolean;
  cards: Card[];
  isAdmin: boolean;
  onClose: () => void;
  onNext?: () => void;
  onOpenDetail: (card: Card) => void;
  onSameVibe: (card: Card) => void;
  onToggleFavorite: (card: Card) => void;
}

export function SerendipityModal({
  open,
  cards,
  isAdmin,
  onClose,
  onOpenDetail,
  onSameVibe,
  onToggleFavorite,
}: SerendipityModalProps) {
  const [current, setCurrent] = useState<Card | null>(null);

  const pickRandom = useCallback(() => {
    if (cards.length === 0) {
      setCurrent(null);
      return;
    }
    const candidates =
      cards.length > 1 && current
        ? cards.filter((c) => c.id !== current.id)
        : cards;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setCurrent(chosen);
  }, [cards, current]);

  useEffect(() => {
    if (open && !current && cards.length > 0) {
      const chosen = cards[Math.floor(Math.random() * cards.length)];
      setCurrent(chosen);
    }
    if (!open) {
      setCurrent(null);
    }
  }, [open, current, cards]);

  // Sincroniza favorito se o card for atualizado
  useEffect(() => {
    if (!current) return;
    const updated = cards.find((c) => c.id === current.id);
    if (updated && updated !== current) {
      setCurrent(updated);
    }
  }, [cards, current]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        pickRandom();
      } else if (e.key === "Enter" && current) {
        e.preventDefault();
        onClose();
        onOpenDetail(current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, pickRandom, onClose, onOpenDetail, current]);

  if (!open || !current) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#0c0d11]/95 p-6 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      aria-label="Modo Serendipidade"
    >
      {/* Topo */}
      <div className="flex w-full max-w-4xl items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          <span className="font-serif-editorial text-xl italic text-[var(--text-primary)]">
            Serendipidade
          </span>
          <span className="font-mono-code hidden text-[11px] text-[var(--text-tertiary)] sm:inline">
            · Redescubra conexões esquecidas
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar Serendipidade"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Card em destaque */}
      <div className="my-auto flex w-full max-w-3xl flex-col items-center gap-5">
        <div
          onClick={() => {
            onClose();
            onOpenDetail(current);
          }}
          className="w-full cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-hover)] bg-[var(--bg-surface)] shadow-2xl transition-transform hover:scale-[1.005]"
        >
          {current.video_loop_url ? (
            <video
              src={current.video_loop_url}
              poster={current.thumb_url ?? undefined}
              autoPlay
              loop
              muted
              playsInline
              className="max-h-[54vh] w-full bg-black object-contain"
            />
          ) : current.thumb_url ? (
            <img
              src={current.thumb_url}
              alt={current.title}
              referrerPolicy="no-referrer"
              className="max-h-[54vh] w-full bg-black/30 object-contain"
            />
          ) : (
            <div className="p-8">
              <p className="font-mono-code max-h-[46vh] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                {current.content || current.summary || current.title}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] px-6 py-4">
            <div className="min-w-0">
              <h3 className="font-serif-editorial truncate text-2xl text-[var(--text-primary)]">
                {current.title}
              </h3>
              <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                {current.author_handle || current.author || current.block_type}
              </p>
            </div>

            {current.url && (
              <a
                href={current.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <span>Original</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Controles inferiores */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {isAdmin && (
          <button
            type="button"
            onClick={() => onToggleFavorite(current)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
              current.is_favorite
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${current.is_favorite ? "fill-current" : ""}`}
            />
            <span>{current.is_favorite ? "Favorito" : "Favoritar"}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onClose();
            onSameVibe(current);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#5e6ad2]/50 bg-[#5e6ad2]/20 px-4 py-2 text-xs font-medium text-[#c7ceff] transition-colors hover:bg-[#5e6ad2]/35"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Same Vibe</span>
        </button>

        <button
          type="button"
          onClick={pickRandom}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-5 py-2 text-xs font-semibold text-[var(--bg-canvas)] transition-opacity hover:opacity-90"
        >
          <span>Próximo</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
