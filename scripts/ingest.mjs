import fs from "fs/promises";
import { extractCardFromUrl } from "./lib/extractors.mjs";
import { hasSupabaseServiceEnv, publishCardResult } from "./lib/publish.mjs";

function isHttpUrl(str) {
  try {
    const u = new URL(str);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function parseArgs(argv) {
  let forcedType = undefined;
  let extraTags = [];
  let filePath = null;
  const rawUrls = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === "--type" || arg === "-t") && argv[i + 1]) {
      forcedType = argv[++i];
    } else if (arg.startsWith("type=") || arg.startsWith("--type=")) {
      forcedType = arg.split("=")[1];
    } else if ((arg === "--tags" || arg === "-g") && argv[i + 1]) {
      extraTags = argv[++i].split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    } else if (arg.startsWith("tags=") || arg.startsWith("--tags=")) {
      extraTags = (arg.split("=")[1] || "")
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    } else if ((arg === "--file" || arg === "-f") && argv[i + 1]) {
      filePath = argv[++i];
    } else if (arg.startsWith("file=") || arg.startsWith("--file=")) {
      filePath = arg.split("=")[1];
    } else if (isHttpUrl(arg)) {
      rawUrls.push(arg);
    } else if (arg && !arg.startsWith("-") && !arg.includes("=") && extraTags.length > 0 && !rawUrls.length) {
      // PowerShell sem aspas divide "tags=a,b" em ["tags=a", "b"]
      extraTags.push(arg.trim());
    }
  }

  const urls = rawUrls.map((url) => ({ url, forcedType, extraTags }));
  return { forcedType, extraTags, filePath, urls };
}

async function readLinksFile(filePath, defaultType, defaultTags) {
  const raw = await fs.readFile(filePath, "utf8");
  const entries = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    // Formato suportado: "URL" ou "URL | tipo | tag1,tag2"
    const parts = trimmed.split("|").map((p) => p.trim());
    const url = parts[0];
    if (!isHttpUrl(url)) continue;

    const lineType = parts[1] || defaultType;
    const lineTags = parts[2]
      ? parts[2].split(",").map((s) => s.trim()).filter(Boolean)
      : defaultTags;

    entries.push({ url, forcedType: lineType, extraTags: lineTags });
  }

  return entries;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const jobs = [...args.urls];

  if (args.filePath) {
    const fromFile = await readLinksFile(
      args.filePath,
      args.forcedType,
      args.extraTags
    );
    jobs.push(...fromFile);
  }

  if (jobs.length === 0) {
    console.log("Uso:");
    console.log("  node scripts/ingest.mjs --type 3d --tags webgl,shader https://...");
    console.log("  npm run ingest -- type=3d tags=webgl,shader https://...");
    console.log("  npm run ingest -- file=links.txt");
    process.exit(1);
  }

  const destLabel = hasSupabaseServiceEnv()
    ? "Supabase (Nuvem)"
    : "Fallback Local (src/data/local-cards.json + public/media)";

  console.log(`\n[Minha Mente] Iniciando ingestão de ${jobs.length} item(ns) -> ${destLabel}\n`);

  for (const job of jobs) {
    try {
      console.log(`-> Processando: ${job.url}`);
      const extracted = await extractCardFromUrl(job.url, {
        forcedType: job.forcedType,
        extraTags: job.extraTags,
      });

      const published = await publishCardResult(extracted);
      const mp4Info = extracted.mp4Buffer
        ? ` | loop.mp4 ${(extracted.mp4Buffer.length / 1024).toFixed(0)} KB`
        : "";
      const thumbInfo = extracted.thumbBuffer
        ? ` | thumb.webp ${(extracted.thumbBuffer.length / 1024).toFixed(0)} KB`
        : "";

      console.log(
        `   [OK] [${published.record.block_type}] "${published.record.title}" (${published.destination}${thumbInfo}${mp4Info})`
      );
    } catch (err) {
      console.error(
        `   [ERRO] ${job.url}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  console.log("\n[Minha Mente] Ingestão concluída.\n");
}

main();
