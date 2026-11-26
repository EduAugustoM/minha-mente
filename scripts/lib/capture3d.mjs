import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { spawnSync } from "child_process";
import { chromium } from "playwright-core";
import sharp from "sharp";

const DEFAULT_CHROME_PATHS = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);

function resolveBrowserExecutable() {
  for (const p of DEFAULT_CHROME_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function getTempDir() {
  return path.join(process.cwd(), ".tmp-ingest");
}

export async function capture3DPreview(url) {
  const tempDir = getTempDir();
  await fsp.mkdir(tempDir, { recursive: true });

  const executablePath = resolveBrowserExecutable();
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    channel: executablePath ? undefined : "chrome",
    args: [
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-gl=angle",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });

  let context;
  let rawVideoPath = null;
  const jobId = `${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
  const mp4Path = path.join(tempDir, `${jobId}-loop.mp4`);

  try {
    context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      recordVideo: {
        dir: tempDir,
        size: { width: 1280, height: 800 },
      },
    });

    const page = await context.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(2800);

    const meta = await page.evaluate(() => {
      const title = document.title || "";
      const desc =
        document
          .querySelector('meta[name="description"], meta[property="og:description"]')
          ?.getAttribute("content") || "";
      const hasCanvas = Boolean(document.querySelector("canvas"));
      return { title, desc, hasCanvas };
    });

    // Estimula leve movimento orbital na cena 3D
    await page.mouse.move(640, 400);
    await page.mouse.down();
    await page.mouse.move(760, 380, { steps: 16 });
    await page.mouse.up();
    await page.waitForTimeout(800);

    const pngBuffer = await page.screenshot({ type: "png" });
    const thumbBuffer = await sharp(pngBuffer)
      .resize(800, 500, { fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();

    await page.waitForTimeout(4200);
    const video = page.video();
    await context.close();
    context = null;

    if (video) {
      rawVideoPath = await video.path();
    }

    let mp4Buffer = null;
    if (rawVideoPath && fs.existsSync(rawVideoPath)) {
      const ff = spawnSync(
        "ffmpeg",
        [
          "-y",
          "-ss",
          "1.2",
          "-i",
          rawVideoPath,
          "-t",
          "5.5",
          "-vf",
          "scale=960:-2:flags=lanczos",
          "-r",
          "24",
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-crf",
          "28",
          "-preset",
          "veryfast",
          "-an",
          "-movflags",
          "+faststart",
          mp4Path,
        ],
        { stdio: "pipe" }
      );

      if (ff.status === 0 && fs.existsSync(mp4Path)) {
        mp4Buffer = await fsp.readFile(mp4Path);
      }
    }

    return {
      thumbBuffer,
      mp4Buffer,
      title: meta.title,
      summary: meta.desc,
      aspectRatio: 1.6,
    };
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
    await browser.close().catch(() => {});
    if (rawVideoPath) {
      await fsp.unlink(rawVideoPath).catch(() => {});
    }
    await fsp.unlink(mp4Path).catch(() => {});
  }
}

export async function capturePageScreenshot(url) {
  const executablePath = resolveBrowserExecutable();
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    channel: executablePath ? undefined : "chrome",
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1800);

    const pngBuffer = await page.screenshot({ type: "png" });
    const thumbBuffer = await sharp(pngBuffer)
      .resize(800, 500, { fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();

    await context.close();
    return thumbBuffer;
  } finally {
    await browser.close().catch(() => {});
  }
}
