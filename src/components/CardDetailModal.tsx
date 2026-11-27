"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  Lock,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  BLOCKS,
  COLOR_SWATCHES,
  type BlockType,
  type Card,
  type ColorBucket,
  type UpdateCardInput,
} from "@/types/card";
import { getDomainLabel } from "@/lib/metadata";
import { findSameVibeCards } from "@/lib/vibe";

interface CardDetailModalProps {
  card: Card | null;
  allCards: Card[];
  isAdmin: boolean;
  onClose: () => void;
  onRequestLogin: () => void;
  onSameVibe: (card: Card) => void;
  onSelectCard: (card: Card) => void;
  onUpdate: (id: string, patch: UpdateCardInput) => Promise<Card>;
  onDelete: (id: string) => Promise<void>;
  onFilterByTag: (tag: string) => void;
  onFilterByColor: (color: ColorBucket) => void;
}

export function CardDetailModal({
  card,
  allCards,
  isAdmin,
  onClose,
  onRequestLogin,
  onSameVibe,
  onSelectCard,
  onUpdate,
  onDelete,
  onFilterByTag,
  onFilterByColor,
}: CardDetailModalProps) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [blockType, setBlockType] = useState<BlockType>("link");
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "dirty" | "saved">("idle");
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [readingMode, setReadingMode] = useState(false);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<{ title: string; content: string; summary: string }>({
    title: "",
    content: "",
    summary: "",
  });

  useEffect(() => {
    if (!card) return;
    const initTitle = card.title;
    const initSummary = card.summary || "";
    const initContent = card.content || "";
    setTitle(initTitle);
    setSummary(initSummary);
    setContent(initContent);
    setTags(card.tags || []);
    setBlockType(card.block_type);
    setNewTag("");
    setSaveStatus("idle");
    setReadingMode(false);
    lastSavedRef.current = {
      title: initTitle,
      content: initContent,
      summary: initSummary,
    };
  }, [card]);

  useEffect(() => {
    if (!card) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [card, onClose]);

  const relatedVibes = useMemo(() => {
    if (!card) return [];
    return findSameVibeCards(card, allCards, 4);
  }, [card, allCards]);

  const persistCardEdits = useCallback(
    async (
      targetCard: Card,
      nextTitle: string,
      nextSummary: string,
      nextContent: string
    ) => {
      if (!isAdmin) return;
      const trimmedTitle = nextTitle.trim() || targetCard.title;
      const trimmedContent = nextContent.trim();
      const computedSummary =
        targetCard.block_type === "note"
          ? trimmedContent.length > 140
            ? `${trimmedContent.slice(0, 140)}...`
            : null
          : nextSummary.trim() || null;

      if (
        trimmedTitle === lastSavedRef.current.title &&
        nextContent === lastSavedRef.current.content &&
        (targetCard.block_type === "note" ||
          nextSummary === lastSavedRef.current.summary)
      ) {
        return;
      }

      setSaving(true);
      try {
        await onUpdate(targetCard.id, {
          title: trimmedTitle,
          summary: computedSummary,
          content: trimmedContent || null,
          tags,
          block_type: blockType,
        });
        lastSavedRef.current = {
          title: trimmedTitle,
          content: nextContent,
          summary: nextSummary,
        };
        setSaveStatus("saved");
      } finally {
        setSaving(false);
      }
    },
    [isAdmin, onUpdate, tags, blockType]
  );

  useEffect(() => {
    if (!card || !isAdmin || card.block_type !== "note") return;

    const isDirty =
      title !== lastSavedRef.current.title ||
      content !== lastSavedRef.current.content;

    if (!isDirty) return;

    setSaveStatus("dirty");
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      void persistCardEdits(card, title, summary, content);
    }, 900);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [card, isAdmin, title, content, summary, persistCardEdits]);

  if (!card) return null;

  const domain = getDomainLabel(card.url);
  const blockLabel =
    BLOCKS.find((b) => b.key === card.block_type)?.label || card.block_type;
  const hasArticleContent =
    card.block_type === "link" && Boolean(card.content && card.content.length > 160);

  const handleSaveChanges = async () => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    await persistCardEdits(card, title, summary, content);
  };

  const handleAddTag = async () => {
    const normalized = newTag.trim().toLowerCase().replace(/^#/, "");
    if (!normalized || tags.includes(normalized)) {
      setNewTag("");
      return;
    }
    const next = [...tags, normalized];
    setTags(next);
    setNewTag("");
    if (isAdmin) {
      await onUpdate(card.id, { tags: next });
    }
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    const next = tags.filter((t) => t !== tagToRemove);
    setTags(next);
    if (isAdmin) {
      await onUpdate(card.id, { tags: next });
    }
  };

  const handleCopyPrompt = async () => {
    const text = content || summary || title;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignora
    }
  };

  const handleDelete = async () => {
    if (!isAdmin || deleting) return;
    setDeleting(true);
    try {
      await onDelete(card.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={card.title}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative grid max-h-[90vh] w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-[var(--border-hover)] bg-[var(--bg-surface)] shadow-2xl lg:grid-cols-[1.35fr_1fr]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes"
          className="absolute top-3.5 right-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Coluna Esquerda: Mídia / Player / Editor / Modo Leitura + Same Vibe */}
        <div className="flex max-h-[56vh] flex-col justify-between gap-4 overflow-y-auto border-b border-[var(--border-subtle)] bg-black/35 p-5 lg:max-h-[90vh] lg:border-r lg:border-b-0">
          <div className="flex flex-1 flex-col items-center justify-center">
            {card.block_type === "3d" && (
              <div className="flex w-full flex-col gap-3">
                {card.video_loop_url ? (
                  <video
                    src={card.video_loop_url}
                    poster={card.thumb_url ?? undefined}
                    controls
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="max-h-[56vh] w-full rounded-xl bg-black object-contain"
                  />
                ) : card.thumb_url ? (
                  <img
                    src={card.thumb_url}
                    alt={card.title}
                    referrerPolicy="no-referrer"
                    className="max-h-[56vh] w-full rounded-xl object-contain"
                  />
                ) : (
                  <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-hover)] p-8 text-center">
                    <p className="text-sm text-[var(--text-secondary)]">
                      Prévia em vídeo ainda não gerada para este item 3D.
                    </p>
                  </div>
                )}

                {card.url && (
                  <a
                    href={card.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90"
                  >
                    <span>Abrir cena 3D interativa</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}

            {card.block_type === "video" && (
              <div className="flex w-full flex-col gap-3">
                {card.embed_url ? (
                  <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
                    <iframe
                      src={card.embed_url}
                      title={card.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full border-0"
                    />
                  </div>
                ) : card.thumb_url ? (
                  <img
                    src={card.thumb_url}
                    alt={card.title}
                    className="max-h-[56vh] w-full rounded-xl object-contain"
                  />
                ) : null}

                {card.url && (
                  <a
                    href={card.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--border-hover)] px-4 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                  >
                    <span>
                      Abrir no{" "}
                      {card.platform === "instagram"
                        ? "Instagram"
                        : domain.includes("facebook")
                          ? "Facebook"
                          : "YouTube"}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}

            {card.block_type === "prompt_x" && (
              <div className="flex w-full flex-col gap-4 self-start">
                {card.thumb_url && (
                  <img
                    src={card.thumb_url}
                    alt={card.title}
                    className="max-h-64 w-full rounded-xl object-cover"
                  />
                )}

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-code text-[11px] text-[var(--text-tertiary)] uppercase">
                      Prompt completo
                    </span>
                    <div className="flex items-center gap-2">
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleSaveChanges}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hover)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                        >
                          <Save className="h-3 w-3" />
                          <span>Salvar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleCopyPrompt}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                          copied
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                        }`}
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Prompt copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copiar prompt</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  {isAdmin ? (
                    <textarea
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      rows={8}
                      className="font-mono-code w-full resize-y bg-transparent text-[13px] leading-relaxed text-[var(--text-primary)] focus:outline-none"
                    />
                  ) : (
                    <pre className="font-mono-code whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--text-primary)]">
                      {content || summary || title}
                    </pre>
                  )}
                </div>
              </div>
            )}

            {card.block_type === "note" && (
              <div className="flex w-full flex-col gap-3 self-stretch">
                {isAdmin ? (
                  <div className="flex h-full flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                      <span className="font-mono-code text-[10px] tracking-wider text-[var(--accent)] uppercase">
                        Editor da nota
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-[11px] text-[var(--text-tertiary)]">
                          {saving
                            ? "Salvando..."
                            : saveStatus === "dirty"
                              ? "Alterações pendentes"
                              : saveStatus === "saved"
                                ? "Salvo"
                                : ""}
                        </span>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleSaveChanges}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-3 py-1 text-xs font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90 disabled:opacity-40"
                        >
                          {saving ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Save className="h-3 w-3" />
                          )}
                          <span>Salvar</span>
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Título da nota..."
                      className="font-serif-editorial w-full bg-transparent text-2xl leading-tight text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none sm:text-3xl"
                    />

                    <textarea
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                          e.preventDefault();
                          void handleSaveChanges();
                        }
                      }}
                      placeholder="Escreva livremente..."
                      className="min-h-[260px] w-full flex-1 resize-y bg-transparent text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6">
                    <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[var(--text-primary)]">
                      {content || summary || card.title}
                    </p>
                  </div>
                )}
              </div>
            )}

            {(card.block_type === "link" || card.block_type === "image") && (
              <div className="flex w-full flex-col gap-3">
                {readingMode && hasArticleContent ? (
                  <article className="max-h-[56vh] w-full overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6">
                    <h3 className="font-serif-editorial mb-4 text-3xl leading-snug text-[var(--text-primary)]">
                      {card.title}
                    </h3>
                    <div className="max-w-[65ch] whitespace-pre-wrap text-[15px] leading-7 text-[var(--text-secondary)]">
                      {card.content}
                    </div>
                  </article>
                ) : card.thumb_url ? (
                  <img
                    src={card.thumb_url}
                    alt={card.title}
                    className="max-h-[56vh] w-full rounded-xl object-contain"
                  />
                ) : (
                  <div className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6">
                    <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[var(--text-primary)]">
                      {content || summary || card.title}
                    </p>
                  </div>
                )}

                {hasArticleContent && (
                  <button
                    type="button"
                    onClick={() => setReadingMode((r) => !r)}
                    className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--border-hover)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>
                      {readingMode ? "Ver miniatura" : "Modo leitura (backup)"}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Rodapé estilo MyMind: bolinhas da paleta + botão ✦ Same Vibe */}
          <div className="flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(card.colors ?? []).slice(0, 5).map((hex) => (
                  <span
                    key={hex}
                    title={hex}
                    style={{ backgroundColor: hex }}
                    className="h-4 w-4 rounded-full border border-white/20"
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSameVibe(card);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#5e6ad2]/50 bg-[#5e6ad2]/20 px-3.5 py-1.5 text-xs font-medium text-[#c7ceff] transition-colors hover:bg-[#5e6ad2]/35"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Same Vibe</span>
              </button>
            </div>

            {relatedVibes.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {relatedVibes.map(({ card: rel }) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectCard(rel)}
                    title={rel.title}
                    className="group relative aspect-[16/10] overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-left hover:border-[var(--border-hover)]"
                  >
                    {rel.thumb_url ? (
                      <img
                        src={rel.thumb_url}
                        alt={rel.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className="flex h-full w-full items-end p-1.5"
                        style={{
                          background: `linear-gradient(135deg, ${
                            rel.colors?.[0] || "#1b1d24"
                          }, ${rel.colors?.[1] || "#5e6ad2"}44)`,
                        }}
                      >
                        <span className="line-clamp-2 text-[9px] text-white/80">
                          {rel.title}
                        </span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Coluna Direita: Metadados & Edição */}
        <div className="flex max-h-[34vh] flex-col justify-between overflow-y-auto p-6 lg:max-h-[90vh]">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <span className="font-mono-code rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                {blockLabel}
              </span>
              {card.author && (
                <span className="text-xs text-[var(--text-secondary)]">
                  {card.author_handle || card.author}
                </span>
              )}
              {domain && (
                <span className="font-mono-code text-[11px] text-[var(--text-tertiary)]">
                  · {domain}
                </span>
              )}
            </div>

            {card.block_type !== "note" &&
              (isAdmin ? (
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={handleSaveChanges}
                  className="font-serif-editorial w-full bg-transparent text-2xl leading-tight text-[var(--text-primary)] focus:outline-none sm:text-3xl"
                />
              ) : (
                <h2 className="font-serif-editorial text-2xl leading-tight text-[var(--text-primary)] sm:text-3xl">
                  {card.title}
                </h2>
              ))}

            {card.block_type === "note" && !isAdmin && (
              <h2 className="font-serif-editorial text-2xl leading-tight text-[var(--text-primary)] sm:text-3xl">
                {card.title}
              </h2>
            )}

            {card.block_type !== "note" && (
              <div className="flex flex-col gap-1.5">
                <label className="font-mono-code text-[10px] tracking-wider text-[var(--text-tertiary)] uppercase">
                  Anotações & Resumo
                </label>
                {isAdmin ? (
                  <textarea
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    onBlur={handleSaveChanges}
                    rows={3}
                    placeholder="Adicione suas notas sobre esta referência..."
                    className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[13px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--border-hover)] focus:outline-none"
                  />
                ) : (
                  <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    {card.summary || "Sem anotações adicionais."}
                  </p>
                )}
              </div>
            )}

            {/* Tags */}
            <div className="flex flex-col gap-2">
              <span className="font-mono-code text-[10px] tracking-wider text-[var(--text-tertiary)] uppercase">
                Tags
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-mono-code inline-flex items-center gap-1 rounded-md bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-secondary)]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onFilterByTag(tag);
                        onClose();
                      }}
                      className="hover:text-[var(--text-primary)]"
                    >
                      #{tag}
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`Remover tag ${tag}`}
                        className="text-[var(--text-tertiary)] hover:text-red-400"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}

                {isAdmin && (
                  <div className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-0.5">
                    <input
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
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
                )}
              </div>
            </div>

            {/* Paleta de cores detectadas */}
            {card.color_buckets?.length > 0 && (
              <div className="flex flex-col gap-2">
                <span className="font-mono-code text-[10px] tracking-wider text-[var(--text-tertiary)] uppercase">
                  Cores dominantes (clique para filtrar)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {card.color_buckets.map((bucket) => {
                    const swatch = COLOR_SWATCHES.find((s) => s.key === bucket);
                    if (!swatch) return null;
                    return (
                      <button
                        key={bucket}
                        type="button"
                        onClick={() => {
                          onFilterByColor(bucket);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/20"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span>{swatch.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Mover bloco (Admin) */}
            {isAdmin && (
              <div className="flex items-center gap-2 pt-1">
                <label
                  htmlFor="modal-block-select"
                  className="font-mono-code text-[10px] tracking-wider text-[var(--text-tertiary)] uppercase"
                >
                  Bloco:
                </label>
                <select
                  id="modal-block-select"
                  value={blockType}
                  onChange={async (e) => {
                    const next = e.target.value as BlockType;
                    setBlockType(next);
                    await onUpdate(card.id, { block_type: next });
                  }}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-primary)] focus:outline-none"
                >
                  {BLOCKS.filter((b) => b.key !== "all").map((b) => (
                    <option key={b.key} value={b.key}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Rodapé de ações */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex items-center gap-2">
              {card.url && (
                <a
                  href={card.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
                >
                  <span>Original</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              )}

              {saving && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-tertiary)]">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Salvando...
                </span>
              )}
            </div>

            {isAdmin ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(card.id, { is_favorite: !card.is_favorite })
                  }
                  title={
                    card.is_favorite ? "Remover favorito" : "Marcar favorito"
                  }
                  className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                    card.is_favorite
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      card.is_favorite ? "fill-current" : ""
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdate(card.id, { is_private: !card.is_private })
                  }
                  title={
                    card.is_private ? "Tornar público" : "Tornar privado"
                  }
                  className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                    card.is_private
                      ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {card.is_private ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  title="Excluir card"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onRequestLogin}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hover)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
              >
                <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Entrar para editar</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
