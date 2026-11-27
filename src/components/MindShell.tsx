"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  const [shuffleSeed, setShuffleSeed] = useState(0);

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

  const [visibleCount, setVisibleCount] = useState(24);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("minha-mente:theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      }
    } catch {
      // ignora
    }
  }, []);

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
    let list = [...cards];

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
  }, [activeBlock, favoritesOnly, selectedTag, selectedColor, query, sort]);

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
      favoritesOnly
  );

  const clearFilters = () => {
    setQuery("");
    setActiveBlock("all");
    setSelectedTag("");
    setSelectedColor("");
    setFavoritesOnly(false);
    setSort("recent");
  };

  const persistNoteOrLink = useCallback(async (payload: PendingQuickDraft) => {
    const trimmed = payload.content.trim();
    const isUrl = /^https?:\/\/\S+$/i.test(trimmed);

    const requestBody = isUrl
      ? { quickInput: trimmed }
      : {
          block_type: "note" as const,
          title: payload.title,
          content: trimmed,
          tags: payload.tags?.length ? payload.tags : ["nota"],
          is_private: Boolean(payload.is_private),
        };

    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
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

  const handleShuffle = () => {
    setSort("random");
    setShuffleSeed((s) => s + 1);
  };

  const showQuickNoteCard = activeBlock === "all" || activeBlock === "note";

  return (
    <MotionProvider>
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <LeftRail
          theme={theme}
          onToggleTheme={toggleTheme}
          onShuffle={handleShuffle}
          isRandomSort={sort === "random"}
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
            onQueryChange={setQuery}
            activeBlock={activeBlock}
            onBlockChange={setActiveBlock}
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
            onTagChange={setSelectedTag}
            selectedColor={selectedColor}
            onColorChange={setSelectedColor}
            favoritesOnly={favoritesOnly}
            onToggleFavoritesOnly={() => setFavoritesOnly((f) => !f)}
            sort={sort}
            onSortChange={setSort}
            onClearFilters={clearFilters}
            hasActiveFilters={hasActiveFilters}
          />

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
          isAdmin={isAdmin}
          onClose={() => setSelectedCard(null)}
          onRequestLogin={() => {
            setLoginReason("Entre com sua conta para editar este card.");
            setAdminModalOpen(true);
          }}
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
