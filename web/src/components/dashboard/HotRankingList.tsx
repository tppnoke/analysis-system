"use client";

import { Tag, Space } from "@arco-design/web-react";
import { IconFire } from "@arco-design/web-react/icon";

interface RankingItem {
  id: string;
  title: string;
  source: string;
  hotScore: number; 
  time: string;
}

interface HotRankingListProps {
  data: RankingItem[];
  type: "webmedia" | "weibo";
  height?: number;
}

export default function HotRankingList({
  data,
  type,
  height = 400,
}: HotRankingListProps) {
  const title = type === "webmedia" ? "网媒报道榜" : "微博热搜榜";
  
  // More vibrant gradients for top 3
  const getRankStyle = (index: number) => {
    if (index === 0) return "bg-gradient-to-br from-yellow-400 to-orange-500 shadow-orange-200";
    if (index === 1) return "bg-gradient-to-br from-slate-300 to-slate-500 shadow-slate-200";
    if (index === 2) return "bg-gradient-to-br from-orange-300 to-orange-500 shadow-orange-100";
    return "bg-slate-100 text-slate-500";
  };

  return (
    <div className="overflow-hidden h-full" style={{ height }}>
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="text-sm font-semibold text-slate-600 flex items-center gap-2">
          <IconFire className="text-orange-500" />
          {title}
        </h3>
        <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
          实时 Top10
        </span>
      </div>

      <div className="space-y-2 overflow-y-auto pr-2 custom-scrollbar" style={{ maxHeight: height - 50 }}>
        {data.slice(0, 10).map((item, index) => (
          <div
            key={item.id}
            className="relative p-3 rounded-xl border border-transparent hover:border-slate-200 hover:bg-slate-50 transition-all duration-300 cursor-pointer group animate-fade-in-up"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className="flex items-center gap-3">
              {/* Rank Badge */}
              <div
                className={`
                  flex-shrink-0 w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs text-white shadow-md
                  ${getRankStyle(index)}
                  transform group-hover:scale-110 transition-transform duration-300
                `}
              >
                {index + 1}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="text-sm text-slate-700 font-medium truncate mb-1 group-hover:text-blue-600 transition-colors">
                  {item.title}
                </div>
                <div className="flex items-center justify-between">
                  <Space size="mini">
                    <span className="text-xs text-slate-400">{item.source}</span>
                  </Space>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-mono text-orange-500/80 group-hover:text-orange-600 transition-colors">
                      {formatHotScore(item.hotScore)}
                    </span>
                    <IconFire className="text-orange-500/50 text-[10px]" />
                  </div>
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
