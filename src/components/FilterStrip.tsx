"use client";

import React from "react";
import { Heart, RotateCcw } from "lucide-react";
import { COLOR_SWATCHES, type ColorBucket, type SortOption } from "@/types/card";

interface FilterStripProps {
  totalVisible: number;
  availableTags: string[];
  selectedTag: string;
  onTagChange: (tag: string) => void;
  selectedColor: ColorBucket | "";
  onColorChange: (color: ColorBucket | "") => void;
  favoritesOnly: boolean;
  onToggleFavoritesOnly: () => void;
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
  onClearFilters: () => void;
  hasActiveFilters: boolean;
}

export function FilterStrip({
  totalVisible,
  availableTags,
  selectedTag,
  onTagChange,
  selectedColor,
  onColorChange,
  favoritesOnly,
  onToggleFavoritesOnly,
  sort,
  onSortChange,
  onClearFilters,
  hasActiveFilters,
}: FilterStripProps) {
  return (
    <section
      aria-label="Filtros e refinamentos"
      className="mb-6 flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Swatches de cor inspirados no swipe.alanicolas */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-code mr-1 text-[11px] text-[var(--text-tertiary)]">
            {totalVisible} {totalVisible === 1 ? "item" : "itens"}
          </span>

          <div
            className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1"
            role="group"
            aria-label="Filtrar por cor dominante"
          >
            {COLOR_SWATCHES.map((swatch) => {
              const active = selectedColor === swatch.key;
              return (
                <button
                  key={swatch.key}
                  type="button"
                  title={swatch.label}
                  aria-label={`Cor ${swatch.label}`}
                  aria-pressed={active}
                  onClick={() => onColorChange(active ? "" : swatch.key)}
                  style={{ backgroundColor: swatch.hex }}
                  className={`h-3.5 w-3.5 rounded-full border transition-transform ${
                    active
                      ? "scale-125 border-[var(--text-primary)] ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]"
                      : "border-white/20 hover:scale-110"
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleFavoritesOnly}
            aria-pressed={favoritesOnly}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
              favoritesOnly
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Heart className={`h-3 w-3 ${favoritesOnly ? "fill-current" : ""}`} />
            <span>Favoritos</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Limpar</span>
            </button>
          )}
        </div>

        {/* Ordenação */}
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="sort-select">
            Ordenar por
          </label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-secondary)] focus:border-[var(--border-hover)] focus:outline-none"
          >
            <option value="recent">Recentes</option>
            <option value="favorites">Favoritos primeiro</option>
            <option value="az">A–Z</option>
            <option value="random">Serendipidade</option>
          </select>
        </div>
      </div>

      {/* Chips de tags mais frequentes */}
      {availableTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {availableTags.slice(0, 12).map((tag) => {
            const active = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onTagChange(active ? "" : tag)}
                aria-pressed={active}
                className={`font-mono-code rounded-md px-2 py-0.5 text-[11px] transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
