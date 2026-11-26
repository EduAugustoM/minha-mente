import { NextResponse } from "next/server";
import {
  getSessionUser,
  isAdminSession,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export async function GET() {
  const configured = isSupabaseConfigured();
  const isAdmin = await isAdminSession();
  const user = configured ? await getSessionUser() : null;

  return NextResponse.json({
    mode: configured ? "supabase" : "local",
    isAdmin,
    email: user?.email ?? null,
  });
}
