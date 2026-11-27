"use client";

import React, { useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";
import { BLOCKS, type BlockType } from "@/types/card";

interface EditorialHeaderProps {
  query: string;
  onQueryChange: (q: string) => void;
  activeBlock: BlockType | "all";
  onBlockChange: (block: BlockType | "all") => void;
  countsByBlock: Record<BlockType | "all", number>;
  mode: "supabase" | "local";
  onOpenQuickNote: () => void;
}

export function EditorialHeader({
  query,
  onQueryChange,
  activeBlock,
  onBlockChange,
  countsByBlock,
  mode,
  onOpenQuickNote,
}: EditorialHeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (document.activeElement?.tagName || "").toUpperCase();
      if (["INPUT", "TEXTAREA", "SELECT"].includes(targetTag)) return;

      if (e.key === "/") {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (
        (e.key === "n" || e.key === "N") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        onOpenQuickNote();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenQuickNote]);

  return (
    <header id="top" className="pt-6 pb-4 sm:pt-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        {/* Busca editorial estilo MyMind */}
        <div className="relative flex-1 max-w-2xl">
          <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-2 transition-colors focus-within:border-[var(--border-hover)]">
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Buscar na minha mente..."
              aria-label="Buscar na minha mente"
              className="font-serif-editorial w-full bg-transparent text-3xl italic tracking-tight text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none sm:text-5xl"
            />
            {query ? (
              <button
                type="button"
                onClick={() => onQueryChange("")}
                aria-label="Limpar busca"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd className="font-mono-code hidden shrink-0 rounded-md border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-tertiary)] sm:inline-block">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Abas dos Blocos + Nova Nota + Indicador de modo */}
        <div className="flex flex-col items-start gap-2.5 lg:items-end">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-tertiary)]">
            <button
              type="button"
              onClick={onOpenQuickNote}
              title="Criar nova nota rápida (tecla N)"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-white"
            >
              <Plus className="h-3 w-3" />
              <span>Nova nota</span>
              <kbd className="font-mono-code ml-0.5 hidden opacity-70 sm:inline">
                N
              </kbd>
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-2.5 py-1">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === "supabase" ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {mode === "supabase" ? "Nuvem Supabase" : "Modo Demo Local"}
            </span>
          </div>

          <nav
            aria-label="Blocos de conteúdo"
            className="flex max-w-full flex-wrap items-center gap-1.5 sm:gap-2"
          >
            {BLOCKS.map((block) => {
              const isActive = activeBlock === block.key;
              const count = countsByBlock[block.key] ?? 0;
              return (
                <button
                  key={block.key}
                  type="button"
                  onClick={() => onBlockChange(block.key)}
                  title={block.description}
                  aria-pressed={isActive}
                  className={`group inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:text-[13px] ${
                    isActive
                      ? "bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow-sm"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{block.label}</span>
                  <span
                    className={`font-mono-code text-[10px] ${
                      isActive
                        ? "opacity-75"
                        : "text-[var(--text-tertiary)] group-hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
