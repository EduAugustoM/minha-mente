import { NextRequest, NextResponse } from "next/server";
import { deleteCard, updateCard } from "@/lib/repository";
import { isAdminSession, isSupabaseConfigured } from "@/lib/supabase/server";
import type { UpdateCardInput } from "@/types/card";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (isSupabaseConfigured()) {
      const admin = await isAdminSession();
      if (!admin) {
        return NextResponse.json(
          { error: "Autenticação necessária para editar." },
          { status: 401 }
        );
      }
    }

    const { id } = await context.params;
    const body = (await req.json()) as UpdateCardInput;
    const updated = await updateCard(id, body);
    return NextResponse.json({ card: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao atualizar card.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (isSupabaseConfigured()) {
      const admin = await isAdminSession();
      if (!admin) {
        return NextResponse.json(
          { error: "Autenticação necessária para excluir." },
          { status: 401 }
        );
      }
    }

    const { id } = await context.params;
    await deleteCard(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao excluir card.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
