import type { Metadata } from "next";
import "./globals.css";
import "@arco-design/web-react/dist/css/arco.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "互联网内容分析系统",
  description: "前端 AI 竞赛示例项目",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

