"use client";

import React, { useState } from "react";
import { Layers, Plus, Trash2, X } from "lucide-react";
import { matchesSmartSpace, type SmartSpace } from "@/lib/spaces";
import type { BlockType, Card, ColorBucket } from "@/types/card";

interface SpacesDrawerProps {
  open: boolean;
  cards: Card[];
  spaces: SmartSpace[];
  activeSpaceId: string | null;
  currentFilterSummary: {
    block: BlockType | "all";
    tag: string;
    color: ColorBucket | "";
    query: string;
  };
  onSelectSpace: (space: SmartSpace | null) => void;
  onCreateSpace: (name: string) => void;
  onDeleteSpace: (id: string) => void;
  onClose: () => void;
}

export function SpacesDrawer({
  open,
  cards,
  spaces,
  activeSpaceId,
  currentFilterSummary,
  onSelectSpace,
  onCreateSpace,
  onDeleteSpace,
  onClose,
}: SpacesDrawerProps) {
  const [newName, setNewName] = useState("");

  if (!open) return null;

  const canSaveCurrent = Boolean(
    currentFilterSummary.block !== "all" ||
      currentFilterSummary.tag ||
      currentFilterSummary.color ||
      currentFilterSummary.query.trim()
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateSpace(newName.trim());
    setNewName("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Espaços Inteligentes"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-sm flex-col justify-between border-r border-[var(--border-hover)] bg-[var(--bg-surface)] p-6 shadow-2xl"
      >
        <div className="flex flex-col gap-5 overflow-y-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                <Layers className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-serif-editorial text-2xl text-[var(--text-primary)]">
                  Espaços Inteligentes
                </h2>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Coleções dinâmicas sem pastas manuais
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Espaços"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {spaces.map((space) => {
              const count = cards.filter((c) => matchesSmartSpace(c, space)).length;
              const isActive = activeSpaceId === space.id;
              return (
                <div
                  key={space.id}
                  className={`group flex items-start justify-between gap-2 rounded-xl border p-3.5 transition-colors ${
                    isActive
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-hover)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSpace(isActive ? null : space);
                      onClose();
                    }}
                    className="flex-1 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {space.name}
                      </span>
                      <span className="font-mono-code text-[11px] text-[var(--text-tertiary)]">
                        {count}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {space.description}
                    </p>
                  </button>

                  {!space.isBuiltin && (
                    <button
                      type="button"
                      onClick={() => onDeleteSpace(space.id)}
                      title="Remover espaço"
                      aria-label={`Remover ${space.name}`}
                      className="mt-0.5 text-[var(--text-tertiary)] hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Salvar filtro atual como novo Espaço */}
        <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
          {canSaveCurrent ? (
            <form onSubmit={handleCreate} className="flex flex-col gap-2">
              <span className="font-mono-code text-[10px] tracking-wider text-[var(--text-tertiary)] uppercase">
                Salvar filtro atual como Espaço
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nome do espaço..."
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--border-hover)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newName.trim()}
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--text-primary)] px-3 py-2 text-xs font-medium text-[var(--bg-canvas)] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Salvar</span>
                </button>
              </div>
            </form>
          ) : (
            <p className="text-[11px] leading-relaxed text-[var(--text-tertiary)]">
              Dica: filtre por bloco, cor, tag ou busca e abra aqui para salvar
              como um novo Espaço Inteligente.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
