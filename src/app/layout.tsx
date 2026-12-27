import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Roundtable · 你的下一轮面试",
  description: "英文实时语音、Java 编程、中文复盘。专注每一轮 SDE 模拟面试。",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
