import { PageHeader } from "@/components/ui/PageHeader";
import { AppleImport } from "@/features/apple-import/AppleImport";

export const metadata = { title: "Apple ヘルスケアの取り込み" };

export default function AppleHealthImportPage() {
  return (
    <div>
      <PageHeader
        title="Apple ヘルスケアの取り込み"
        description="書き出しファイルをブラウザ内で解析し、日次の集計値だけを保存します。"
      />
      <AppleImport />
    </div>
  );
}
