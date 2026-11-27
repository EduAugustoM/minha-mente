import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";
import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isAdminSession,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { slugify } from "@/lib/metadata";
import { extractColorsFromImageBuffer } from "@/lib/colors";
import { enrichWithGemini } from "@/lib/ai-enrich";
import { createCard } from "@/lib/repository";
import type { Card } from "@/types/card";

export async function POST(req: NextRequest) {
  try {
    const configured = isSupabaseConfigured();
    if (configured) {
      const admin = await isAdminSession();
      if (!admin) {
        return NextResponse.json(
          { error: "Autenticação necessária para enviar arquivos." },
          { status: 401 }
        );
      }
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const customTitle = String(formData.get("title") || "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Envie um arquivo de imagem válido." },
        { status: 400 }
      );
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    const cleanName = file.name.replace(/\.[a-z0-9]+$/i, "") || "imagem-colada";
    const title = customTitle || cleanName;
    const slug = `${slugify(title)}-${crypto.randomBytes(2).toString("hex")}`;

    if (file.type === "application/pdf") {
      if (!configured) {
        const dir = path.join(process.cwd(), "public", "media", slug);
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path.join(dir, "documento.pdf"), rawBuffer);
        const created = await createCard({
          block_type: "link",
          title,
          url: `/media/${slug}/documento.pdf`,
          author: "PDF salvo",
          summary: `Documento PDF (${(rawBuffer.length / 1024).toFixed(0)} KB)`,
          tags: ["pdf", "documento"],
          color_buckets: ["dark"],
          aspect_ratio: 1.4,
        });
        return NextResponse.json({ card: created }, { status: 201 });
      }

      const client =
        createSupabaseAdminClient() ?? (await createSupabaseServerClient());
      if (!client) {
        return NextResponse.json(
          { error: "Cliente Supabase indisponível." },
          { status: 500 }
        );
      }

      const pdfPath = `${slug}/documento.pdf`;
      const { error: upErr } = await client.storage
        .from("media")
        .upload(pdfPath, rawBuffer, {
          contentType: "application/pdf",
          upsert: true,
        });
      if (upErr) {
        return NextResponse.json({ error: upErr.message }, { status: 500 });
      }

      const pdfUrl = client.storage.from("media").getPublicUrl(pdfPath)
        .data.publicUrl;

      const { data, error } = await client
        .from("cards")
        .insert({
          slug,
          block_type: "link",
          title,
          url: pdfUrl,
          author: "PDF salvo",
          summary: `Documento PDF (${(rawBuffer.length / 1024).toFixed(0)} KB)`,
          platform: "web",
          tags: ["pdf", "documento"],
          colors: ["#1b1d24"],
          color_buckets: ["dark"],
          aspect_ratio: 1.4,
          preview_status: "ready",
        })
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ card: data as Card }, { status: 201 });
    }

    // Imagem
    const meta = await sharp(rawBuffer).metadata();
    const aspectRatio =
      meta.width && meta.height
        ? Number((meta.width / meta.height).toFixed(3))
        : 1.2;

    const webpBuffer = await sharp(rawBuffer)
      .resize(1200, null, { withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();

    const { colors, color_buckets } = await extractColorsFromImageBuffer(webpBuffer);
    const aiInfo = await enrichWithGemini({
      title,
      imageBase64: webpBuffer.toString("base64"),
      imageMimeType: "image/webp",
    });

    const tags = Array.from(
      new Set(["imagem", ...(aiInfo?.tags ?? [])])
    );

    if (!configured) {
      const dir = path.join(process.cwd(), "public", "media", slug);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, "thumb.webp"), webpBuffer);

      const created = await createCard({
        block_type: "image",
        title,
        thumb_url: `/media/${slug}/thumb.webp`,
        author: "Upload direto",
        summary: aiInfo?.summary ?? null,
        content: aiInfo?.ocrText ?? null,
        aspect_ratio: aspectRatio,
        tags,
        colors,
        color_buckets,
      });

      return NextResponse.json({ card: created }, { status: 201 });
    }

    const client =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (!client) {
      return NextResponse.json(
        { error: "Cliente Supabase indisponível." },
        { status: 500 }
      );
    }

    const thumbPath = `${slug}/thumb.webp`;
    const { error: upErr } = await client.storage
      .from("media")
      .upload(thumbPath, webpBuffer, {
        contentType: "image/webp",
        upsert: true,
      });

    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 500 });
    }

    const thumbUrl = client.storage.from("media").getPublicUrl(thumbPath)
      .data.publicUrl;

    const { data, error } = await client
      .from("cards")
      .insert({
        slug,
        block_type: "image",
        title,
        thumb_url: thumbUrl,
        author: "Upload direto",
        summary: aiInfo?.summary ?? null,
        content: aiInfo?.ocrText ?? null,
        platform: "web",
        aspect_ratio: aspectRatio,
        tags,
        colors,
        color_buckets,
        preview_status: "ready",
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ card: data as Card }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao processar upload.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
