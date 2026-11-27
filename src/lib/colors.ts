import sharp from "sharp";
import type { ColorBucket } from "@/types/card";

export function hexToRgb(hex: string): [number, number, number] {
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
  return [27, 29, 36];
}

export function rgbToHsl(r: number, g: number, b: number) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s, l };
}

export function mapHexToBucket(hex: string): ColorBucket {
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

function toHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((n) =>
        Math.max(0, Math.min(255, Math.round(n)))
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

export async function extractColorsFromImageBuffer(buffer: Buffer): Promise<{
  colors: string[];
  color_buckets: ColorBucket[];
}> {
  try {
    const { data, info } = await sharp(buffer)
      .resize(32, 32, { fit: "cover" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const quantMap = new Map<
      string,
      { count: number; rSum: number; gSum: number; bSum: number }
    >();

    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const qr = Math.round(r / 32) * 32;
      const qg = Math.round(g / 32) * 32;
      const qb = Math.round(b / 32) * 32;
      const key = `${qr},${qg},${qb}`;
      const entry = quantMap.get(key) || {
        count: 0,
        rSum: 0,
        gSum: 0,
        bSum: 0,
      };
      entry.count += 1;
      entry.rSum += r;
      entry.gSum += g;
      entry.bSum += b;
      quantMap.set(key, entry);
    }

    const sorted = Array.from(quantMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
      .map((e) => ({
        r: e.rSum / e.count,
        g: e.gSum / e.count,
        b: e.bSum / e.count,
      }));

    const colors: string[] = [];
    const buckets = new Set<ColorBucket>();

    for (const c of sorted) {
      const hex = toHex(c.r, c.g, c.b);
      if (!colors.includes(hex) && colors.length < 3) {
        colors.push(hex);
      }
      buckets.add(mapHexToBucket(hex));
      if (buckets.size >= 3) break;
    }

    return {
      colors: colors.length ? colors : ["#1b1d24"],
      color_buckets: buckets.size ? Array.from(buckets) : ["dark"],
    };
  } catch {
    return { colors: ["#1b1d24"], color_buckets: ["dark"] };
  }
}
