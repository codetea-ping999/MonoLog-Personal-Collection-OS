import type { Metadata } from "next";
import "./globals.css";
import { isMockMode } from "@/lib/mock/mode";

export const metadata: Metadata = {
  title: "MonoLog | Personal Collection OS",
  description: "自分のコレクションを静かに整える、個人向けコレクションOS。",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body>{isMockMode() && <div role="status" className="bg-amber-100 px-4 py-1.5 text-center text-[11px] font-bold text-amber-900">ダミーデータで動作中です。変更はサーバーを再起動すると元に戻ります。</div>}{children}</body>
    </html>
  );
}
