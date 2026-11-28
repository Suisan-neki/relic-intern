import type { Metadata } from "next";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  title: `${SITE_NAME} | ${SITE_TAGLINE}`,
  description:
    "医療機関のWebサイトやアプリのスクリーンショットから、医療広告ガイドラインで問題になりやすい表現を画面ごとに見つけ、ガイドラインに当たる表現とAIっぽい言い回しを同時に直す修正案を出します。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
