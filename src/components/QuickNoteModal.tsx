"use client";

import React, { useEffect, useRef, useState } from "react";
import { CornerDownLeft, Eye, EyeOff, Loader2, Plus, X } from "lucide-react";

export interface QuickNotePayload {
  title?: string;
  content: string;
  tags: string[];
  is_private: boolean;
}

interface QuickNoteModalProps {
  open: boolean;
  initialTitle?: string;
  initialContent?: string;
  isAdmin: boolean;
  onClose: () => void;
  onSave: (payload: QuickNotePayload) => Promise<void>;
}

export function QuickNoteModal({
  open,
  initialTitle = "",
  initialContent = "",
  isAdmin,
  onClose,
  onSave,
}: QuickNoteModalProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<string[]>(["nota"]);
  const [newTag, setNewTag] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(initialTitle);
    setContent(initialContent);
    setTags(["nota"]);
    setNewTag("");
    setIsPrivate(false);
    setError(null);
    const id = setTimeout(() => {
      contentRef.current?.focus();
    }, 30);
    return () => clearTimeout(id);
  }, [open, initialTitle, initialContent]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const trimmedContent = content.trim();

  const handleAddTag = () => {
    const cleaned = newTag
      .split(",")
      .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
      .filter(Boolean);
    if (cleaned.length > 0) {
      setTags((prev) => Array.from(new Set([...prev, ...cleaned])));
    }
    setNewTag("");
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!trimmedContent || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: title.trim() || undefined,
        content: trimmedContent,
        tags,
        is_private: isPrivate,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar nota.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Nova nota rápida"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-2xl flex-col gap-4 rounded-2xl border border-[var(--border-hover)] bg-[var(--bg-surface)] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono-code text-[11px] font-medium tracking-[0.14em] text-[var(--accent)] uppercase">
            Nova nota rápida
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título da nota (opcional)..."
          className="font-serif-editorial w-full bg-transparent text-2xl text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none sm:text-3xl"
        />

        <textarea
          ref={contentRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="Escreva sua ideia, resumo, referência ou cole um link..."
          rows={9}
          className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--border-hover)] focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="font-mono-code inline-flex items-center gap-1 rounded-md bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-secondary)]"
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() =>
                    setTags((prev) => prev.filter((item) => item !== tag))
                  }
                  aria-label={`Remover tag ${tag}`}
                  className="text-[var(--text-tertiary)] hover:text-red-400"
                >
                  ×
                </button>
              </span>
            ))}

            <div className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-0.5">
              <input
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="nova tag"
                className="font-mono-code w-20 bg-transparent text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddTag}
                aria-label="Adicionar tag"
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsPrivate((prev) => !prev)}
            aria-pressed={isPrivate}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
              isPrivate
                ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {isPrivate ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span>{isPrivate ? "Privada" : "Pública"}</span>
          </button>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
          <span className="font-mono-code text-[11px] text-[var(--text-tertiary)]">
            Ctrl+Enter para salvar
          </span>
          <button
            type="submit"
            disabled={!trimmedContent || saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CornerDownLeft className="h-3.5 w-3.5" />
            )}
            <span>{isAdmin ? "Salvar nota" : "Entrar e salvar"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
