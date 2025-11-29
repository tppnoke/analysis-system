"use client";

import { Drawer, Descriptions, Tag, Space, Badge } from "@arco-design/web-react";
import type { SentimentData } from "@/types/data";

interface SentimentDetailDrawerProps {
  visible: boolean;
  data: SentimentData | null;
  onClose: () => void;
}

/**
 * 情感分析详情抽屉 - 深色科技风
 */
export default function SentimentDetailDrawer({
  visible,
  data,
  onClose,
}: SentimentDetailDrawerProps) {
  if (!data) return null;

  const getSentimentTag = (sentiment?: string) => {
    if (!sentiment) return <Tag color="gray">未分析</Tag>;
    const config = {
      positive: { color: "green", text: "正面", icon: "😊" },
      neutral: { color: "arcoblue", text: "中性", icon: "😐" },
      negative: { color: "red", text: "负面", icon: "😟" },
    };
    const item = config[sentiment as keyof typeof config];
    return (
      <Tag color={item.color}>
        <span className="mr-1">{item.icon}</span>
        {item.text}
      </Tag>
    );
  };

  const getScoreColor = (score?: number) => {
    if (!score) return "#6b7280";
    if (score >= 75) return "#22c55e";
    if (score >= 50) return "#3b82f6";
    return "#ef4444";
  };

  const getConfidenceBadge = (confidence?: number) => {
    if (!confidence) return null;
    const percent = Math.round(confidence * 100);
    let status: "success" | "warning" | "error" = "success";
    if (percent < 60) status = "error";
    else if (percent < 80) status = "warning";
    return <Badge status={status} text={`${percent}% 置信度`} />;
  };

  return (
    <Drawer
      width={600}
      title={
        <div className="flex items-center justify-between">
          <span className="text-lg font-semibold text-slate-800">情感分析详情</span>
          {getSentimentTag(data.sentiment)}
        </div>
      }
      visible={visible}
      onOk={onClose}
      onCancel={onClose}
      footer={null}
      className="sentiment-detail-drawer"
    >
      <div className="space-y-6">
        {/* 基础信息 */}
        <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-sm">
          <Descriptions
            column={1}
            data={[
              {
                label: "标题",
                value: data.title || "无标题",
              },
              {
                label: "来源",
                value: data.source,
              },
              {
                label: "作者",
                value: data.author || data.userName || "-",
              },
              {
                label: "发布时间",
                value: data.publishTime,
              },
            ]}
            labelStyle={{ color: "#64748b", fontWeight: "500" }}
            valueStyle={{ color: "#1e293b" }}
          />
        </div>

        {/* 内容 */}
        <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-700 mb-2">原文内容</h3>
          <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">
            {data.content}
          </p>
        </div>

        {/* AI 分析结果 */}
        {data.sentiment && (
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-200">
            <h3 className="text-sm font-semibold text-blue-600 mb-3 flex items-center">
              <span className="mr-2">🤖</span>
              AI 智能分析
            </h3>
            
            <Descriptions
              column={1}
              data={[
                {
                  label: "情感倾向",
                  value: (
                    <Space>
                      {getSentimentTag(data.sentiment)}
                      {data.sentimentScore !== undefined && (
                        <span
                          className="font-mono text-lg font-bold"
                          style={{ color: getScoreColor(data.sentimentScore) }}
                        >
                          {data.sentimentScore}
                        </span>
                      )}
                    </Space>
                  ),
                },
                ...(data.sentimentScore !== undefined
                  ? [
                      {
                        label: "情感强度",
                        value: (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className="h-full transition-all duration-500"
                                style={{
                                  width: `${data.sentimentScore}%`,
                                  background: `linear-gradient(90deg, ${getScoreColor(
                                    data.sentimentScore
                                  )}, ${getScoreColor(data.sentimentScore)}dd)`,
                                }}
                              />
                            </div>
                            <span className="text-xs text-slate-500 min-w-[40px]">
                              {data.sentimentScore}/100
                            </span>
                          </div>
                        ),
                      },
                    ]
                  : []),
                {
                  label: "关键词",
                  value: data.aiKeywords?.length ? (
                    <Space wrap>
                      {data.aiKeywords.map((keyword, idx) => (
                        <Tag
                          key={idx}
                          color="arcoblue"
                          className="font-mono"
                        >
                          #{keyword}
                        </Tag>
                      ))}
                    </Space>
                  ) : (
                    <span className="text-slate-400">暂无</span>
                  ),
                },
                ...(data.aiSummary
                  ? [
                      {
                        label: "智能摘要",
                        value: (
                          <div className="text-slate-600 bg-white border border-slate-200 rounded p-2 italic">
                            {data.aiSummary}
                          </div>
                        ),
                      },
                    ]
                  : []),
              ]}
              labelStyle={{
                color: "#64748b",
                fontWeight: "500",
                width: "100px",
              }}
              valueStyle={{ color: "#1e293b" }}
            />
          </div>
        )}

        {/* 互动数据 */}
        <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">互动数据</h3>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {data.viewCount || 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">浏览量</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {data.likeCount || 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">点赞数</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">
                {data.commentCount || 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">评论数</div>
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        .sentiment-detail-drawer .arco-drawer-header {
          background: #ffffff;
          border-bottom: 1px solid #f1f5f9;
        }
        .sentiment-detail-drawer .arco-drawer-body {
          background: #f8fafc;
        }
        .sentiment-detail-drawer .arco-drawer-title {
            color: #1e293b;
        }
        .sentiment-detail-drawer .arco-icon-close {
            color: #64748b;
        }
        .sentiment-detail-drawer .arco-icon-close:hover {
            color: #0f172a;
        }
      `}</style>
    </Drawer>
  );
}

