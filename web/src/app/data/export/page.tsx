"use client";

import { useState } from "react";
import { Button, Card, Message, Spin } from "@arco-design/web-react";
import { IconDownload } from "@arco-design/web-react/icon";
import { db } from "@/lib/db";

/**
 * 数据导出页面 - 导出 IndexedDB 数据为 JSON 文件
 * 用于 WebSocket 服务器的种子数据
 */
export default function DataExportPage() {
  const [exporting, setExporting] = useState(false);
  const [stats, setStats] = useState<{ webMedia: number; weibo: number } | null>(null);

  const handleExport = async () => {
    try {
      setExporting(true);

      // 从 IndexedDB 读取所有数据
      const webMedia = await db.webMedia.toArray();
      const weibo = await db.weibo.toArray();

      setStats({ webMedia: webMedia.length, weibo: weibo.length });

      // 构造导出数据
      const exportData = {
        version: "1.0",
        exportTime: new Date().toISOString(),
        data: {
          webMedia,
          weibo,
        },
        meta: {
          webMediaCount: webMedia.length,
          weiboCount: weibo.length,
          totalCount: webMedia.length + weibo.length,
        },
      };

      // 转换为 JSON
      const jsonStr = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);

      // 创建下载链接
      const a = document.createElement("a");
      a.href = url;
      a.download = `seed-data-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      Message.success("数据导出成功！文件已下载");
    } catch (error) {
      console.error("导出失败:", error);
      Message.error("数据导出失败");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="max-w-2xl mx-auto">
        <Card
          title="📦 数据导出"
          className="bg-white border-slate-200 shadow-sm"
        >
          <div className="space-y-6">
            <div className="text-slate-600">
              <h3 className="text-lg font-semibold mb-3 text-slate-800">导出说明</h3>
              <ul className="list-disc list-inside space-y-2 text-sm">
                <li>导出 IndexedDB 中的所有网媒和微博数据</li>
                <li>生成 JSON 文件供 WebSocket 服务器使用</li>
                <li>
                  文件将保存到{" "}
                  <code className="bg-slate-100 text-slate-800 px-2 py-1 rounded border border-slate-200">
                    /server/seed-data.json
                  </code>
                </li>
                <li>导出后需要重启 WebSocket 服务器</li>
              </ul>
            </div>

            {stats && (
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <h4 className="text-sm font-semibold text-slate-600 mb-2">
                  数据统计
                </h4>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="text-2xl font-bold text-blue-600">
                      {stats.webMedia}
                    </div>
                    <div className="text-xs text-slate-500">网媒数据</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-purple-600">
                      {stats.weibo}
                    </div>
                    <div className="text-xs text-slate-500">微博数据</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-green-600">
                      {stats.webMedia + stats.weibo}
                    </div>
                    <div className="text-xs text-slate-500">总计</div>
                  </div>
                </div>
              </div>
            )}

            <Button
              type="primary"
              size="large"
              long
              icon={<IconDownload />}
              onClick={handleExport}
              loading={exporting}
            >
              {exporting ? "正在导出..." : "导出数据"}
            </Button>

            <div className="text-xs text-slate-500">
              <p className="mb-2 font-semibold text-slate-700">💡 使用步骤：</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>点击"导出数据"按钮，下载 JSON 文件</li>
                <li>将下载的文件重命名为 seed-data.json</li>
                <li>
                  移动到项目根目录的{" "}
                  <code className="bg-slate-100 px-1 rounded border border-slate-200">server/</code>{" "}
                  文件夹
                </li>
                <li>
                  运行{" "}
                  <code className="bg-slate-100 px-1 rounded border border-slate-200">
                    npm run ws-server
                  </code>
                </li>
              </ol>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

