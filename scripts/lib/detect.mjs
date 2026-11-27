export function slugify(input) {
  const base = String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return base || `item-${Date.now()}`;
}

export function getDomainLabel(urlString) {
  try {
    return new URL(urlString).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function extractYouTubeId(urlString) {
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

export function extractInstagramEmbedUrl(urlString) {
  const match = urlString.match(/instagram\.com\/(?:reels?|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (!match?.[1]) return null;
  return `https://www.instagram.com/p/${match[1]}/embed/captioned/`;
}

export function detectLinkKind(urlString, forcedType) {
  const lower = urlString.toLowerCase();

  if (forcedType) {
    let platform = "web";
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
