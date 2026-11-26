import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: path.join(process.cwd(), ".env.local") });

const LOCAL_JSON_PATH = path.join(process.cwd(), "src", "data", "local-cards.json");

export function hasSupabaseServiceEnv() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export async function publishCardResult({ card, thumbBuffer, mp4Buffer }) {
  const now = new Date().toISOString();

  if (hasSupabaseServiceEnv()) {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    let thumbUrl = card.remote_thumb_url || null;
    let videoLoopUrl = null;

    if (thumbBuffer) {
      const thumbPath = `${card.slug}/thumb.webp`;
      const { error: upErr } = await supabase.storage
        .from("media")
        .upload(thumbPath, thumbBuffer, {
          contentType: "image/webp",
          upsert: true,
        });
      if (upErr) throw new Error(`Erro upload thumb: ${upErr.message}`);
      thumbUrl = supabase.storage.from("media").getPublicUrl(thumbPath).data.publicUrl;
    }

    if (mp4Buffer) {
      const mp4Path = `${card.slug}/loop.mp4`;
      const { error: upErr } = await supabase.storage
        .from("media")
        .upload(mp4Path, mp4Buffer, {
          contentType: "video/mp4",
          upsert: true,
        });
      if (upErr) throw new Error(`Erro upload mp4: ${upErr.message}`);
      videoLoopUrl = supabase.storage.from("media").getPublicUrl(mp4Path).data.publicUrl;
    }

    const row = {
      slug: card.slug,
      block_type: card.block_type,
      title: card.title,
      url: card.url,
      author: card.author,
      author_handle: card.author_handle,
      summary: card.summary,
      content: card.content,
      platform: card.platform,
      embed_url: card.embed_url,
      thumb_url: thumbUrl,
      video_loop_url: videoLoopUrl,
      aspect_ratio: card.aspect_ratio,
      tags: card.tags,
      stack: card.stack,
      colors: card.colors,
      color_buckets: card.color_buckets,
      is_favorite: card.is_favorite,
      is_private: card.is_private,
      preview_status: card.preview_status,
    };

    const { data, error } = await supabase
      .from("cards")
      .upsert(row, { onConflict: "slug" })
      .select("*")
      .single();

    if (error) throw new Error(`Erro Supabase upsert: ${error.message}`);
    return { destination: "supabase", record: data };
  }

  // Modo fallback local
  const mediaDir = path.join(process.cwd(), "public", "media", card.slug);
  let thumbUrl = card.remote_thumb_url || null;
  let videoLoopUrl = null;

  if (thumbBuffer || mp4Buffer) {
    await fs.mkdir(mediaDir, { recursive: true });
  }

  if (thumbBuffer) {
    await fs.writeFile(path.join(mediaDir, "thumb.webp"), thumbBuffer);
    thumbUrl = `/media/${card.slug}/thumb.webp`;
  }

  if (mp4Buffer) {
    await fs.writeFile(path.join(mediaDir, "loop.mp4"), mp4Buffer);
    videoLoopUrl = `/media/${card.slug}/loop.mp4`;
  }

  let existing = [];
  try {
    const raw = await fs.readFile(LOCAL_JSON_PATH, "utf8");
    existing = JSON.parse(raw);
  } catch {
    existing = [];
  }

  const prev = existing.find((item) => item.slug === card.slug);
  const record = {
    id: prev?.id || crypto.randomUUID(),
    slug: card.slug,
    block_type: card.block_type,
    title: card.title,
    url: card.url,
    author: card.author,
    author_handle: card.author_handle,
    summary: card.summary,
    content: card.content,
    platform: card.platform,
    embed_url: card.embed_url,
    thumb_url: thumbUrl,
    video_loop_url: videoLoopUrl,
    aspect_ratio: card.aspect_ratio,
    tags: card.tags,
    stack: card.stack,
    colors: card.colors,
    color_buckets: card.color_buckets,
    is_favorite: prev?.is_favorite ?? card.is_favorite,
    is_private: prev?.is_private ?? card.is_private,
    preview_status: card.preview_status,
    created_at: prev?.created_at || now,
    updated_at: now,
  };

  const withoutSlug = existing.filter((item) => item.slug !== card.slug);
  await fs.writeFile(
    LOCAL_JSON_PATH,
    JSON.stringify([record, ...withoutSlug], null, 2) + "\n",
    "utf8"
  );

  return { destination: "local", record };
}
