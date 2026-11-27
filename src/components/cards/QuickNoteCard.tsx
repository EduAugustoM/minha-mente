"use client";

import React, { useState } from "react";
import { CornerDownLeft, Link2, Loader2, Maximize2 } from "lucide-react";

interface QuickNoteCardProps {
  isAdmin: boolean;
  onSave: (payload: { title?: string; content: string }) => Promise<void>;
  onExpand: (draft: { title: string; content: string }) => void;
}

export function QuickNoteCard({
  isAdmin,
  onSave,
  onExpand,
}: QuickNoteCardProps) {
  const [title, setTitle] = useState("");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = value.trim();
  const isUrl = /^https?:\/\/\S+$/i.test(trimmed);

  const handleSubmit = async () => {
    if (!trimmed || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: !isUrl && title.trim() ? title.trim() : undefined,
        content: trimmed,
      });
      setTitle("");
      setValue("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-[214px] flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors focus-within:border-[var(--accent)]">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-code text-[10px] font-medium tracking-[0.14em] text-[var(--accent)] uppercase">
            Nova nota rápida
          </span>

          <div className="flex items-center gap-1.5">
            {isUrl && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] text-[var(--accent)]">
                <Link2 className="h-2.5 w-2.5" />
                Link
              </span>
            )}
            <button
              type="button"
              onClick={() => onExpand({ title, content: value })}
              title="Expandir editor de nota"
              aria-label="Expandir editor de nota"
              className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        {!isUrl && (
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título (opcional)"
            className="font-serif-editorial w-full bg-transparent text-lg text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
        )}

        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              handleSubmit();
            } else if (isUrl && e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="Escreva uma nota ou cole um link..."
          rows={4}
          className="font-mono-code w-full resize-none bg-transparent text-[13px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
        <span className="truncate text-[11px] text-[var(--text-tertiary)]">
          {error ? (
            <span className="text-red-400">{error}</span>
          ) : isUrl ? (
            "Enter para salvar"
          ) : (
            "Ctrl+Enter"
          )}
        </span>
        <button
          type="button"
          disabled={!trimmed || saving}
          onClick={handleSubmit}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--text-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--bg-canvas)] transition-opacity disabled:opacity-30"
        >
          {saving ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <CornerDownLeft className="h-3 w-3" />
          )}
          <span>{isAdmin ? "Salvar" : "Entrar e salvar"}</span>
        </button>
      </div>
    </div>
  );
}
