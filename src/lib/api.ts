import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

type AuthedContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: User;
};

/**
 * APIルート共通の認証チェック。未認証なら null を返す。
 */
export async function getAuthedContext(): Promise<AuthedContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return { supabase, user };
}

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export const UNAUTHORIZED = () =>
  jsonError("ログインが必要です。再度ログインしてください。", 401);
