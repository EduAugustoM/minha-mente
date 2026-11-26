"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { BLOCKS, type BlockType } from "@/types/card";

interface EditorialHeaderProps {
  query: string;
  onQueryChange: (q: string) => void;
  activeBlock: BlockType | "all";
  onBlockChange: (block: BlockType | "all") => void;
  countsByBlock: Record<BlockType | "all", number>;
  mode: "supabase" | "local";
}

export function EditorialHeader({
  query,
  onQueryChange,
  activeBlock,
  onBlockChange,
  countsByBlock,
  mode,
}: EditorialHeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (document.activeElement?.tagName || "").toUpperCase()
        )
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

        {/* Abas dos Blocos + Indicador discreto de modo */}
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <div className="flex items-center gap-2 text-[11px] text-[var(--text-tertiary)]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5">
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
