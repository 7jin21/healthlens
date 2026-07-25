"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PulseIcon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";

function translateAuthError(message: string, mode: "signin" | "signup"): string {
  if (message.includes("Invalid login credentials")) {
    return "メールアドレスまたはパスワードが正しくありません。";
  }
  if (message.includes("Email not confirmed")) {
    return "メールアドレスが未確認です。届いている確認メールのリンクを開いてから、もう一度ログインしてください。";
  }
  if (message.includes("already registered")) {
    return "このメールアドレスは登録済みです。ログインしてください。";
  }
  if (message.toLowerCase().includes("password")) {
    return "パスワードは8文字以上で設定してください。";
  }
  return mode === "signin"
    ? "ログインに失敗しました。時間をおいて再試行してください。"
    : "登録に失敗しました。時間をおいて再試行してください。";
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === "signin") {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (authError) {
          setError(translateAuthError(authError.message, mode));
          setLoading(false);
          return;
        }
        router.push("/");
        router.refresh();
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (authError) {
          setError(translateAuthError(authError.message, mode));
          setLoading(false);
          return;
        }
        if (data.session) {
          router.push("/");
          router.refresh();
        } else {
          setInfo(
            "確認メールを送信しました。メール内のリンクを開いて登録を完了してください。",
          );
          setLoading(false);
        }
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "接続に失敗しました。時間をおいて再試行してください。",
      );
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-50 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-700 text-white">
            <PulseIcon className="size-7" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-zinc-900">HealthLens</h1>
            <p className="mt-1 text-sm text-zinc-600">
              散らばった健康データを、ひとつの示唆に。
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
          >
            {error && <Alert tone="error">{error}</Alert>}
            {info && <Alert tone="success">{info}</Alert>}
            <Input
              label="メールアドレス"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="パスワード"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              placeholder="8文字以上"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Button type="submit" loading={loading} className="w-full">
              {mode === "signin" ? "ログイン" : "アカウントを作成"}
            </Button>
          </form>
          <button
            type="button"
            className="mt-4 w-full text-center text-sm text-primary-700 hover:underline"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError(null);
              setInfo(null);
            }}
          >
            {mode === "signin"
              ? "はじめての方はこちら（アカウント作成）"
              : "アカウントをお持ちの方はログイン"}
          </button>
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-zinc-400">
          本アプリは医療機器ではありません。
          <br />
          表示される情報は診断ではなく参考情報です。
        </p>
      </div>
    </div>
  );
}
