import type { BlockType, CreateCardInput, PlatformType } from "@/types/card";

export function slugify(input: string): string {
  const base = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  return base || `item-${Date.now()}`;
}

export function isValidHttpUrl(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function getDomainLabel(urlString: string | null): string {
  if (!urlString) return "";
  try {
    return new URL(urlString).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function detectLinkKind(
  urlString: string,
  forcedType?: BlockType
): { blockType: BlockType; platform: PlatformType } {
  const lower = urlString.toLowerCase();

  if (forcedType) {
    let platform: PlatformType = "web";
    if (forcedType === "3d") platform = "webgl";
    else if (lower.includes("youtube.com") || lower.includes("youtu.be")) platform = "youtube";
    else if (lower.includes("instagram.com")) platform = "instagram";
    else if (lower.includes("x.com") || lower.includes("twitter.com")) platform = "x";
    return { blockType: forcedType, platform };
  }

  if (
    lower.includes("youtube.com/watch") ||
    lower.includes("youtube.com/shorts") ||
    lower.includes("youtu.be/")
  ) {
    return { blockType: "video", platform: "youtube" };
  }

  if (
    lower.includes("instagram.com/reel") ||
    lower.includes("instagram.com/p/") ||
    lower.includes("instagram.com/tv/")
  ) {
    return { blockType: "video", platform: "instagram" };
  }

  if (
    (lower.includes("x.com/") || lower.includes("twitter.com/")) &&
    lower.includes("/status/")
  ) {
    return { blockType: "prompt_x", platform: "x" };
  }

  if (/\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(lower)) {
    return { blockType: "image", platform: "web" };
  }

  if (
    lower.includes("threejs.org") ||
    lower.includes("spline.design") ||
    lower.includes("shadertoy.com") ||
    lower.includes("sketchfab.com")
  ) {
    return { blockType: "3d", platform: "webgl" };
  }

  return { blockType: "link", platform: "web" };
}

export function extractYouTubeId(urlString: string): string | null {
  try {
    const u = new URL(urlString);
    if (u.hostname.includes("youtu.be")) {
      return u.pathname.split("/").filter(Boolean)[0] ?? null;
    }
    if (u.pathname.startsWith("/shorts/")) {
      return u.pathname.split("/")[2] ?? null;
    }
    return u.searchParams.get("v");
  } catch {
    return null;
  }
}

export function extractInstagramEmbedUrl(urlString: string): string | null {
  const match = urlString.match(/instagram\.com\/(?:reels?|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (!match?.[1]) return null;
  return `https://www.instagram.com/p/${match[1]}/embed/captioned/`;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function extractMetaTag(html: string, key: string): string | null {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, "i"),
  ];
  for (const rx of patterns) {
    const m = html.match(rx);
    if (m?.[1]) return decodeHtmlEntities(m[1]);
  }
  return null;
}

export async function enrichUrlForQuickSave(
  urlString: string,
  forcedType?: BlockType
): Promise<CreateCardInput> {
  const { blockType, platform } = detectLinkKind(urlString, forcedType);
  const domain = getDomainLabel(urlString);

  if (blockType === "image") {
    const filename = urlString.split("/").pop()?.split("?")[0] ?? "Imagem salva";
    return {
      block_type: "image",
      title: decodeURIComponent(filename).replace(/\.[a-z0-9]+$/i, "") || "Imagem salva",
      url: urlString,
      platform: "web",
      thumb_url: urlString,
      aspect_ratio: 1.25,
      tags: ["referencia"],
      color_buckets: ["dark"],
      preview_status: "ready",
    };
  }

  if (platform === "youtube") {
    const videoId = extractYouTubeId(urlString);
    const thumb = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null;
    const embed = videoId ? `https://www.youtube-nocookie.com/embed/${videoId}` : null;

    try {
      const res = await fetch(
        `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(urlString)}`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        return {
          block_type: "video",
          title: data.title || "Vídeo do YouTube",
          url: urlString,
          author: data.author_name || "YouTube",
          platform: "youtube",
          embed_url: embed,
          thumb_url: data.thumbnail_url || thumb,
          aspect_ratio: 1.778,
          tags: ["youtube", "video"],
          color_buckets: ["dark"],
          preview_status: "ready",
        };
      }
    } catch {
      // fallback abaixo
    }

    return {
      block_type: "video",
      title: "Vídeo do YouTube",
      url: urlString,
      author: "YouTube",
      platform: "youtube",
      embed_url: embed,
      thumb_url: thumb,
      aspect_ratio: 1.778,
      tags: ["youtube", "video"],
      color_buckets: ["dark"],
      preview_status: "ready",
    };
  }

  if (platform === "instagram") {
    const embed = extractInstagramEmbedUrl(urlString);
    return {
      block_type: "video",
      title: "Reel / Post do Instagram",
      url: urlString,
      author: "Instagram",
      platform: "instagram",
      embed_url: embed,
      aspect_ratio: 0.8,
      tags: ["instagram", "video"],
      color_buckets: ["purple"],
      preview_status: "ready",
    };
  }

  if (platform === "x") {
    const match = urlString.match(/(?:x\.com|twitter\.com)\/([^/]+)\/status\/(\d+)/i);
    if (match?.[1] && match?.[2]) {
      try {
        const res = await fetch(
          `https://api.fxtwitter.com/${match[1]}/status/${match[2]}`,
          { signal: AbortSignal.timeout(6000) }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            tweet?: {
              text?: string;
              author?: { name?: string; screen_name?: string };
              media?: { photos?: Array<{ url?: string }> };
            };
          };
          const tweet = data.tweet;
          if (tweet) {
            const text = tweet.text || "";
            const firstLine = text.split("\n")[0]?.slice(0, 72) || `Post de @${match[1]}`;
            return {
              block_type: "prompt_x",
              title: firstLine,
              url: urlString,
              author: tweet.author?.name || `@${match[1]}`,
              author_handle: `@${tweet.author?.screen_name || match[1]}`,
              content: text,
              summary: text.slice(0, 160),
              platform: "x",
              thumb_url: tweet.media?.photos?.[0]?.url ?? null,
              aspect_ratio: 1.25,
              tags: ["prompt", "x"],
              color_buckets: ["dark"],
              preview_status: "ready",
            };
          }
        }
      } catch {
        // fallback abaixo
      }
    }

    return {
      block_type: "prompt_x",
      title: `Prompt salvo do X (${match?.[1] ? `@${match[1]}` : "x.com"})`,
      url: urlString,
      author: match?.[1] ? `@${match[1]}` : "X.com",
      author_handle: match?.[1] ? `@${match[1]}` : null,
      platform: "x",
      aspect_ratio: 1.2,
      tags: ["prompt", "x"],
      color_buckets: ["dark"],
      preview_status: "ready",
    };
  }

  // Link genérico ou cena 3D rápida pela UI
  try {
    const res = await fetch(urlString, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MinhaMenteBot/1.0)" },
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const html = await res.text();
      const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
      const title =
        extractMetaTag(html, "og:title") ||
        extractMetaTag(html, "twitter:title") ||
        (titleTag ? decodeHtmlEntities(titleTag) : domain);
      const summary =
        extractMetaTag(html, "og:description") ||
        extractMetaTag(html, "description");
      let ogImage =
        extractMetaTag(html, "og:image") ||
        extractMetaTag(html, "twitter:image");
      if (ogImage && ogImage.startsWith("/")) {
        ogImage = new URL(ogImage, urlString).toString();
      }

      return {
        block_type: blockType,
        title: title || domain || "Link salvo",
        url: urlString,
        author: domain,
        summary: summary || null,
        platform,
        thumb_url: ogImage || null,
        aspect_ratio: blockType === "3d" ? 1.6 : 1.5,
        tags: blockType === "3d" ? ["3d", "webgl"] : ["link"],
        color_buckets: ["dark"],
        preview_status: blockType === "3d" ? "pending" : "ready",
      };
    }
  } catch {
    // fallback abaixo
  }

  return {
    block_type: blockType,
    title: domain || "Link salvo",
    url: urlString,
    author: domain,
    platform,
    aspect_ratio: blockType === "3d" ? 1.6 : 1.5,
    tags: blockType === "3d" ? ["3d"] : ["link"],
    color_buckets: ["dark"],
    preview_status: blockType === "3d" ? "pending" : "ready",
  };
}
