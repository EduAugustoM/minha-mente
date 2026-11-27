import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import type {
  BlockType,
  Card,
  CardFilters,
  CreateCardInput,
  UpdateCardInput,
} from "@/types/card";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isAdminSession,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { enrichUrlForQuickSave, isValidHttpUrl, slugify } from "@/lib/metadata";

const LOCAL_DATA_PATH = path.join(process.cwd(), "src", "data", "local-cards.json");

export interface ListCardsResult {
  cards: Card[];
  mode: "supabase" | "local";
  isAdmin: boolean;
  countsByBlock: Record<BlockType | "all", number>;
  availableTags: string[];
}

function computeCountsAndTags(cards: Card[]) {
  const countsByBlock: Record<BlockType | "all", number> = {
    all: cards.length,
    "3d": 0,
    link: 0,
    prompt_x: 0,
    video: 0,
    image: 0,
    note: 0,
  };

  const tagFrequency = new Map<string, number>();

  for (const card of cards) {
    countsByBlock[card.block_type] = (countsByBlock[card.block_type] ?? 0) + 1;
    for (const tag of card.tags ?? []) {
      const normalized = tag.trim().toLowerCase();
      if (normalized) {
        tagFrequency.set(normalized, (tagFrequency.get(normalized) ?? 0) + 1);
      }
    }
  }

  const availableTags = Array.from(tagFrequency.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 18)
    .map(([tag]) => tag);

  return { countsByBlock, availableTags };
}

function applyFiltersAndSort(cards: Card[], filters: CardFilters): Card[] {
  let result = [...cards];

  if (filters.block && filters.block !== "all") {
    result = result.filter((c) => c.block_type === filters.block);
  }

  if (filters.favoritesOnly) {
    result = result.filter((c) => c.is_favorite);
  }

  if (filters.tag) {
    const targetTag = filters.tag.toLowerCase();
    result = result.filter((c) =>
      (c.tags ?? []).some((t) => t.toLowerCase() === targetTag)
    );
  }

  if (filters.color) {
    const targetColor = filters.color;
    result = result.filter((c) =>
      (c.color_buckets ?? []).includes(targetColor)
    );
  }

  if (filters.q && filters.q.trim()) {
    const terms = filters.q.trim().toLowerCase().split(/\s+/);
    result = result.filter((c) => {
      const haystack = [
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
      return terms.every((term) => haystack.includes(term));
    });
  }

  switch (filters.sort) {
    case "az":
      result.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
      break;
    case "favorites":
      result.sort(
        (a, b) =>
          Number(b.is_favorite) - Number(a.is_favorite) ||
          b.created_at.localeCompare(a.created_at)
      );
      break;
    case "random":
      for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
      }
      break;
    case "recent":
    default:
      result.sort((a, b) => b.created_at.localeCompare(a.created_at));
      break;
  }

  return result;
}

async function readLocalCards(): Promise<Card[]> {
  try {
    const raw = await fs.readFile(LOCAL_DATA_PATH, "utf8");
    const parsed = JSON.parse(raw) as Card[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalCards(cards: Card[]): Promise<void> {
  await fs.writeFile(LOCAL_DATA_PATH, JSON.stringify(cards, null, 2) + "\n", "utf8");
}

export async function listCards(filters: CardFilters = {}): Promise<ListCardsResult> {
  const isAdmin = await isAdminSession();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      let query = supabase
        .from("cards")
        .select("*")
        .order("created_at", { ascending: false });

      if (!isAdmin) {
        query = query.eq("is_private", false);
      }

      const { data, error } = await query;
      if (!error && data) {
        const allCards = data as Card[];
        const { countsByBlock, availableTags } = computeCountsAndTags(allCards);
        const filtered = applyFiltersAndSort(allCards, filters);
        return {
          cards: filtered,
          mode: "supabase",
          isAdmin,
          countsByBlock,
          availableTags,
        };
      }
    }
  }

  const allLocal = await readLocalCards();
  const { countsByBlock, availableTags } = computeCountsAndTags(allLocal);
  const filtered = applyFiltersAndSort(allLocal, filters);

  return {
    cards: filtered,
    mode: "local",
    isAdmin,
    countsByBlock,
    availableTags,
  };
}

export async function buildCardPayload(input: CreateCardInput): Promise<Card> {
  let prepared = { ...input };

  if (input.quickInput) {
    const raw = input.quickInput.trim();
    if (isValidHttpUrl(raw)) {
      const enriched = await enrichUrlForQuickSave(raw, input.block_type);
      prepared = { ...enriched, ...input, url: raw };
    } else {
      const firstLine = raw.split("\n")[0]?.trim() || "Nota rápida";
      prepared = {
        ...input,
        block_type: input.block_type ?? "note",
        title: input.title?.trim() || firstLine.slice(0, 72),
        content: raw,
        summary: raw.length > 140 ? `${raw.slice(0, 140)}...` : null,
        author: input.author ?? "Nota rápida",
        aspect_ratio: input.aspect_ratio ?? 1.05,
        tags: input.tags?.length ? input.tags : ["nota"],
        color_buckets: input.color_buckets?.length ? input.color_buckets : ["dark"],
        preview_status: "ready",
      };
    }
  } else if (prepared.block_type === "note") {
    const contentText = (prepared.content || "").trim();
    const firstLine = contentText.split("\n")[0]?.trim() || "Nota rápida";
    prepared = {
      ...prepared,
      title: prepared.title?.trim() || firstLine.slice(0, 72),
      summary:
        prepared.summary ??
        (contentText.length > 140 ? `${contentText.slice(0, 140)}...` : null),
      author: prepared.author ?? "Nota rápida",
      aspect_ratio: prepared.aspect_ratio ?? 1.05,
      tags: prepared.tags?.length ? prepared.tags : ["nota"],
      color_buckets: prepared.color_buckets?.length
        ? prepared.color_buckets
        : ["dark"],
      preview_status: "ready",
    };
  }

  const now = new Date().toISOString();
  const baseSlug = slugify(prepared.title || prepared.url || "item");
  const suffix = crypto.randomBytes(2).toString("hex");
  const slug = `${baseSlug}-${suffix}`;

  return {
    id: crypto.randomUUID(),
    slug,
    block_type: prepared.block_type ?? "note",
    title: (prepared.title || "Item sem título").trim(),
    url: prepared.url ?? null,
    author: prepared.author ?? null,
    author_handle: prepared.author_handle ?? null,
    summary: prepared.summary ?? null,
    content: prepared.content ?? null,
    platform: prepared.platform ?? null,
    embed_url: prepared.embed_url ?? null,
    thumb_url: prepared.thumb_url ?? null,
    video_loop_url: prepared.video_loop_url ?? null,
    aspect_ratio: prepared.aspect_ratio ?? 1.4,
    tags: prepared.tags ?? [],
    stack: prepared.stack ?? [],
    colors: prepared.colors ?? ["#1b1d24"],
    color_buckets: prepared.color_buckets ?? ["dark"],
    is_favorite: Boolean(prepared.is_favorite),
    is_private: Boolean(prepared.is_private),
    preview_status: prepared.preview_status ?? "ready",
    created_at: now,
    updated_at: now,
  };
}

export async function createCard(input: CreateCardInput): Promise<Card> {
  const newCard = await buildCardPayload(input);

  if (isSupabaseConfigured()) {
    const client = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (!client) {
      throw new Error("Cliente Supabase indisponível.");
    }

    const { data, error } = await client
      .from("cards")
      .insert({
        slug: newCard.slug,
        block_type: newCard.block_type,
        title: newCard.title,
        url: newCard.url,
        author: newCard.author,
        author_handle: newCard.author_handle,
        summary: newCard.summary,
        content: newCard.content,
        platform: newCard.platform,
        embed_url: newCard.embed_url,
        thumb_url: newCard.thumb_url,
        video_loop_url: newCard.video_loop_url,
        aspect_ratio: newCard.aspect_ratio,
        tags: newCard.tags,
        stack: newCard.stack,
        colors: newCard.colors,
        color_buckets: newCard.color_buckets,
        is_favorite: newCard.is_favorite,
        is_private: newCard.is_private,
        preview_status: newCard.preview_status,
      })
      .select("*")
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data as Card;
  }

  try {
    const cards = await readLocalCards();
    const updated = [newCard, ...cards];
    await writeLocalCards(updated);
    return newCard;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EROFS") {
      throw new Error(
        "Modo demo em sistema de arquivos somente leitura. Configure as variáveis do Supabase na Vercel para salvar cards na nuvem."
      );
    }
    throw err;
  }
}

export async function updateCard(id: string, patch: UpdateCardInput): Promise<Card> {
  if (isSupabaseConfigured()) {
    const client = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (!client) {
      throw new Error("Cliente Supabase indisponível.");
    }

    const { data, error } = await client
      .from("cards")
      .update({
        ...patch,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data as Card;
  }

  const cards = await readLocalCards();
  const idx = cards.findIndex((c) => c.id === id);
  if (idx === -1) {
    throw new Error("Card não encontrado.");
  }

  const updatedCard: Card = {
    ...cards[idx],
    ...patch,
    updated_at: new Date().toISOString(),
  };
  cards[idx] = updatedCard;
  await writeLocalCards(cards);
  return updatedCard;
}

export async function deleteCard(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const client = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (!client) {
      throw new Error("Cliente Supabase indisponível.");
    }

    const { data: existing } = await client
      .from("cards")
      .select("slug")
      .eq("id", id)
      .maybeSingle();

    const { error } = await client.from("cards").delete().eq("id", id);
    if (error) {
      throw new Error(error.message);
    }

    if (existing?.slug) {
      await client.storage
        .from("media")
        .remove([`${existing.slug}/thumb.webp`, `${existing.slug}/loop.mp4`]);
    }
    return;
  }

  const cards = await readLocalCards();
  const filtered = cards.filter((c) => c.id !== id);
  await writeLocalCards(filtered);
}
