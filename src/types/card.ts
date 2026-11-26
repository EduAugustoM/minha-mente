export type BlockType = "3d" | "link" | "prompt_x" | "video" | "image" | "note";

export type PlatformType = "youtube" | "instagram" | "x" | "web" | "webgl" | null;

export type PreviewStatus = "ready" | "pending" | "failed";

export type ColorBucket =
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "cyan"
  | "blue"
  | "purple"
  | "pink"
  | "dark"
  | "light";

export type SortOption = "recent" | "favorites" | "az" | "random";

export interface Card {
  id: string;
  slug: string;
  block_type: BlockType;
  title: string;
  url: string | null;
  author: string | null;
  author_handle: string | null;
  summary: string | null;
  content: string | null;
  platform: PlatformType;
  embed_url: string | null;
  thumb_url: string | null;
  video_loop_url: string | null;
  aspect_ratio: number;
  tags: string[];
  stack: string[];
  colors: string[];
  color_buckets: ColorBucket[];
  is_favorite: boolean;
  is_private: boolean;
  preview_status: PreviewStatus;
  created_at: string;
  updated_at: string;
}

export interface CardFilters {
  block?: BlockType | "all";
  q?: string;
  tag?: string;
  color?: ColorBucket | "";
  favoritesOnly?: boolean;
  sort?: SortOption;
}

export interface CreateCardInput {
  block_type?: BlockType;
  title?: string;
  url?: string | null;
  author?: string | null;
  author_handle?: string | null;
  summary?: string | null;
  content?: string | null;
  platform?: PlatformType;
  embed_url?: string | null;
  thumb_url?: string | null;
  video_loop_url?: string | null;
  aspect_ratio?: number;
  tags?: string[];
  stack?: string[];
  colors?: string[];
  color_buckets?: ColorBucket[];
  is_favorite?: boolean;
  is_private?: boolean;
  preview_status?: PreviewStatus;
  quickInput?: string;
}

export interface UpdateCardInput {
  block_type?: BlockType;
  title?: string;
  url?: string | null;
  author?: string | null;
  author_handle?: string | null;
  summary?: string | null;
  content?: string | null;
  tags?: string[];
  stack?: string[];
  is_favorite?: boolean;
  is_private?: boolean;
}

export interface BlockDefinition {
  key: BlockType | "all";
  label: string;
  description: string;
}

export const BLOCKS: BlockDefinition[] = [
  { key: "all", label: "Tudo", description: "Todos os ativos salvos na sua mente" },
  { key: "3d", label: "3D", description: "Cenas WebGL, Three.js e demos interativas com prévia em movimento" },
  { key: "link", label: "Links", description: "Artigos, pesquisas, ferramentas e referências da web" },
  { key: "prompt_x", label: "Prompts X", description: "Prompts e threads salvos do X.com prontos para copiar" },
  { key: "video", label: "Vídeos", description: "Vídeos e reels do YouTube, Instagram e X" },
  { key: "image", label: "Imagens", description: "Referências visuais, cartazes e UI shots" },
  { key: "note", label: "Notas", description: "Pensamentos rápidos, rascunhos e trechos de estudo" },
];

export interface ColorSwatch {
  key: ColorBucket;
  label: string;
  hex: string;
}

export const COLOR_SWATCHES: ColorSwatch[] = [
  { key: "red", label: "Vermelho", hex: "#e82127" },
  { key: "orange", label: "Laranja", hex: "#d97757" },
  { key: "yellow", label: "Amarelo", hex: "#f0b90b" },
  { key: "green", label: "Verde", hex: "#3ecf8e" },
  { key: "cyan", label: "Ciano", hex: "#00d4ff" },
  { key: "blue", label: "Azul", hex: "#0070f3" },
  { key: "purple", label: "Roxo", hex: "#5e6ad2" },
  { key: "pink", label: "Rosa", hex: "#ff385c" },
  { key: "dark", label: "Escuro", hex: "#14151a" },
  { key: "light", label: "Claro", hex: "#f4f4f2" },
];
