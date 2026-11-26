import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const INDEX_URL = "https://swipe.alanicolas.com/api/index.json";
const LOCAL_JSON_PATH = path.join(process.cwd(), "src", "data", "local-cards.json");
const TMP_DIR = path.join(process.cwd(), ".tmp-ingest");

function hexToRgb(hex) {
  const clean = String(hex || "").replace(/^#/, "");
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [20, 21, 26];
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s, l };
}

function mapHexToBucket(hex) {
  const [r, g, b] = hexToRgb(hex);
  const { h, s, l } = rgbToHsl(r, g, b);
  if (l < 0.16) return "dark";
  if (l > 0.86 && s < 0.22) return "light";
  if (s < 0.14) return l < 0.5 ? "dark" : "light";

  if (h < 18 || h >= 345) return "red";
  if (h < 42) return "orange";
  if (h < 68) return "yellow";
  if (h < 160) return "green";
  if (h < 195) return "cyan";
  if (h < 252) return "blue";
  if (h < 296) return "purple";
  return "pink";
}

function sqlLiteral(val) {
  if (val === null || val === undefined) return "null";
  return `'${String(val).replace(/'/g, "''")}'`;
}

function sqlTextArray(arr) {
  if (!arr || arr.length === 0) return "array[]::text[]";
  return `array[${arr.map((v) => sqlLiteral(v)).join(",")}]`;
}

function buildSqlBatch(cards) {
  const values = cards
    .map((c) => {
      return `(
  ${sqlLiteral(c.slug)}, ${sqlLiteral(c.block_type)},
  ${sqlLiteral(c.title)}, ${sqlLiteral(c.url)},
  ${sqlLiteral(c.author)}, ${sqlLiteral(c.author_handle)},
  ${sqlLiteral(c.summary)}, null,
  ${sqlLiteral(c.platform)}, null,
  ${sqlLiteral(c.thumb_url)}, ${sqlLiteral(c.video_loop_url)}, ${c.aspect_ratio},
  ${sqlTextArray(c.tags)}, ${sqlTextArray(c.stack)},
  ${sqlTextArray(c.colors)}, ${sqlTextArray(c.color_buckets)},
  ${c.is_favorite}, ${c.is_private}, ${sqlLiteral(c.preview_status)},
  ${sqlLiteral(c.created_at)}, ${sqlLiteral(c.updated_at)}
)`;
    })
    .join(",\n");

  return `insert into public.cards (
  slug, block_type, title, url, author, author_handle, summary, content,
  platform, embed_url, thumb_url, video_loop_url, aspect_ratio,
  tags, stack, colors, color_buckets, is_favorite, is_private, preview_status,
  created_at, updated_at
) values
${values}
on conflict (slug) do update set
  block_type = excluded.block_type,
  title = excluded.title,
  url = excluded.url,
  author = excluded.author,
  author_handle = excluded.author_handle,
  summary = excluded.summary,
  platform = excluded.platform,
  thumb_url = excluded.thumb_url,
  video_loop_url = excluded.video_loop_url,
  aspect_ratio = excluded.aspect_ratio,
  tags = excluded.tags,
  stack = excluded.stack,
  colors = excluded.colors,
  color_buckets = excluded.color_buckets,
  preview_status = excluded.preview_status,
  updated_at = excluded.updated_at;
`;
}

async function main() {
  const res = await fetch(INDEX_URL, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) {
    throw new Error(`Falha ao buscar ${INDEX_URL}: HTTP ${res.status}`);
  }

  const data = await res.json();
  const demos = (data.items || []).filter((item) => item.section === "demos");
  console.log(`Encontrados ${demos.length} itens na seção demos.`);

  const mappedDemos = demos.map((item, idx) => {
    const versionQuery = item.mediaVersion ? `?v=${item.mediaVersion}` : "";
    const thumbUrl = `https://swipe.alanicolas.com/media/${item.slug}/thumb.webp${versionQuery}`;
    const videoLoopUrl = `https://swipe.alanicolas.com/media/${item.slug}/loop.mp4${versionQuery}`;

    const rawTags = Array.isArray(item.categories)
      ? item.categories.map((c) => String(c).trim().toLowerCase()).filter(Boolean)
      : [];
    const tags = Array.from(new Set([...rawTags, "3d"]));

    const stack =
      Array.isArray(item.stack) && item.stack.length > 0
        ? item.stack
        : ["WebGL"];

    const colors =
      Array.isArray(item.colors) && item.colors.length > 0
        ? item.colors
        : ["#14151a"];

    const colorBuckets = Array.from(new Set(colors.map(mapHexToBucket)));

    const baseDate = item.addedAt || "2026-10-20";
    const sec = String(idx % 60).padStart(2, "0");
    const min = String(Math.floor(idx / 60)).padStart(2, "0");
    const timestamp = `${baseDate}T12:${min}:${sec}.000Z`;

    return {
      id: crypto.randomUUID(),
      slug: item.slug,
      block_type: "3d",
      title: item.title,
      url: item.url,
      author: item.author || null,
      author_handle: item.author?.startsWith("@") ? item.author : null,
      summary: item.summary || null,
      content: null,
      platform: "webgl",
      embed_url: null,
      thumb_url: thumbUrl,
      video_loop_url: videoLoopUrl,
      aspect_ratio: 1.6,
      tags,
      stack,
      colors,
      color_buckets: colorBuckets.length ? colorBuckets : ["dark"],
      is_favorite: false,
      is_private: false,
      preview_status: "ready",
      created_at: timestamp,
      updated_at: timestamp,
    };
  });

  // Atualiza src/data/local-cards.json removendo duplicata de teste bakedvoxellighting
  let existing = [];
  try {
    existing = JSON.parse(await fs.readFile(LOCAL_JSON_PATH, "utf8"));
  } catch {
    existing = [];
  }

  const demoSlugs = new Set(mappedDemos.map((d) => d.slug));
  const preservedNonDuplicates = existing.filter(
    (c) => c.slug !== "bakedvoxellighting" && !demoSlugs.has(c.slug)
  );

  const merged = [...mappedDemos, ...preservedNonDuplicates];
  await fs.writeFile(
    LOCAL_JSON_PATH,
    JSON.stringify(merged, null, 2) + "\n",
    "utf8"
  );
  console.log(`Atualizado local-cards.json com ${merged.length} cards totais.`);

  await fs.mkdir(TMP_DIR, { recursive: true });
  const mid = Math.ceil(mappedDemos.length / 2);
  await fs.writeFile(
    path.join(TMP_DIR, "alan-batch-1.sql"),
    buildSqlBatch(mappedDemos.slice(0, mid)),
    "utf8"
  );
  await fs.writeFile(
    path.join(TMP_DIR, "alan-batch-2.sql"),
    buildSqlBatch(mappedDemos.slice(mid)),
    "utf8"
  );
  console.log(`Gerados lotes SQL em .tmp-ingest/ (${mid} + ${mappedDemos.length - mid}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
