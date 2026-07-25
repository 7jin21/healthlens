import { PulseIcon } from "@/components/icons";

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg bg-zinc-900 px-4 py-3 text-xs leading-relaxed text-zinc-100">
      {children}
    </pre>
  );
}

export default function SetupPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="mb-8 flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary-700 text-white">
          <PulseIcon className="size-6" />
        </span>
        <div>
          <h1 className="text-xl font-bold text-zinc-900">
            HealthLens 初期セットアップ
          </h1>
          <p className="text-sm text-zinc-600">
            環境変数が未設定のため、アプリを起動できません。以下の手順で設定してください。
          </p>
        </div>
      </div>

      <ol className="flex list-decimal flex-col gap-6 pl-5 text-sm text-zinc-800">
        <li>
          <p className="mb-2 font-medium">環境変数ファイルを作成する</p>
          <Code>{`copy .env.example .env.local`}</Code>
        </li>
        <li>
          <p className="mb-2 font-medium">
            Supabaseプロジェクトを作成し、キーを設定する
          </p>
          <p className="mb-2 text-zinc-600">
            supabase.com で新規プロジェクトを作成 → Project Settings → API から
            URL と anon key をコピーし、.env.local に貼り付けます。
          </p>
          <Code>{`NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...`}</Code>
        </li>
        <li>
          <p className="mb-2 font-medium">データベースを初期化する</p>
          <p className="text-zinc-600">
            Supabaseダッシュボードの SQL Editor で
            <code className="mx-1 rounded bg-zinc-100 px-1.5 py-0.5 text-xs">
              supabase/migrations/00001_init.sql
            </code>
            の内容を実行します。
          </p>
        </li>
        <li>
          <p className="mb-2 font-medium">Anthropic APIキーを設定する</p>
          <Code>{`ANTHROPIC_API_KEY=sk-ant-...`}</Code>
        </li>
        <li>
          <p className="font-medium">開発サーバーを再起動する</p>
          <p className="text-zinc-600">
            .env.local の変更後は npm run dev を再起動すると、この画面の代わりにログイン画面が表示されます。
          </p>
        </li>
      </ol>

      <p className="mt-8 text-xs text-zinc-500">
        詳しい手順は README.md を参照してください。
      </p>
    </div>
  );
}
