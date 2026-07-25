# HealthLens（healthcare）

> このファイルには「このプロジェクト固有の情報」だけを書く。
> 全アプリ共通のルールは `.claude/rules/` にある。共通ルールをここに複製しない。
> このファイルは200行未満を維持する。

## プロジェクト概要

- 一言で言うと: iPhoneヘルスケア・InBody・健康診断結果を統合し、AIが専門家パネルの視点で横断分析する個人用ヘルスチェックアプリ
- 解決する課題: 3つのソースに散らばった健康データを1か所に集め、「データはあるのに解釈がない」状態を解消する
- 現在のフェーズ: プロトタイプ（個人利用 v1）
- 設計ドキュメント: `docs/DESIGN.md`（ビジョン・差別化・ロードマップ）

## 想定ユーザー

- 主なユーザー: 開発者本人（将来的に家族・一般公開を視野）
- 利用シーン: 週1回程度のダッシュボード確認、健診・InBody測定後の登録、月1回程度のAI分析
- 主なデバイス: PC + モバイル（UIは常にモバイル幅375pxを最優先で確認する）

## コア価値

- このアプリの核になる体験: **取り込んだ全データをAIが横断分析した「総合ヘルスチェックレポート」**
- 絶対に壊してはいけない機能: データの取り込みと保存（Apple Health取込・InBody/健診の登録）、過去データの閲覧

機能追加・変更の判断に迷ったら、「コア価値を強くするか」で判断する（詳細は product-excellence.md）。

## 技術スタック

- Next.js 15 (App Router) / React 19 / TypeScript / Tailwind CSS v4
- Supabase: Auth（メール+パスワード）/ DB（Postgres, 全テーブルRLS有効）
- ホスティング: Vercel
- 外部連携: Anthropic Claude API（帳票の構造化抽出・レポート生成）
- チャート: recharts / Markdown表示: react-markdown / ZIP解析: fflate
- PWA: しない（v1。ロードマップ上はv1.5で検討）

## 実行コマンド

```bash
npm run dev        # 開発サーバー起動
npm run build      # 本番ビルド
npm run lint       # Lint (eslint src)
npm run typecheck  # 型チェック (tsc --noEmit)
npm run test       # テスト (vitest run)
```

## ディレクトリ構成

```text
src/
├── app/          # ルーティング。(app)グループが認証済み画面、api/ がAPIルート
├── components/   # 共有UI（ui/配下が基本コンポーネント、AppNav等）
├── features/     # 機能単位（apple-import, inbody, checkup, analysis, charts, dashboard, settings）
├── lib/          # supabase/, ai/, health/, checkup/, schemas.ts, rate-limit.ts
└── types/        # 共有型定義（db.ts）
supabase/migrations/  # DBスキーマ（SupabaseのSQL Editorで適用）
docs/DESIGN.md        # 設計ドキュメント
```

## このアプリ固有の注意点

- **AIレート制限の上限値**: レポート生成 10回/日、帳票読み取り 30回/日（`src/lib/ai/config.ts`。変更したらこの行も更新する）
- **AIモデル・プロンプトは `src/lib/ai/` に集約**。モデルは環境変数 `AI_MODEL` で上書き可（既定: claude-opus-4-8）。プロンプトを変えたら変更前後の出力を1ケースずつ比較して報告する
- **派生指標（BMI/FFMI/トレンド/基準値判定）は必ずコードで計算**（`lib/health/derived.ts`, `lib/checkup/items.ts`）。AIに計算させない（ハルシネーション防止の設計原則）
- **metric_daily.date はデバイスローカル日付**（UTC変換しない）。日付境界の扱いを変えるとApple Health再取込との整合が壊れる
- **Apple Healthの生データはブラウザ内で解析し、日次集計のみ保存**（プライバシー方針）。サーバーに生XMLを送る変更はしない
- **InBody/健診の画像・PDFは抽出後に破棄し保存しない**（同上）
- 健診項目の標準コード・基準値カタログは `lib/checkup/items.ts`。項目追加時は aliases も登録し、基準値を変えたら `CHECKUP_CATALOG_VERSION` を更新する
- **健診の判定は保存時に確定して `checkup_results` に保存する**（status + 根拠列。00002）。表示・分析は `resolveStoredRefAndStatus`（保存済み優先、なければ計算）を使う。性別変更時は `/api/profile` が全件再計算する
- スキーマ変更は `supabase/migrations/` に追加ファイルで行い、本番適用はユーザーが実施する
- 本アプリは医療機器ではない。診断的な断定表現をUI・プロンプトに入れない（受診勧奨の形にする）

## 共通ルール

以下2つは常に適用される（自動読み込み）:

@.claude/rules/app-quality.md
@.claude/rules/security.md

作業内容に応じて、**実装を始める前に**該当ファイルを読むこと:

| 作業内容 | 読むファイル |
|---|---|
| 機能の追加・提案 | `.claude/rules/product-excellence.md` |
| UIの作成・変更 | `.claude/rules/professional-ui.md` と `.claude/rules/frontend.md` |
| API / DB / 認証 / 外部連携 | `.claude/rules/backend.md` |
| AI機能の実装 | `.claude/rules/ai-integration.md` |
| 公開・リリース前 | `.claude/rules/release-checklist.md` |
| 完了報告の前 | `.claude/rules/testing.md` |
| Git操作 | `.claude/rules/git-workflow.md` |

## スラッシュコマンド

- `/plan-feature [機能の説明]` — プロダクト品質基準で評価してから提案する
- `/db-migration [変更内容]` — 安全確認（4点セット）つきでマイグレーションを作成する
- `/release-check` — 公開前チェックリストを実行する
