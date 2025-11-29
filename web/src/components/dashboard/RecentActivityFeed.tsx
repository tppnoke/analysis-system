"use client";

import { Tag, Space, Badge } from "@arco-design/web-react";
import { IconClockCircle, IconFire } from "@arco-design/web-react/icon";

interface ActivityItem {
  id: string;
  title: string;
  source: string;
  type: "webmedia" | "weibo";
  time: string;
  hotScore?: number;
}

interface RecentActivityFeedProps {
  data: ActivityItem[];
  height?: number;
}

export default function RecentActivityFeed({
  data,
  height = 400,
}: RecentActivityFeedProps) {
  if (data.length === 0) {
    return (
      <div
        className="rounded-lg p-4 flex items-center justify-center h-full"
        style={{ height }}
      >
        <div className="text-center text-slate-400">
          <IconClockCircle className="text-4xl mb-2 opacity-50" />
          <div className="text-sm">暂无新动态</div>
          <div className="text-xs mt-1 opacity-60">等待实时推送...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden h-full" style={{ height }}>
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="text-sm font-semibold text-slate-600 flex items-center gap-2">
          <IconClockCircle className="text-blue-600" />
          最新动态
        </h3>
        <Badge
          count={data.length}
          maxCount={99}
          dot={false}
          className="bg-blue-600 shadow-lg shadow-blue-500/20"
        />
      </div>

      <div className="space-y-3 overflow-y-auto pr-2 custom-scrollbar" style={{ maxHeight: height - 50 }}>
        {data.map((item, index) => (
          <div
            key={item.id}
            className="relative p-3 rounded-xl border border-slate-100 bg-white hover:bg-slate-50 hover:border-blue-200 transition-all duration-300 cursor-pointer animate-fade-in-up group shadow-sm hover:shadow-md"
            style={{
              animationDelay: `${index * 50}ms`,
            }}
          >
            <div className="flex items-start gap-3 relative z-10">
              {/* NEW Badge */}
              {index < 3 && (
                <div className="flex-shrink-0 absolute -top-1 -left-1">
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-gradient-to-r from-red-500 to-pink-600 text-white shadow-lg shadow-red-500/20 animate-pulse">
                    NEW
                  </span>
                </div>
              )}

              {/* Timeline Dot */}
              <div className="flex-shrink-0 mt-1.5 ml-1">
                <div
                  className={`w-2 h-2 rounded-full ${
                    item.type === "webmedia"
                      ? "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.4)]"
                      : "bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.4)]"
                  }`}
                />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 pl-1">
                <div className="flex items-start gap-2 mb-1.5">
                  <Tag
                    size="small"
                    color={item.type === "webmedia" ? "arcoblue" : "purple"}
                    className="flex-shrink-0 !bg-opacity-10 !border-none font-bold"
                  >
                    {item.type === "webmedia" ? "网媒" : "微博"}
                  </Tag>
                  <div className="text-sm text-slate-700 font-medium line-clamp-2 flex-1 group-hover:text-blue-600 transition-colors">
                    {item.title}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 group-hover:text-slate-500 transition-colors">
                  <Space size="mini">
                    <span>{item.source}</span>
                    <span>•</span>
                    <span className="text-blue-500/80 flex items-center gap-1">
                      {item.time}
                    </span>
                  </Space>
                  {item.hotScore && (
                    <div className="flex items-center gap-1">
                      <IconFire className="text-orange-500/80" />
                      <span className="text-orange-500/80 font-mono">
                        {formatHotScore(item.hotScore)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatHotScore(score: number): string {
  if (score >= 10000) {
    return (score / 10000).toFixed(1) + "w";
  }
  return score.toString();
}
