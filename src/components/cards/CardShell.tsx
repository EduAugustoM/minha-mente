"use client";

import React from "react";
import { Heart, Lock } from "lucide-react";
import type { Card } from "@/types/card";

interface CardShellProps {
  card: Card;
  onOpen: () => void;
  onToggleFavorite: () => void;
  isAdmin: boolean;
  children: React.ReactNode;
  className?: string;
}

export function CardShell({
  card,
  onOpen,
  onToggleFavorite,
  isAdmin,
  children,
  className = "",
}: CardShellProps) {
  return (
    <article
      className={`group relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-hover)] hover:bg-[var(--bg-surface-hover)] hover:shadow-[var(--shadow-card)] ${className}`}
    >
      {/* Área clicável principal */}
      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen();
          }
        }}
        className="cursor-pointer focus:outline-none"
      >
        {children}
      </div>

      {/* Botões flutuantes discretos no canto superior direito */}
      <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
        {card.is_private && (
          <span
            title="Privado"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-amber-300 backdrop-blur-md"
          >
            <Lock className="h-3.5 w-3.5" />
          </span>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            aria-label={
              card.is_favorite ? "Remover dos favoritos" : "Favoritar item"
            }
            aria-pressed={card.is_favorite}
            className={`pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition-all ${
              card.is_favorite
                ? "bg-[var(--accent)] text-white opacity-100"
                : "bg-black/50 text-white/80 opacity-0 group-hover:opacity-100 hover:bg-black/75 hover:text-white"
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${card.is_favorite ? "fill-current" : ""}`}
            />
          </button>
        )}
      </div>
    </article>
  );
}
