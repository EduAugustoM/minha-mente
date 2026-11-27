export interface AiEnrichmentResult {
  tags: string[];
  summary: string | null;
  ocrText: string | null;
}

export async function enrichWithGemini(input: {
  title?: string;
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<AiEnrichmentResult | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const parts: Array<
      | { text: string }
      | { inline_data: { mime_type: string; data: string } }
    > = [
      {
        text: `Analise o item salvo abaixo e responda SOMENTE em JSON válido no formato {"tags":["tag1","tag2","tag3"],"summary":"resumo curto em português do Brasil (máx 150 caracteres)","ocrText":"texto visível na imagem ou null"}.
Regras: tags em minúsculas sem #, máximo 5 tags úteis (estilo, tema, tecnologia).
Título: ${input.title || ""}
Texto: ${(input.text || "").slice(0, 3500)}`,
      },
    ];

    if (input.imageBase64) {
      parts.push({
        inline_data: {
          mime_type: input.imageMimeType || "image/webp",
          data: input.imageBase64,
        },
      });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!res.ok) return null;

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;

    const parsed = JSON.parse(raw) as {
      tags?: unknown[];
      summary?: string | null;
      ocrText?: string | null;
    };

    const tags = Array.isArray(parsed.tags)
      ? parsed.tags
          .map((t) => String(t).trim().toLowerCase().replace(/^#/, ""))
          .filter(Boolean)
          .slice(0, 5)
      : [];

    return {
      tags,
      summary:
        typeof parsed.summary === "string" && parsed.summary.trim()
          ? parsed.summary.trim()
          : null,
      ocrText:
        typeof parsed.ocrText === "string" && parsed.ocrText.trim()
          ? parsed.ocrText.trim()
          : null,
    };
  } catch {
    return null;
  }
}
