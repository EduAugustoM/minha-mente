import sharp from "sharp";
import {
  detectLinkKind,
  extractInstagramEmbedUrl,
  extractYouTubeId,
  getDomainLabel,
  slugify,
} from "./detect.mjs";
import { extractColorsFromBuffer } from "./colors.mjs";
import { capture3DPreview, capturePageScreenshot } from "./capture3d.mjs";

function decodeEntities(text) {
  return String(text || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function getMeta(html, key) {
  const rxs = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, "i"),
  ];
  for (const rx of rxs) {
    const m = html.match(rx);
    if (m?.[1]) return decodeEntities(m[1]);
  }
  return null;
}

async function fetchImageBuffer(imageUrl) {
  try {
    const res = await fetch(imageUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return Buffer.from(arr);
  } catch {
    return null;
  }
}

export async function extractCardFromUrl(urlString, options = {}) {
  const { forcedType, extraTags = [] } = options;
  const { blockType, platform } = detectLinkKind(urlString, forcedType);
  const domain = getDomainLabel(urlString);

  let title = domain || "Item salvo";
  let author = domain || null;
  let authorHandle = null;
  let summary = null;
  let content = null;
  let embedUrl = null;
  let remoteThumbUrl = null;
  let thumbBuffer = null;
  let mp4Buffer = null;
  let aspectRatio = 1.5;
  const stack = [];
  const tags = new Set(extraTags.map((t) => t.trim().toLowerCase()).filter(Boolean));

  if (blockType === "3d") {
    tags.add("3d");
    stack.push("WebGL");
    const cap = await capture3DPreview(urlString);
    thumbBuffer = cap.thumbBuffer;
    mp4Buffer = cap.mp4Buffer;
    if (cap.title) title = cap.title;
    if (cap.summary) summary = cap.summary;
    aspectRatio = cap.aspectRatio || 1.6;
  } else if (platform === "youtube") {
    tags.add("youtube");
    tags.add("video");
    stack.push("YouTube");
    const vid = extractYouTubeId(urlString);
    embedUrl = vid ? `https://www.youtube-nocookie.com/embed/${vid}` : null;
    aspectRatio = 1.778;

    try {
      const oembed = await fetch(
        `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(urlString)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (oembed.ok) {
        const data = await oembed.json();
        if (data.title) title = data.title;
        if (data.author_name) author = data.author_name;
        remoteThumbUrl = data.thumbnail_url || null;
      }
    } catch {
      // ignora
    }

    if (vid) {
      const maxRes = `https://img.youtube.com/vi/${vid}/maxresdefault.jpg`;
      const hqRes = `https://img.youtube.com/vi/${vid}/hqdefault.jpg`;
      const buf = (await fetchImageBuffer(maxRes)) || (await fetchImageBuffer(hqRes));
      if (buf) {
        thumbBuffer = await sharp(buf).resize(800, null, { withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      }
      remoteThumbUrl = remoteThumbUrl || hqRes;
    }
  } else if (platform === "instagram") {
    tags.add("instagram");
    tags.add("video");
    stack.push("Instagram");
    embedUrl = extractInstagramEmbedUrl(urlString);
    title = "Reel / Post do Instagram";
    author = "Instagram";
    aspectRatio = 0.8;
  } else if (platform === "x") {
    tags.add("prompt");
    tags.add("x");
    stack.push("X");
    aspectRatio = 1.2;
    const match = urlString.match(/(?:x\.com|twitter\.com)\/([^/]+)\/status\/(\d+)/i);
    if (match?.[1] && match?.[2]) {
      authorHandle = `@${match[1]}`;
      author = authorHandle;
      try {
        const res = await fetch(`https://api.fxtwitter.com/${match[1]}/status/${match[2]}`, {
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const data = await res.json();
          const tweet = data.tweet;
          if (tweet) {
            content = tweet.text || "";
            title = content.split("\n")[0]?.slice(0, 72) || `Prompt ${authorHandle}`;
            summary = content.slice(0, 160);
            author = tweet.author?.name || authorHandle;
            authorHandle = `@${tweet.author?.screen_name || match[1]}`;
            const imgUrl = tweet.media?.photos?.[0]?.url;
            if (imgUrl) {
              remoteThumbUrl = imgUrl;
              const buf = await fetchImageBuffer(imgUrl);
              if (buf) {
                thumbBuffer = await sharp(buf).resize(800, null, { withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
              }
            }
          }
        }
      } catch {
        // fallback abaixo
      }
    }
  } else if (blockType === "image") {
    tags.add("imagem");
    remoteThumbUrl = urlString;
    const buf = await fetchImageBuffer(urlString);
    if (buf) {
      const meta = await sharp(buf).metadata();
      if (meta.width && meta.height) {
        aspectRatio = Number((meta.width / meta.height).toFixed(3));
      }
      thumbBuffer = await sharp(buf).resize(900, null, { withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
    }
  } else {
    tags.add("link");
    try {
      const res = await fetch(urlString, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; MinhaMenteBot/1.0)" },
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const html = await res.text();
        const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
        title =
          getMeta(html, "og:title") ||
          getMeta(html, "twitter:title") ||
          (titleTag ? decodeEntities(titleTag) : domain);
        summary = getMeta(html, "og:description") || getMeta(html, "description");
        let ogImg = getMeta(html, "og:image") || getMeta(html, "twitter:image");
        if (ogImg && ogImg.startsWith("/")) {
          ogImg = new URL(ogImg, urlString).toString();
        }
        if (ogImg) {
          remoteThumbUrl = ogImg;
          const buf = await fetchImageBuffer(ogImg);
          if (buf) {
            thumbBuffer = await sharp(buf).resize(800, null, { withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
          }
        }
      }
    } catch {
      // fallback screenshot abaixo
    }

    if (!thumbBuffer) {
      try {
        thumbBuffer = await capturePageScreenshot(urlString);
      } catch {
        // segue sem screenshot se site bloquear
      }
    }
  }

  const { colors, color_buckets } = await extractColorsFromBuffer(thumbBuffer);
  const slug = slugify(title || domain || urlString);

  return {
    card: {
      slug,
      block_type: blockType,
      title: String(title || domain || "Item salvo").trim(),
      url: urlString,
      author,
      author_handle: authorHandle,
      summary,
      content,
      platform,
      embed_url: embedUrl,
      remote_thumb_url: remoteThumbUrl,
      aspect_ratio: aspectRatio,
      tags: Array.from(tags),
      stack,
      colors,
      color_buckets,
      is_favorite: false,
      is_private: false,
      preview_status: "ready",
    },
    thumbBuffer,
    mp4Buffer,
  };
}
