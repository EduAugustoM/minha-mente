import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";
import { NextRequest, NextResponse } from "next/server";
import { corsHeaders, getSupabaseClientFromBearer } from "@/lib/supabase/bearer";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import {
  detectLinkKind,
  enrichUrlForQuickSave,
  getDomainLabel,
  slugify,
} from "@/lib/metadata";
import { extractColorsFromImageBuffer, mapHexToBucket } from "@/lib/colors";
import { enrichWithGemini } from "@/lib/ai-enrich";
import { createCard } from "@/lib/repository";
import type { BlockType, Card, ColorBucket } from "@/types/card";

interface ExtensionClipBody {
  url?: string | null;
  title?: string;
  summary?: string | null;
  content?: string | null;
  block_type?: BlockType | "auto";
  tags?: string[];
  stack?: string[];
  author?: string | null;
  author_handle?: string | null;
  thumbBase64?: string | null;
  thumbContentType?: string | null;
  videoBase64?: string | null;
  videoContentType?: string | null;
  aspect_ratio?: number;
  colors?: string[];
  color_buckets?: ColorBucket[];
  is_private?: boolean;
  hasWebGL?: boolean;
}

function decodeBase64Payload(raw: string): Buffer {
  const cleaned = raw.includes(",") ? raw.split(",")[1] : raw;
  return Buffer.from(cleaned, "base64");
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(req.headers.get("origin")),
  });
}

export async function POST(req: NextRequest) {
  const headers = corsHeaders(req.headers.get("origin"));

  try {
    const configured = isSupabaseConfigured();
    let bearerAuth: Awaited<ReturnType<typeof getSupabaseClientFromBearer>> =
      null;

    if (configured) {
      bearerAuth = await getSupabaseClientFromBearer(req);
      if (!bearerAuth) {
        return NextResponse.json(
          { error: "Token inválido ou ausente. Faça login na extensão." },
          { status: 401, headers }
        );
      }
    }

    const body = (await req.json()) as ExtensionClipBody;
    const rawUrl = body.url?.trim() || null;

    if (!rawUrl && !body.title?.trim() && !body.content?.trim() && !body.thumbBase64) {
      return NextResponse.json(
        { error: "Envie uma URL, texto ou imagem para salvar." },
        { status: 400, headers }
      );
    }

    const requestedBlock =
      body.block_type && body.block_type !== "auto"
        ? body.block_type
        : body.videoBase64 || body.hasWebGL
          ? "3d"
          : undefined;

    let baseEnriched: Awaited<ReturnType<typeof enrichUrlForQuickSave>> | null =
      null;

    if (rawUrl) {
      const detected = detectLinkKind(rawUrl, requestedBlock);
      // Enriquecimento remoto para YouTube/Instagram/X quando não veio conteúdo do DOM
      if (
        detected.platform === "youtube" ||
        detected.platform === "instagram" ||
        (detected.platform === "x" && !body.content) ||
        (!body.title && !body.thumbBase64)
      ) {
        baseEnriched = await enrichUrlForQuickSave(rawUrl, requestedBlock);
      }
    }

    const detectedKind = rawUrl
      ? detectLinkKind(rawUrl, requestedBlock)
      : { blockType: requestedBlock ?? ("note" as BlockType), platform: null };

    const finalBlockType: BlockType =
      requestedBlock ?? baseEnriched?.block_type ?? detectedKind.blockType;

    const finalTitle = (
      body.title?.trim() ||
      baseEnriched?.title ||
      (body.content ? body.content.trim().split("\n")[0]?.slice(0, 72) : "") ||
      getDomainLabel(rawUrl) ||
      "Item salvo"
    ).trim();

    const finalSlug = `${slugify(finalTitle)}-${crypto.randomBytes(2).toString("hex")}`;

    let webpBuffer: Buffer | null = null;
    let aspectRatio = body.aspect_ratio ?? baseEnriched?.aspect_ratio ?? 1.5;
    let colors = body.colors?.length ? body.colors : baseEnriched?.colors ?? [];
    let colorBuckets = body.color_buckets?.length
      ? body.color_buckets
      : baseEnriched?.color_buckets ?? [];

    if (body.thumbBase64) {
      const rawImg = decodeBase64Payload(body.thumbBase64);
      const meta = await sharp(rawImg).metadata();
      if (meta.width && meta.height) {
        aspectRatio = Number((meta.width / meta.height).toFixed(3));
      }
      webpBuffer = await sharp(rawImg)
        .resize(960, null, { withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();

      if (!colors.length) {
        const extracted = await extractColorsFromImageBuffer(webpBuffer);
        colors = extracted.colors;
        colorBuckets = extracted.color_buckets;
      } else if (!colorBuckets.length) {
        colorBuckets = Array.from(new Set(colors.map(mapHexToBucket)));
      }
    }

    let videoBuffer: Buffer | null = null;
    let videoExt = "webm";
    if (body.videoBase64) {
      videoBuffer = decodeBase64Payload(body.videoBase64);
      if (body.videoContentType?.includes("mp4")) {
        videoExt = "mp4";
      }
    }

    const aiInfo = await enrichWithGemini({
      title: finalTitle,
      text: body.content || body.summary || "",
      imageBase64: webpBuffer ? webpBuffer.toString("base64") : undefined,
      imageMimeType: "image/webp",
    });

    const mergedTags = Array.from(
      new Set(
        [
          ...(body.tags ?? []),
          ...(baseEnriched?.tags ?? []),
          ...(aiInfo?.tags ?? []),
          finalBlockType === "3d" ? "3d" : "",
        ]
          .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
          .filter(Boolean)
      )
    );

    const finalSummary =
      body.summary?.trim() ||
      baseEnriched?.summary ||
      aiInfo?.summary ||
      null;

    const finalContent =
      body.content?.trim() ||
      baseEnriched?.content ||
      aiInfo?.ocrText ||
      null;

    if (!configured) {
      let thumbUrl = baseEnriched?.thumb_url ?? null;
      let videoLoopUrl = null;

      if (webpBuffer || videoBuffer) {
        const dir = path.join(process.cwd(), "public", "media", finalSlug);
        await fs.mkdir(dir, { recursive: true });
        if (webpBuffer) {
          await fs.writeFile(path.join(dir, "thumb.webp"), webpBuffer);
          thumbUrl = `/media/${finalSlug}/thumb.webp`;
        }
        if (videoBuffer) {
          await fs.writeFile(path.join(dir, `loop.${videoExt}`), videoBuffer);
          videoLoopUrl = `/media/${finalSlug}/loop.${videoExt}`;
        }
      }

      const created = await createCard({
        block_type: finalBlockType,
        title: finalTitle,
        url: rawUrl,
        author: body.author ?? baseEnriched?.author ?? getDomainLabel(rawUrl),
        author_handle: body.author_handle ?? baseEnriched?.author_handle ?? null,
        summary: finalSummary,
        content: finalContent,
        platform: baseEnriched?.platform ?? detectedKind.platform,
        embed_url: baseEnriched?.embed_url ?? null,
        thumb_url: thumbUrl,
        video_loop_url: videoLoopUrl,
        aspect_ratio: aspectRatio,
        tags: mergedTags,
        stack: body.stack ?? (finalBlockType === "3d" ? ["WebGL"] : []),
        colors: colors.length ? colors : ["#1b1d24"],
        color_buckets: colorBuckets.length ? colorBuckets : ["dark"],
        is_private: Boolean(body.is_private),
        preview_status: "ready",
      });

      return NextResponse.json({ card: created }, { status: 201, headers });
    }

    const storageClient = createSupabaseAdminClient() ?? bearerAuth!.client;
    const dbClient = createSupabaseAdminClient() ?? bearerAuth!.client;

    let thumbUrl = baseEnriched?.thumb_url ?? null;
    let videoLoopUrl: string | null = null;

    if (webpBuffer) {
      const thumbPath = `${finalSlug}/thumb.webp`;
      const { error: upErr } = await storageClient.storage
        .from("media")
        .upload(thumbPath, webpBuffer, {
          contentType: "image/webp",
          upsert: true,
        });
      if (upErr) {
        return NextResponse.json(
          { error: `Erro upload thumbnail: ${upErr.message}` },
          { status: 500, headers }
        );
      }
      thumbUrl = storageClient.storage.from("media").getPublicUrl(thumbPath)
        .data.publicUrl;
    }

    if (videoBuffer) {
      const videoPath = `${finalSlug}/loop.${videoExt}`;
      const { error: vidErr } = await storageClient.storage
        .from("media")
        .upload(videoPath, videoBuffer, {
          contentType: videoExt === "mp4" ? "video/mp4" : "video/webm",
          upsert: true,
        });
      if (vidErr) {
        return NextResponse.json(
          { error: `Erro upload vídeo 3D: ${vidErr.message}` },
          { status: 500, headers }
        );
      }
      videoLoopUrl = storageClient.storage.from("media").getPublicUrl(videoPath)
        .data.publicUrl;
    }

    const { data, error } = await dbClient
      .from("cards")
      .insert({
        slug: finalSlug,
        block_type: finalBlockType,
        title: finalTitle,
        url: rawUrl,
        author: body.author ?? baseEnriched?.author ?? getDomainLabel(rawUrl),
        author_handle: body.author_handle ?? baseEnriched?.author_handle ?? null,
        summary: finalSummary,
        content: finalContent,
        platform: baseEnriched?.platform ?? detectedKind.platform,
        embed_url: baseEnriched?.embed_url ?? null,
        thumb_url: thumbUrl,
        video_loop_url: videoLoopUrl,
        aspect_ratio: aspectRatio,
        tags: mergedTags,
        stack: body.stack ?? (finalBlockType === "3d" ? ["WebGL"] : []),
        colors: colors.length ? colors : ["#1b1d24"],
        color_buckets: colorBuckets.length ? colorBuckets : ["dark"],
        is_favorite: false,
        is_private: Boolean(body.is_private),
        preview_status: "ready",
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers }
      );
    }

    return NextResponse.json({ card: data as Card }, { status: 201, headers });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao salvar via extensão.";
    return NextResponse.json({ error: message }, { status: 500, headers });
  }
}
