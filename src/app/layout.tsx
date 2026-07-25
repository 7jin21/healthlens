import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "HealthLens — AIヘルスチェック",
    template: "%s | HealthLens",
  },
  description:
    "散らばった健康データを、ひとつの示唆に。Apple ヘルスケア・InBody・健康診断をAIが横断分析する個人用ヘルスチェックアプリ。",
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
