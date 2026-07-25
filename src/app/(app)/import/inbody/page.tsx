import { PageHeader } from "@/components/ui/PageHeader";
import { InBodyImportFlow } from "@/features/inbody/InBodyImportFlow";

export const metadata = { title: "InBodyの登録" };

export default function InBodyImportPage() {
  return (
    <div>
      <PageHeader
        title="InBodyの登録"
        description="結果用紙の写真からAIが読み取ります。保存前に必ず内容を確認できます。"
      />
      <InBodyImportFlow />
    </div>
  );
}
