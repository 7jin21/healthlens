import { PageHeader } from "@/components/ui/PageHeader";
import { CheckupImportFlow } from "@/features/checkup/CheckupImportFlow";

export const metadata = { title: "健康診断の登録" };

export default function CheckupImportPage() {
  return (
    <div>
      <PageHeader
        title="健康診断の登録"
        description="結果表のPDF・写真からAIが検査値を読み取ります。保存前に必ず内容を確認できます。"
      />
      <CheckupImportFlow />
    </div>
  );
}
