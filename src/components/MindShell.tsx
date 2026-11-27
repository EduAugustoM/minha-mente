"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Layers, Loader2, Sparkles, UploadCloud, X } from "lucide-react";
import type {
  BlockType,
  Card,
  ColorBucket,
  SortOption,
  UpdateCardInput,
} from "@/types/card";
import { MotionProvider } from "@/components/MotionContext";
import { LeftRail } from "@/components/LeftRail";
import { EditorialHeader } from "@/components/EditorialHeader";
import { FilterStrip } from "@/components/FilterStrip";
import { MasonryGrid } from "@/components/MasonryGrid";
import { CardDetailModal } from "@/components/CardDetailModal";
import { AdminLoginModal } from "@/components/AdminLoginModal";
import { QuickNoteModal, type QuickNotePayload } from "@/components/QuickNoteModal";
import { SpacesDrawer } from "@/components/SpacesDrawer";
import { SerendipityModal } from "@/components/SerendipityModal";
import { findSameVibeCards } from "@/lib/vibe";
import {
  BUILTIN_SPACES,
  matchesSmartSpace,
  type SmartSpace,
} from "@/lib/spaces";

interface MindShellProps {
  initialCards: Card[];
  initialMode: "supabase" | "local";
  initialIsAdmin: boolean;
}

interface PendingQuickDraft {
  title?: string;
  content: string;
  tags?: string[];
  is_private?: boolean;
}

const CUSTOM_SPACES_KEY = "minha-mente:spaces";

export function MindShell({
  initialCards,
  initialMode,
  initialIsAdmin,
}: MindShellProps) {
  const [cards, setCards] = useState<Card[]>(initialCards);
  const [mode] = useState<"supabase" | "local">(initialMode);
  const [isAdmin, setIsAdmin] = useState(initialIsAdmin);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const [query, setQuery] = useState("");
  const [activeBlock, setActiveBlock] = useState<BlockType | "all">("all");
  const [selectedTag, setSelectedTag] = useState("");
  const [selectedColor, setSelectedColor] = useState<ColorBucket | "">("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sort, setSort] = useState<SortOption>("recent");
  const [shuffleSeed] = useState(0);

  const [sameVibeSource, setSameVibeSource] = useState<Card | null>(null);
  const [spacesOpen, setSpacesOpen] = useState(false);
  const [customSpaces, setCustomSpaces] = useState<SmartSpace[]>([]);
  const [activeSpace, setActiveSpace] = useState<SmartSpace | null>(null);
  const [serendipityOpen, setSerendipityOpen] = useState(false);

  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [loginReason, setLoginReason] = useState<string | null>(null);

  const [quickNoteModalOpen, setQuickNoteModalOpen] = useState(false);
  const [quickNoteDraft, setQuickNoteDraft] = useState<{
    title: string;
    content: string;
  }>({ title: "", content: "" });
  const [pendingNoteDraft, setPendingNoteDraft] =
    useState<PendingQuickDraft | null>(null);
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [visibleCount, setVisibleCount] = useState(24);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("minha-mente:theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      }
      const savedSpaces = localStorage.getItem(CUSTOM_SPACES_KEY);
      if (savedSpaces) {
        const parsed = JSON.parse(savedSpaces) as SmartSpace[];
        if (Array.isArray(parsed)) setCustomSpaces(parsed);
      }
    } catch {
      // ignora
    }
  }, []);

  const allSpaces = useMemo(
    () => [...BUILTIN_SPACES, ...customSpaces],
    [customSpaces]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("minha-mente:theme", next);
      } catch {
        // ignora
      }
      return next;
    });
  }, []);

  const refreshAll = useCallback(async () => {
    const res = await fetch("/api/cards", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      cards: Card[];
      isAdmin: boolean;
    };
    setCards(data.cards);
    setIsAdmin(data.isAdmin);
  }, []);

  const uploadFile = useCallback(async (file: File) => {
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { card?: Card; error?: string };
      if (!res.ok || !data.card) {
        throw new Error(data.error || "Falha ao enviar arquivo.");
      }
      setCards((prev) => [data.card!, ...prev]);
    } finally {
      setUploadingFile(false);
    }
  }, []);

  // Suporte global a Ctrl+V de imagens e Drag & Drop
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imageItem = items.find((item) => item.type.startsWith("image/"));
      if (!imageItem) return;
      const file = imageItem.getAsFile();
      if (!file) return;
      e.preventDefault();

      if (!isAdmin && mode === "supabase") {
        setPendingUploadFile(file);
        setLoginReason("Entre com sua conta para salvar a imagem colada.");
        setAdminModalOpen(true);
        return;
      }
      void uploadFile(file);
    };

    const handleDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes("Files")) {
        e.preventDefault();
        setIsDraggingFile(true);
      }
    };

    const handleDragLeave = (e: DragEvent) => {
      if (e.relatedTarget === null) {
        setIsDraggingFile(false);
      }
    };

    const handleDrop = (e: DragEvent) => {
      const file = e.dataTransfer?.files?.[0];
      setIsDraggingFile(false);
      if (!file) return;
      if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
        return;
      }
      e.preventDefault();

      if (!isAdmin && mode === "supabase") {
        setPendingUploadFile(file);
        setLoginReason("Entre com sua conta para salvar este arquivo.");
        setAdminModalOpen(true);
        return;
      }
      void uploadFile(file);
    };

    window.addEventListener("paste", handlePaste);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("drop", handleDrop);
    return () => {
      window.removeEventListener("paste", handlePaste);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("drop", handleDrop);
    };
  }, [isAdmin, mode, uploadFile]);

  const countsByBlock = useMemo(() => {
    const counts: Record<BlockType | "all", number> = {
      all: cards.length,
      "3d": 0,
      link: 0,
      prompt_x: 0,
      video: 0,
      image: 0,
      note: 0,
    };
    for (const c of cards) {
      counts[c.block_type] = (counts[c.block_type] ?? 0) + 1;
    }
    return counts;
  }, [cards]);

  const availableTags = useMemo(() => {
    const freq = new Map<string, number>();
    const scoped =
      activeBlock === "all"
        ? cards
        : cards.filter((c) => c.block_type === activeBlock);
    for (const c of scoped) {
      for (const t of c.tags ?? []) {
        const norm = t.trim().toLowerCase();
        if (norm) freq.set(norm, (freq.get(norm) ?? 0) + 1);
      }
    }
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [cards, activeBlock]);

  const visibleCards = useMemo(() => {
    if (sameVibeSource) {
      return findSameVibeCards(sameVibeSource, cards, 36).map((m) => m.card);
    }

    let list = [...cards];

    if (activeSpace) {
      list = list.filter((c) => matchesSmartSpace(c, activeSpace));
    }

    if (activeBlock !== "all") {
      list = list.filter((c) => c.block_type === activeBlock);
    }
    if (favoritesOnly) {
      list = list.filter((c) => c.is_favorite);
    }
    if (selectedTag) {
      const target = selectedTag.toLowerCase();
      list = list.filter((c) =>
        (c.tags ?? []).some((t) => t.toLowerCase() === target)
      );
    }
    if (selectedColor) {
      list = list.filter((c) =>
        (c.color_buckets ?? []).includes(selectedColor)
      );
    }
    if (query.trim()) {
      const terms = query.trim().toLowerCase().split(/\s+/);
      list = list.filter((c) => {
        const hay = [
          c.title,
          c.summary,
          c.content,
          c.author,
          c.author_handle,
          c.url,
          ...(c.tags ?? []),
          ...(c.stack ?? []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return terms.every((term) => hay.includes(term));
      });
    }

    if (sort === "az") {
      list.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
    } else if (sort === "favorites") {
      list.sort(
        (a, b) =>
          Number(b.is_favorite) - Number(a.is_favorite) ||
          b.created_at.localeCompare(a.created_at)
      );
    } else if (sort === "random") {
      list.sort((a, b) => {
        const ha = ((a.id.charCodeAt(0) + shuffleSeed * 31) * 2654435761) % 997;
        const hb = ((b.id.charCodeAt(0) + shuffleSeed * 31) * 2654435761) % 997;
        return ha - hb;
      });
    } else {
      list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    }

    return list;
  }, [
    cards,
    sameVibeSource,
    activeSpace,
    activeBlock,
    favoritesOnly,
    selectedTag,
    selectedColor,
    query,
    sort,
    shuffleSeed,
  ]);

  useEffect(() => {
    setVisibleCount(24);
  }, [
    activeBlock,
    favoritesOnly,
    selectedTag,
    selectedColor,
    query,
    sort,
    sameVibeSource,
    activeSpace,
  ]);

  const renderedCards = useMemo(
    () => visibleCards.slice(0, visibleCount),
    [visibleCards, visibleCount]
  );

  const hasMoreCards = visibleCount < visibleCards.length;

  useEffect(() => {
    if (!hasMoreCards || !loadMoreRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => prev + 24);
        }
      },
      { rootMargin: "300px 0px" }
    );
    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [hasMoreCards, visibleCount]);

  const hasActiveFilters = Boolean(
    query.trim() ||
      activeBlock !== "all" ||
      selectedTag ||
      selectedColor ||
      favoritesOnly ||
      sameVibeSource ||
      activeSpace
  );

  const clearFilters = () => {
    setQuery("");
    setActiveBlock("all");
    setSelectedTag("");
    setSelectedColor("");
    setFavoritesOnly(false);
    setSameVibeSource(null);
    setActiveSpace(null);
    setSort("recent");
  };

  const persistNoteOrLink = useCallback(async (payload: PendingQuickDraft) => {
    const trimmed = payload.content.trim();
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const allUrls =
      lines.length > 0 && lines.every((l) => /^https?:\/\/\S+$/i.test(l));

    if (allUrls) {
      for (const linkUrl of lines) {
        const res = await fetch("/api/cards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quickInput: linkUrl }),
        });
        const data = (await res.json()) as { card?: Card; error?: string };
        if (!res.ok || !data.card) {
          throw new Error(data.error || `Falha ao salvar ${linkUrl}`);
        }
        setCards((prev) => [data.card!, ...prev]);
      }
      return;
    }

    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        block_type: "note",
        title: payload.title,
        content: trimmed,
        tags: payload.tags?.length ? payload.tags : ["nota"],
        is_private: Boolean(payload.is_private),
      }),
    });

    const data = (await res.json()) as { card?: Card; error?: string };
    if (!res.ok || !data.card) {
      throw new Error(data.error || "Não foi possível salvar.");
    }
    setCards((prev) => [data.card!, ...prev]);
  }, []);

  const handleQuickSave = async (payload: {
    title?: string;
    content: string;
  }) => {
    if (!isAdmin && mode === "supabase") {
      setPendingNoteDraft(payload);
      setLoginReason("Entre com sua conta para salvar sua nota na nuvem.");
      setAdminModalOpen(true);
      return;
    }
    await persistNoteOrLink(payload);
  };

  const handleModalNoteSave = async (payload: QuickNotePayload) => {
    if (!isAdmin && mode === "supabase") {
      setPendingNoteDraft(payload);
      setQuickNoteModalOpen(false);
      setLoginReason("Entre com sua conta para salvar sua nota na nuvem.");
      setAdminModalOpen(true);
      return;
    }
    await persistNoteOrLink(payload);
    setQuickNoteDraft({ title: "", content: "" });
  };

  const handleAuthSuccess = async () => {
    await refreshAll();
    if (pendingNoteDraft) {
      try {
        await persistNoteOrLink(pendingNoteDraft);
      } finally {
        setPendingNoteDraft(null);
        setQuickNoteDraft({ title: "", content: "" });
      }
    }
    if (pendingUploadFile) {
      try {
        await uploadFile(pendingUploadFile);
      } finally {
        setPendingUploadFile(null);
      }
    }
    setLoginReason(null);
  };

  const handleUpdateCard = async (
    id: string,
    patch: UpdateCardInput
  ): Promise<Card> => {
    const res = await fetch(`/api/cards/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = (await res.json()) as { card?: Card; error?: string };
    if (!res.ok || !data.card) {
      throw new Error(data.error || "Erro ao atualizar card.");
    }
    setCards((prev) => prev.map((c) => (c.id === id ? data.card! : c)));
    setSelectedCard((prev) => (prev?.id === id ? data.card! : prev));
    return data.card;
  };

  const handleToggleFavorite = async (card: Card) => {
    if (!isAdmin) return;
    await handleUpdateCard(card.id, { is_favorite: !card.is_favorite });
  };

  const handleDeleteCard = async (id: string) => {
    const res = await fetch(`/api/cards/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      throw new Error(data.error || "Erro ao excluir.");
    }
    setCards((prev) => prev.filter((c) => c.id !== id));
    setSelectedCard(null);
  };

  const handleCreateCustomSpace = (name: string) => {
    const nextSpace: SmartSpace = {
      id: `custom-${Date.now()}`,
      name,
      description: [
        activeBlock !== "all" ? `Bloco: ${activeBlock}` : null,
        selectedTag ? `#${selectedTag}` : null,
        selectedColor ? `Cor: ${selectedColor}` : null,
        query.trim() ? `Busca: "${query.trim()}"` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      block: activeBlock,
      tagsAny: selectedTag ? [selectedTag] : undefined,
      color: selectedColor || undefined,
      query: query.trim() || undefined,
    };

    const nextList = [...customSpaces, nextSpace];
    setCustomSpaces(nextList);
    try {
      localStorage.setItem(CUSTOM_SPACES_KEY, JSON.stringify(nextList));
    } catch {
      // ignora
    }
    setActiveSpace(nextSpace);
  };

  const handleDeleteCustomSpace = (id: string) => {
    const nextList = customSpaces.filter((s) => s.id !== id);
    setCustomSpaces(nextList);
    try {
      localStorage.setItem(CUSTOM_SPACES_KEY, JSON.stringify(nextList));
    } catch {
      // ignora
    }
    if (activeSpace?.id === id) setActiveSpace(null);
  };

  const handleStartSameVibe = (card: Card) => {
    setActiveSpace(null);
    setSameVibeSource(card);
  };

  const showQuickNoteCard =
    !sameVibeSource &&
    !activeSpace &&
    (activeBlock === "all" || activeBlock === "note");

  return (
    <MotionProvider>
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <LeftRail
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSerendipity={() => setSerendipityOpen(true)}
          onOpenSpaces={() => setSpacesOpen(true)}
          hasActiveSpace={Boolean(activeSpace)}
          isAdmin={isAdmin}
          mode={mode}
          onOpenAdmin={() => {
            setLoginReason(null);
            setAdminModalOpen(true);
          }}
        />

        <main className="mx-auto max-w-[1680px] px-4 sm:px-8 md:pl-22">
          <EditorialHeader
            query={query}
            onQueryChange={(val) => {
              setSameVibeSource(null);
              setQuery(val);
            }}
            activeBlock={activeBlock}
            onBlockChange={(blk) => {
              setSameVibeSource(null);
              setActiveSpace(null);
              setActiveBlock(blk);
            }}
            countsByBlock={countsByBlock}
            mode={mode}
            onOpenQuickNote={() => {
              setQuickNoteDraft({ title: "", content: "" });
              setQuickNoteModalOpen(true);
            }}
          />

          <FilterStrip
            totalVisible={visibleCards.length}
            availableTags={availableTags}
            selectedTag={selectedTag}
            onTagChange={(t) => {
              setSameVibeSource(null);
              setSelectedTag(t);
            }}
            selectedColor={selectedColor}
            onColorChange={(c) => {
              setSameVibeSource(null);
              setSelectedColor(c);
            }}
            favoritesOnly={favoritesOnly}
            onToggleFavoritesOnly={() => {
              setSameVibeSource(null);
              setFavoritesOnly((f) => !f);
            }}
            sort={sort}
            onSortChange={setSort}
            onClearFilters={clearFilters}
            hasActiveFilters={hasActiveFilters}
          />

          {/* Banner ativo de Same Vibe ou Espaço Inteligente */}
          {(sameVibeSource || activeSpace || uploadingFile) && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-surface)] px-4 py-3">
              {uploadingFile ? (
                <div className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                  <span>Enviando imagem e extraindo cores...</span>
                </div>
              ) : sameVibeSource ? (
                <>
                  <div className="flex items-center gap-2.5 text-xs">
                    <Sparkles className="h-4 w-4 text-[#a8b3ff]" />
                    <span className="text-[var(--text-secondary)]">
                      Conexões <strong className="text-[var(--text-primary)]">Same Vibe</strong> baseadas em{" "}
                      <strong className="text-[var(--text-primary)]">{sameVibeSource.title}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSameVibeSource(null)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3 w-3" />
                    <span>Sair do Same Vibe</span>
                  </button>
                </>
              ) : activeSpace ? (
                <>
                  <div className="flex items-center gap-2.5 text-xs">
                    <Layers className="h-4 w-4 text-[var(--accent)]" />
                    <span className="text-[var(--text-secondary)]">
                      Espaço Inteligente:{" "}
                      <strong className="text-[var(--text-primary)]">{activeSpace.name}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSpace(null)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3 w-3" />
                    <span>Fechar espaço</span>
                  </button>
                </>
              ) : null}
            </div>
          )}

          {visibleCards.length === 0 && !showQuickNoteCard ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <p className="font-serif-editorial text-3xl italic text-[var(--text-secondary)]">
                Nada encontrado por aqui...
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-full border border-[var(--border-hover)] px-4 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
              >
                Mostrar tudo
              </button>
            </div>
          ) : (
            <>
              <MasonryGrid
                cards={renderedCards}
                showQuickNote={showQuickNoteCard}
                onQuickSave={handleQuickSave}
                onExpandQuickNote={(draft) => {
                  setQuickNoteDraft(draft);
                  setQuickNoteModalOpen(true);
                }}
                onSelectCard={setSelectedCard}
                onToggleFavorite={handleToggleFavorite}
                onTagClick={setSelectedTag}
                isAdmin={isAdmin}
              />

              {hasMoreCards && (
                <div
                  ref={loadMoreRef}
                  className="flex flex-col items-center justify-center gap-2 pb-20 pt-2"
                >
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 24)}
                    className="rounded-full border border-[var(--border-hover)] bg-[var(--bg-surface)] px-5 py-2 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                  >
                    Carregar mais ({renderedCards.length} de {visibleCards.length})
                  </button>
                </div>
              )}
            </>
          )}
        </main>

        {/* Overlay de Drag & Drop */}
        {isDraggingFile && (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md">
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[var(--accent)] bg-[var(--bg-surface)] px-10 py-8 text-center">
              <UploadCloud className="h-8 w-8 text-[var(--accent)]" />
              <p className="font-serif-editorial text-2xl text-[var(--text-primary)]">
                Solte a imagem ou PDF para salvar no Minha Mente
              </p>
            </div>
          </div>
        )}

        <SpacesDrawer
          open={spacesOpen}
          cards={cards}
          spaces={allSpaces}
          activeSpaceId={activeSpace?.id ?? null}
          currentFilterSummary={{
            block: activeBlock,
            tag: selectedTag,
            color: selectedColor,
            query,
          }}
          onSelectSpace={(space) => {
            setSameVibeSource(null);
            setActiveSpace(space);
          }}
          onCreateSpace={handleCreateCustomSpace}
          onDeleteSpace={handleDeleteCustomSpace}
          onClose={() => setSpacesOpen(false)}
        />

        <SerendipityModal
          open={serendipityOpen}
          cards={cards}
          isAdmin={isAdmin}
          onClose={() => setSerendipityOpen(false)}
          onOpenDetail={setSelectedCard}
          onSameVibe={handleStartSameVibe}
          onToggleFavorite={handleToggleFavorite}
        />

        <QuickNoteModal
          open={quickNoteModalOpen}
          initialTitle={quickNoteDraft.title}
          initialContent={quickNoteDraft.content}
          isAdmin={isAdmin}
          onClose={() => setQuickNoteModalOpen(false)}
          onSave={handleModalNoteSave}
        />

        <CardDetailModal
          card={selectedCard}
          allCards={cards}
          isAdmin={isAdmin}
          onClose={() => setSelectedCard(null)}
          onRequestLogin={() => {
            setLoginReason("Entre com sua conta para editar este card.");
            setAdminModalOpen(true);
          }}
          onSameVibe={handleStartSameVibe}
          onSelectCard={setSelectedCard}
          onUpdate={handleUpdateCard}
          onDelete={handleDeleteCard}
          onFilterByTag={setSelectedTag}
          onFilterByColor={setSelectedColor}
        />

        <AdminLoginModal
          open={adminModalOpen}
          mode={mode}
          isAdmin={isAdmin}
          reason={loginReason}
          onClose={() => {
            setAdminModalOpen(false);
            setLoginReason(null);
          }}
          onSuccess={handleAuthSuccess}
        />
      </div>
    </MotionProvider>
  );
}
