import { NextRequest, NextResponse } from "next/server";
import { createCard, listCards } from "@/lib/repository";
import { isAdminSession, isSupabaseConfigured } from "@/lib/supabase/server";
import type { BlockType, ColorBucket, CreateCardInput, SortOption } from "@/types/card";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const block = (sp.get("block") as BlockType | "all" | null) ?? "all";
    const q = sp.get("q") ?? "";
    const tag = sp.get("tag") ?? "";
    const color = (sp.get("color") as ColorBucket | "" | null) ?? "";
    const favoritesOnly = sp.get("favorites") === "true";
    const sort = (sp.get("sort") as SortOption | null) ?? "recent";

    const data = await listCards({
      block,
      q,
      tag,
      color,
      favoritesOnly,
      sort,
    });

    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao listar cards.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (isSupabaseConfigured()) {
      const admin = await isAdminSession();
      if (!admin) {
        return NextResponse.json(
          { error: "Autenticação de administrador necessária para salvar." },
          { status: 401 }
        );
      }
    }

    const body = (await req.json()) as CreateCardInput;
    if (!body.quickInput?.trim() && !body.title?.trim() && !body.content?.trim() && !body.url?.trim()) {
      return NextResponse.json(
        { error: "Envie um texto, link ou título para salvar." },
        { status: 400 }
      );
    }

    const created = await createCard(body);
    return NextResponse.json({ card: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao salvar card.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
