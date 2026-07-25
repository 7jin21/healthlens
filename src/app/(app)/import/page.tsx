import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { CameraIcon, FileIcon, UploadIcon } from "@/components/icons";

const SOURCES = [
  {
    href: "/import/apple-health",
    icon: UploadIcon,
    title: "Apple ヘルスケア",
    description:
      "iPhoneの書き出しファイル（zip）から、歩数・睡眠・心拍・体重などの履歴を一括で取り込みます。ブラウザ内で解析され、生データは送信されません。",
    chip: "zip / xml",
  },
  {
    href: "/import/inbody",
    icon: CameraIcon,
    title: "InBody（体組成）",
    description:
      "結果用紙の写真からAIが骨格筋量・体脂肪率・内臓脂肪レベルを読み取ります。手動入力もできます。",
    chip: "写真 / 手動",
  },
  {
    href: "/import/checkup",
    icon: FileIcon,
    title: "健康診断・人間ドック",
    description:
      "結果表のPDF・写真からAIが検査値を読み取り、基準値と紐づけて経年比較できる形で保存します。",
    chip: "PDF / 写真 / 手動",
  },
];

export default function ImportPage() {
  return (
    <div>
      <PageHeader
        title="データの取り込み"
        description="3つのデータソースを集めるほど、AI分析の精度が上がります。どれか1つだけでも分析できます。"
      />
      <div className="flex flex-col gap-4">
        {SOURCES.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="group flex items-start gap-4 rounded-xl border border-zinc-200 bg-white p-5 transition-colors hover:border-primary-600"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
              <s.icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-zinc-900">{s.title}</p>
                <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-600">
                  {s.chip}
                </span>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-zinc-600">
                {s.description}
              </p>
            </div>
            <span className="mt-1 text-sm font-medium text-primary-700 group-hover:underline">
              開く →
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
