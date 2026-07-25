import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  // cookies() を先に呼ぶことでページを動的レンダリングにし、
  // ビルド時の静的プリレンダリングで環境変数チェックが走らないようにする
  const cookieStore = await cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabaseの環境変数が未設定です。.env.local を確認してください。",
    );
  }

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Component からは cookie を書き込めない仕様のため無視する。
          // セッションの更新は middleware 側で行われる。
        }
      },
    },
  });
}
