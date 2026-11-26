import sharp from "sharp";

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

function mapHslToBucket({ h, s, l }) {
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

function toHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0"))
      .join("")
  );
}

export async function extractColorsFromBuffer(imageBuffer) {
  if (!imageBuffer) {
    return { colors: ["#1b1d24"], color_buckets: ["dark"] };
  }

  try {
    const { data, info } = await sharp(imageBuffer)
      .resize(32, 32, { fit: "cover" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const quantMap = new Map();
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const qr = Math.round(r / 32) * 32;
      const qg = Math.round(g / 32) * 32;
      const qb = Math.round(b / 32) * 32;
      const key = `${qr},${qg},${qb}`;
      const entry = quantMap.get(key) || { count: 0, rSum: 0, gSum: 0, bSum: 0 };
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

    const colors = [];
    const buckets = new Set();

    for (const c of sorted) {
      const hex = toHex(c.r, c.g, c.b);
      if (!colors.includes(hex) && colors.length < 3) {
        colors.push(hex);
      }
      buckets.add(mapHslToBucket(rgbToHsl(c.r, c.g, c.b)));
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
