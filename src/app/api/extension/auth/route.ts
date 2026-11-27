import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { corsHeaders } from "@/lib/supabase/bearer";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(req.headers.get("origin")),
  });
}

export async function POST(req: NextRequest) {
  const headers = corsHeaders(req.headers.get("origin"));

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        mode: "local",
        access_token: "local-demo-token",
        refresh_token: "local-demo-refresh",
        expires_at: Math.floor(Date.now() / 1000) + 86400 * 30,
        email: "local@minha-mente",
      },
      { headers }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: "login" | "refresh";
      email?: string;
      password?: string;
      refresh_token?: string;
    };

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    if (body.action === "refresh") {
      if (!body.refresh_token) {
        return NextResponse.json(
          { error: "refresh_token obrigatório." },
          { status: 400, headers }
        );
      }

      const { data, error } = await supabase.auth.refreshSession({
        refresh_token: body.refresh_token,
      });

      if (error || !data.session || !data.user) {
        return NextResponse.json(
          { error: error?.message || "Sessão expirada." },
          { status: 401, headers }
        );
      }

      return NextResponse.json(
        {
          mode: "supabase",
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
          expires_at: data.session.expires_at,
          email: data.user.email,
        },
        { headers }
      );
    }

    if (!body.email || !body.password) {
      return NextResponse.json(
        { error: "Informe e-mail e senha." },
        { status: 400, headers }
      );
    }

    const allowedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (allowedEmail && body.email.trim().toLowerCase() !== allowedEmail) {
      return NextResponse.json(
        { error: "E-mail não autorizado para administração." },
        { status: 403, headers }
      );
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: body.email.trim(),
      password: body.password,
    });

    if (error || !data.session || !data.user) {
      return NextResponse.json(
        { error: error?.message || "Credenciais inválidas." },
        { status: 401, headers }
      );
    }

    return NextResponse.json(
      {
        mode: "supabase",
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        email: data.user.email,
      },
      { headers }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao autenticar extensão.";
    return NextResponse.json({ error: message }, { status: 500, headers });
  }
}
