import type { BlockType, Card, ColorBucket } from "@/types/card";

export interface SmartSpace {
  id: string;
  name: string;
  description: string;
  isBuiltin?: boolean;
  block?: BlockType | "all";
  tagsAny?: string[];
  color?: ColorBucket | "";
  query?: string;
}

export const BUILTIN_SPACES: SmartSpace[] = [
  {
    id: "space-3d-webgl",
    name: "Cenas 3D & WebGL",
    description: "Experimentos interativos, shaders e simulações em 3D",
    isBuiltin: true,
    block: "3d",
  },
  {
    id: "space-design-typo",
    name: "Design & Tipografia",
    description: "Pôsteres, fontes, interfaces e referências visuais",
    isBuiltin: true,
    tagsAny: ["design", "tipografia", "fonte", "ui", "poster", "editorial", "figma"],
  },
  {
    id: "space-prompts-ia",
    name: "Prompts & IA",
    description: "Prompts do X.com, fluxos de IA e automações criativas",
    isBuiltin: true,
    tagsAny: ["prompt", "ia", "automacao", "ugc", "video-ai"],
  },
  {
    id: "space-dados",
    name: "Dados & Workflow",
    description: "Artigos e pesquisas sobre análise de dados e produtividade",
    isBuiltin: true,
    tagsAny: ["dados", "carreira", "workflow", "produtividade", "visualização de dados"],
  },
  {
    id: "space-natureza",
    name: "Natureza & Botânica",
    description: "Estudos orgânicos, texturas, fluidos e ilustrações botânicas",
    isBuiltin: true,
    tagsAny: ["natureza", "botanica", "organico", "macro", "água e fluidos"],
  },
];

export function matchesSmartSpace(card: Card, space: SmartSpace): boolean {
  if (space.block && space.block !== "all" && card.block_type !== space.block) {
    return false;
  }

  if (space.color && !(card.color_buckets ?? []).includes(space.color)) {
    return false;
  }

  if (space.tagsAny && space.tagsAny.length > 0) {
    const cardTags = new Set(
      [...(card.tags ?? []), ...(card.stack ?? [])].map((t) =>
        t.trim().toLowerCase()
      )
    );
    const hasMatch = space.tagsAny.some((t) => cardTags.has(t.toLowerCase()));
    if (!hasMatch) return false;
  }

  if (space.query && space.query.trim()) {
    const q = space.query.trim().toLowerCase();
    const hay = [
      card.title,
      card.summary,
      card.content,
      card.author,
      ...(card.tags ?? []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }

  return true;
}
