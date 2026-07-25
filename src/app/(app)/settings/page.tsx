import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProfileForm } from "@/features/settings/ProfileForm";
import { SignOutButton } from "@/features/settings/SignOutButton";
import {
  AI_MODEL,
  DAILY_EXTRACT_LIMIT,
  DAILY_REPORT_LIMIT,
} from "@/lib/ai/config";
import { getAiUsageToday } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/db";

export const metadata = { title: "設定" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [profileRes, usage] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    getAiUsageToday(supabase, user.id),
  ]);
  const profile = (profileRes.data ?? null) as Profile | null;

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="設定" />

      <Card>
        <h2 className="mb-1 text-sm font-semibold text-zinc-900">
          プロフィール
        </h2>
        <p className="mb-4 text-sm text-zinc-600">
          AI分析の精度向上のための情報です。すべて任意です。
        </p>
        <ProfileForm initial={profile} />
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-zinc-900">AI利用状況</h2>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-zinc-50 p-3">
            <dt className="text-xs text-zinc-500">今日のレポート生成</dt>
            <dd className="mt-1 font-semibold text-zinc-900">
              {usage.report} / {DAILY_REPORT_LIMIT} 回
            </dd>
          </div>
          <div className="rounded-lg bg-zinc-50 p-3">
            <dt className="text-xs text-zinc-500">今日の帳票読み取り</dt>
            <dd className="mt-1 font-semibold text-zinc-900">
              {usage.extract} / {DAILY_EXTRACT_LIMIT} 回
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-zinc-500">
          使用モデル: {AI_MODEL}（.env.local の AI_MODEL で変更できます）
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-zinc-900">アカウント</h2>
        <p className="mb-4 text-sm text-zinc-600">{user.email}</p>
        <SignOutButton />
      </Card>

      <Card>
        <h2 className="mb-2 text-sm font-semibold text-zinc-900">免責事項</h2>
        <p className="text-sm leading-relaxed text-zinc-600">
          HealthLensは医療機器ではありません。表示・生成される情報は診断や治療の根拠となるものではなく、健康管理の参考情報です。検査値や体調に不安がある場合は、必ず医療機関に相談してください。
        </p>
      </Card>
    </div>
  );
}
