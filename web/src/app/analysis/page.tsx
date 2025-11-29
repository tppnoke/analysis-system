"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Progress,
  Radio,
  Space,
  Table,
  Tag,
  Statistic,
  Grid,
  Tabs,
} from "@arco-design/web-react";
import {
  IconFire,
  IconThumbUp,
  IconMinus,
  IconThumbDown,
  IconEye,
} from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table/interface";
import { db } from "@/lib/db";
import type { SentimentData, WebMediaData, WeiboData } from "@/types/data";
import SentimentDistribution from "@/components/charts/SentimentDistribution";
import SentimentTrendChart from "@/components/charts/SentimentTrendChart";
import SentimentDetailDrawer from "@/components/SentimentDetailDrawer";
import KeywordsWordCloud from "@/components/charts/KeywordsWordCloud";
import TopicDistribution from "@/components/charts/TopicDistribution";

const { Row, Col } = Grid;
const TabPane = Tabs.TabPane;

type DataSourceType = "webmedia" | "weibo";

const isWebMedia = (data: SentimentData): data is WebMediaData =>
  (data as WebMediaData).source !== '微博';

const isWeibo = (data: SentimentData): data is WeiboData =>
  (data as WeiboData).source === '微博';

type SentimentFilter = "all" | "positive" | "neutral" | "negative" | "unlabeled";

export default function AnalysisPage() {
  const [source, setSource] = useState<DataSourceType>("webmedia");
  const [sentimentFilter, setSentimentFilter] = useState<SentimentFilter>("all");
  const [data, setData] = useState<SentimentData[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState(0);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<SentimentData | null>(null);
  
  // 新功能状态
  const [extractingKeywords, setExtractingKeywords] = useState(false);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [classifyingTopic, setClassifyingTopic] = useState(false);
  const [summaryLength, setSummaryLength] = useState<50 | 100 | 200>(100);

  // 读取当前数据源的数据
  const loadData = async (src: DataSourceType) => {
    setLoading(true);
    try {
      if (src === "webmedia") {
        const rows = await db.webMedia.toArray();
        setData(rows);
      } else {
        const rows = await db.weibo.toArray();
        setData(rows);
      }
    } finally {
      setLoading(false);
      setSelectedRowKeys([]);
    }
  };

  useEffect(() => {
    void loadData(source);
  }, [source]);

  // 情感过滤后的数据
  const filteredData = useMemo(() => {
    if (sentimentFilter === "all") return data;
    if (sentimentFilter === "unlabeled") {
      return data.filter((item) => !item.sentiment);
    }
    return data.filter((item) => item.sentiment === sentimentFilter);
  }, [data, sentimentFilter]);

  // 情感分布统计
  const sentimentStats = useMemo(() => {
    const total = data.length;
    const positive = data.filter((d) => d.sentiment === "positive").length;
    const neutral = data.filter((d) => d.sentiment === "neutral").length;
    const negative = data.filter((d) => d.sentiment === "negative").length;
    const unlabeled = total - positive - neutral - negative;
    const analyzed = total - unlabeled;
    const avgScore =
      analyzed > 0
        ? Math.round(
            data
              .filter((d) => d.sentimentScore != null)
              .reduce((sum, d) => sum + (d.sentimentScore || 0), 0) / analyzed
          )
        : 0;
    return { total, positive, neutral, negative, unlabeled, analyzed, avgScore };
  }, [data]);

  // 情感趋势数据（按日期分组）
  const trendData = useMemo(() => {
    const dateMap = new Map<
      string,
      { positive: number; neutral: number; negative: number }
    >();

    data
      .filter((d) => d.sentiment)
      .forEach((d) => {
        const date = d.publishTime.split(" ")[0]; // 提取日期部分
        if (!dateMap.has(date)) {
          dateMap.set(date, { positive: 0, neutral: 0, negative: 0 });
        }
        const stats = dateMap.get(date)!;
        if (d.sentiment === "positive") stats.positive++;
        else if (d.sentiment === "neutral") stats.neutral++;
        else if (d.sentiment === "negative") stats.negative++;
      });

    // 转换为数组并排序
    return Array.from(dateMap.entries())
      .map(([date, stats]) => ({ date, ...stats }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14); // 最近14天
  }, [data]);

  // 关键词统计
  const keywordsData = useMemo(() => {
    const wordMap = new Map<string, { count: number; totalWeight: number }>();
    
    data
      .filter((d) => d.keywordsWithWeight && d.keywordsWithWeight.length > 0)
      .forEach((d) => {
        d.keywordsWithWeight!.forEach((kw) => {
          if (!wordMap.has(kw.word)) {
            wordMap.set(kw.word, { count: 0, totalWeight: 0 });
          }
          const stat = wordMap.get(kw.word)!;
          stat.count++;
          stat.totalWeight += kw.weight;
        });
      });

    return Array.from(wordMap.entries())
      .map(([word, stat]) => ({
        word,
        weight: Math.round(stat.totalWeight / stat.count), // 平均权重
        count: stat.count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 50); // 前50个热词
  }, [data]);

  // 话题分类统计
  const topicStats = useMemo(() => {
    const stats = {
      complaint: 0,
      suggestion: 0,
      inquiry: 0,
      praise: 0,
      neutral: 0,
    };

    data
      .filter((d) => d.aiCategory)
      .forEach((d) => {
        const category = d.aiCategory!;
        if (category === "投诉") stats.complaint++;
        else if (category === "建议") stats.suggestion++;
        else if (category === "咨询") stats.inquiry++;
        else if (category === "表扬") stats.praise++;
        else stats.neutral++;
      });

    return stats;
  }, [data]);

  // AI 批量分析
  const handleBatchAnalyze = async () => {
    const targets =
      selectedRowKeys.length > 0
        ? filteredData.filter((item) => selectedRowKeys.includes(item.id))
        : filteredData.filter((item) => !item.sentiment); // 只分析未分析的

    if (targets.length === 0) {
      setStatus("error");
      setStatusMessage("当前没有可分析的数据，请先导入数据或选择未分析的记录。");
      return;
    }

    const maxCount = 50; // 避免一次分析太多
    const slice = targets.slice(0, maxCount);

    setAnalyzing(true);
    setAnalyzeProgress(0);
    setStatus("idle");

    try {
      // 准备请求数据
      const items = slice.map((item) => ({
        id: item.id,
        content: item.content || item.title,
        sourceType: (isWebMedia(item) ? "webmedia" : "weibo") as
          | "webmedia"
          | "weibo",
      }));

      // 调用 AI API
      const response = await fetch("/api/ai/sentiment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ items }),
      });

      if (!response.ok) {
        throw new Error("AI 分析接口调用失败");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "分析失败");
      }

      // 更新数据库
      const updatedMap = new Map<string, Partial<SentimentData>>();

      for (let i = 0; i < result.results.length; i++) {
        const aiResult = result.results[i];
        const item = slice[i];
        if (!item) continue;

        const update = {
          sentiment: aiResult.sentiment,
          sentimentScore: aiResult.score,
          aiKeywords: aiResult.keywords,
          aiSummary: aiResult.reason,
        };

        updatedMap.set(item.id, update);

        // 写回 DB
        if (source === "webmedia") {
          await db.webMedia.update(item.id, update);
        } else {
          await db.weibo.update(item.id, update);
        }

        // 更新进度
        setAnalyzeProgress(
          Math.round(((i + 1) / result.results.length) * 100)
        );
      }

      // 更新内存中的 data
      setData((prev) =>
        prev.map((item) => {
          const patch = updatedMap.get(item.id);
          return patch ? { ...item, ...patch } : item;
        })
      );

      setStatus("success");
      setStatusMessage(
        `✅ 已完成 ${slice.length} 条数据的 AI 情感分析（通义千问）`
      );
    } catch (error) {
      console.error(error);
      setStatus("error");
      setStatusMessage(
        error instanceof Error ? error.message : "批量分析过程中出错，请稍后重试。"
      );
    } finally {
      setAnalyzing(false);
    }
  };

  // 批量提取关键词
  const handleExtractKeywords = async () => {
    const targets =
      selectedRowKeys.length > 0
        ? filteredData.filter((item) => selectedRowKeys.includes(item.id))
        : filteredData.filter((item) => !item.keywordsWithWeight);

    if (targets.length === 0) {
      setStatus("error");
      setStatusMessage("当前没有可提取的数据");
      return;
    }

    const maxCount = 30;
    const slice = targets.slice(0, maxCount);

    setExtractingKeywords(true);
    setAnalyzeProgress(0);
    setStatus("idle");

    try {
      const items = slice.map((item) => ({
        id: item.id,
        content: item.content || item.title,
        sourceType: (source) as "webmedia" | "weibo",
      }));

      const response = await fetch("/api/ai/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });

      if (!response.ok) throw new Error("关键词提取失败");

      const result = await response.json();

      if (!result.success) throw new Error(result.error || "提取失败");

      const updatedMap = new Map<string, Partial<SentimentData>>();

      for (let i = 0; i < result.results.length; i++) {
        const kwResult = result.results[i];
        const item = slice[i];
        if (!item) continue;

        const update = {
          keywordsWithWeight: kwResult.keywords,
          aiKeywords: kwResult.keywords.map((k: any) => k.word),
        };

        updatedMap.set(item.id, update);

        if (source === "webmedia") {
          await db.webMedia.update(item.id, update);
        } else {
          await db.weibo.update(item.id, update);
        }

        setAnalyzeProgress(Math.round(((i + 1) / result.results.length) * 100));
      }

      setData((prev) =>
        prev.map((item) => {
          const patch = updatedMap.get(item.id);
          return patch ? { ...item, ...patch } : item;
        })
      );

      setStatus("success");
      setStatusMessage(`✅ 已完成 ${slice.length} 条数据的关键词提取`);
    } catch (error) {
      console.error(error);
      setStatus("error");
      setStatusMessage(
        error instanceof Error ? error.message : "关键词提取失败"
      );
    } finally {
      setExtractingKeywords(false);
    }
  };

  // 批量生成摘要
  const handleGenerateSummary = async (merge = false) => {
    const targets =
      selectedRowKeys.length > 0
        ? filteredData.filter((item) => selectedRowKeys.includes(item.id))
        : filteredData.filter((item) => !item.aiSummary);

    if (targets.length === 0) {
      setStatus("error");
      setStatusMessage("当前没有可生成摘要的数据");
      return;
    }

    const maxCount = 20;
    const slice = targets.slice(0, maxCount);

    setGeneratingSummary(true);
    setAnalyzeProgress(0);
    setStatus("idle");

    try {
      const items = slice.map((item) => ({
        id: item.id,
        content: item.content || item.title,
        sourceType: source as "webmedia" | "weibo",
      }));

      const response = await fetch("/api/ai/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, maxLength: summaryLength, merge }),
      });

      if (!response.ok) throw new Error("摘要生成失败");

      const result = await response.json();

      if (!result.success) throw new Error(result.error || "生成失败");

      const updatedMap = new Map<string, Partial<SentimentData>>();

      for (let i = 0; i < result.results.length; i++) {
        const sumResult = result.results[i];
        const item = slice[i];
        if (!item) continue;

        const update = {
          aiSummary: sumResult.summary,
          summaryKeyPoints: sumResult.keyPoints,
        };

        updatedMap.set(item.id, update);

        if (source === "webmedia") {
          await db.webMedia.update(item.id, update);
        } else {
          await db.weibo.update(item.id, update);
        }

        setAnalyzeProgress(Math.round(((i + 1) / result.results.length) * 100));
      }

      setData((prev) =>
        prev.map((item) => {
          const patch = updatedMap.get(item.id);
          return patch ? { ...item, ...patch } : item;
        })
      );

      let message = `✅ 已完成 ${slice.length} 条数据的摘要生成`;
      if (merge && result.mergedSummary) {
        message += `\n\n📝 合并摘要：\n${result.mergedSummary}`;
      }

      setStatus("success");
      setStatusMessage(message);
    } catch (error) {
      console.error(error);
      setStatus("error");
      setStatusMessage(
        error instanceof Error ? error.message : "摘要生成失败"
      );
    } finally {
      setGeneratingSummary(false);
    }
  };

  // 批量话题识别
  const handleClassifyTopic = async () => {
    const targets =
      selectedRowKeys.length > 0
        ? filteredData.filter((item) => selectedRowKeys.includes(item.id))
        : filteredData.filter((item) => !item.aiCategory);

    if (targets.length === 0) {
      setStatus("error");
      setStatusMessage("当前没有可识别的数据");
      return;
    }

    const maxCount = 30;
    const slice = targets.slice(0, maxCount);

    setClassifyingTopic(true);
    setAnalyzeProgress(0);
    setStatus("idle");

    try {
      const items = slice.map((item) => ({
        id: item.id,
        content: item.content || item.title,
        sourceType: source as "webmedia" | "weibo",
      }));

      const response = await fetch("/api/ai/topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });

      if (!response.ok) throw new Error("话题识别失败");

      const result = await response.json();

      if (!result.success) throw new Error(result.error || "识别失败");

      const updatedMap = new Map<string, Partial<SentimentData>>();

      for (let i = 0; i < result.results.length; i++) {
        const topicResult = result.results[i];
        const item = slice[i];
        if (!item) continue;

        const update = {
          aiCategory: topicResult.category,
          aiTopic: topicResult.topic,
          aiTags: topicResult.tags,
          topicConfidence: topicResult.confidence,
        };

        updatedMap.set(item.id, update);

        if (source === "webmedia") {
          await db.webMedia.update(item.id, update);
        } else {
          await db.weibo.update(item.id, update);
        }

        setAnalyzeProgress(Math.round(((i + 1) / result.results.length) * 100));
      }

      setData((prev) =>
        prev.map((item) => {
          const patch = updatedMap.get(item.id);
          return patch ? { ...item, ...patch } : item;
        })
      );

      setStatus("success");
      setStatusMessage(`✅ 已完成 ${slice.length} 条数据的话题识别`);
    } catch (error) {
      console.error(error);
      setStatus("error");
      setStatusMessage(
        error instanceof Error ? error.message : "话题识别失败"
      );
    } finally {
      setClassifyingTopic(false);
    }
  };

  // 表格列
  const getSentimentTag = (sentiment?: string, score?: number) => {
    if (!sentiment) return <Tag color="gray">未分析</Tag>;
    const configs = {
      positive: { color: "green", text: "正面", emoji: "😊" },
      neutral: { color: "arcoblue", text: "中性", emoji: "😐" },
      negative: { color: "red", text: "负面", emoji: "😟" },
    };
    const config = configs[sentiment as keyof typeof configs];
    return (
      <Space>
        <Tag color={config.color}>
          <span className="mr-1">{config.emoji}</span>
          {config.text}
        </Tag>
        {score != null && (
          <span className="text-xs font-mono font-bold">{score}</span>
        )}
      </Space>
    );
  };

  const columns: ColumnProps<SentimentData>[] =
    source === "webmedia"
      ? [
          { title: "标题", dataIndex: "title", ellipsis: true, width: 260 },
          { title: "来源", dataIndex: "source", width: 120 },
          { title: "时间", dataIndex: "publishTime", width: 160 },
          {
            title: "情感",
            dataIndex: "sentiment",
            width: 140,
            render: (_, record) =>
              getSentimentTag(record.sentiment, record.sentimentScore),
          },
          {
            title: "关键词",
            dataIndex: "aiKeywords",
            ellipsis: true,
            width: 200,
            render: (v?: string[]) =>
              v && v.length > 0 ? (
                <Space wrap size="mini">
                  {v.slice(0, 3).map((k, i) => (
                    <Tag key={i} size="small" color="arcoblue">
                      #{k}
                    </Tag>
                  ))}
                </Space>
              ) : (
                <span className="text-gray-500">-</span>
              ),
          },
          {
            title: "操作",
            width: 100,
            render: (_, record) => (
              <Button
                type="text"
                size="small"
                onClick={() => {
                  setSelectedDetail(record);
                  setDetailVisible(true);
                }}
              >
                查看详情
              </Button>
            ),
          },
        ]
      : [
          { title: "用户", dataIndex: "userName", width: 140 },
          { title: "内容", dataIndex: "content", ellipsis: true, width: 280 },
          { title: "时间", dataIndex: "publishTime", width: 160 },
          {
            title: "情感",
            dataIndex: "sentiment",
            width: 140,
            render: (_, record) =>
              getSentimentTag(record.sentiment, record.sentimentScore),
          },
          {
            title: "关键词",
            dataIndex: "aiKeywords",
            ellipsis: true,
            width: 180,
            render: (v?: string[]) =>
              v && v.length > 0 ? (
                <Space wrap size="mini">
                  {v.slice(0, 3).map((k, i) => (
                    <Tag key={i} size="small" color="arcoblue">
                      #{k}
                    </Tag>
                  ))}
                </Space>
              ) : (
                <span className="text-gray-500">-</span>
              ),
          },
          {
            title: "操作",
            width: 100,
            render: (_, record) => (
              <Button
                type="text"
                size="small"
                onClick={() => {
                  setSelectedDetail(record);
                  setDetailVisible(true);
                }}
              >
                查看详情
              </Button>
            ),
          },
        ];

  return (
    <div className="space-y-4 pb-8">
      {/* 页面标题 */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-3xl font-bold bg-linear-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            🤖 AI 智能分析
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            基于通义千问的情感分析与关键词提取
          </p>
        </div>
      </div>

      {/* 状态提示 */}
      {status !== "idle" && (
        <Alert
          type={status === "success" ? "success" : "error"}
          content={statusMessage}
          closable
          onClose={() => setStatus("idle")}
        />
      )}

      {/* 数据源与过滤器 */}
      <Card className="glass-card">
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          <Space size={24} wrap>
            <span className="text-sm text-slate-600 font-semibold">数据源：</span>
            <Radio.Group
              type="button"
              value={source}
              onChange={(val) => setSource(val as DataSourceType)}
              className="border-0"
            >
              <Radio value="webmedia" className="text-slate-600 hover:text-blue-600 hover:bg-slate-50">📰 网媒数据</Radio>
              <Radio value="weibo" className="text-slate-600 hover:text-blue-600 hover:bg-slate-50">🐦 微博数据</Radio>
            </Radio.Group>

            <span className="text-sm text-slate-600 font-semibold ml-4">
              情感过滤：
            </span>
            <Radio.Group
              type="button"
              value={sentimentFilter}
              onChange={(val) => setSentimentFilter(val as SentimentFilter)}
            >
              <Radio value="all" className="text-slate-600 hover:text-blue-600 hover:bg-slate-50">全部</Radio>
              <Radio value="unlabeled" className="text-slate-600 hover:text-blue-600 hover:bg-slate-50">未分析</Radio>
              <Radio value="positive" className="text-slate-600 hover:text-blue-600 hover:bg-slate-50">😊 正面</Radio>
              <Radio value="neutral" className="text-slate-600 hover:text-blue-600 hover:bg-slate-50">😐 中性</Radio>
              <Radio value="negative" className="text-slate-600 hover:text-blue-600 hover:bg-slate-50">😟 负面</Radio>
            </Radio.Group>
          </Space>

          <Space size={16} wrap>
            <Button
              type="primary"
              size="large"
              disabled={loading || analyzing || filteredData.length === 0}
              onClick={handleBatchAnalyze}
              icon={<IconFire />}
            >
              AI 批量分析
              {selectedRowKeys.length > 0
                ? ` (已选 ${selectedRowKeys.length} 条)`
                : " (未分析的数据)"}
            </Button>
            {analyzing && (
              <div className="flex-1 min-w-[300px]">
                <Progress
                  percent={analyzeProgress}
                  status={analyzeProgress === 100 ? "success" : "normal"}
                  formatText={(percent) => `分析中 ${percent}%`}
                />
              </div>
            )}
          </Space>
        </Space>
      </Card>

      {/* 统计卡片 */}
      <Row gutter={16}>
        <Col span={6}>
          <Card className="glass-card">
            <Statistic
              title="总数据量"
              value={sentimentStats.total}
              prefix={<IconEye className="text-blue-600" />}
              style={{ color: "#2563eb" }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="glass-card border-l-4 border-l-green-500">
            <Statistic
              title="正面情感"
              value={sentimentStats.positive}
              prefix={<IconThumbUp className="text-green-600" />}
              suffix={
                sentimentStats.analyzed > 0
                  ? `/ ${Math.round(
                      (sentimentStats.positive / sentimentStats.analyzed) * 100
                    )}%`
                  : ""
              }
              style={{ color: "#16a34a" }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="glass-card border-l-4 border-l-blue-500">
            <Statistic
              title="中性情感"
              value={sentimentStats.neutral}
              prefix={<IconMinus className="text-blue-600" />}
              suffix={
                sentimentStats.analyzed > 0
                  ? `/ ${Math.round(
                      (sentimentStats.neutral / sentimentStats.analyzed) * 100
                    )}%`
                  : ""
              }
              style={{ color: "#2563eb" }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="glass-card border-l-4 border-l-red-500">
            <Statistic
              title="负面情感"
              value={sentimentStats.negative}
              prefix={<IconThumbDown className="text-red-600" />}
              suffix={
                sentimentStats.analyzed > 0
                  ? `/ ${Math.round(
                      (sentimentStats.negative / sentimentStats.analyzed) * 100
                    )}%`
                  : ""
              }
              style={{ color: "#dc2626" }}
            />
          </Card>
        </Col>
      </Row>

      {/* Tabs：可视化分析 */}
      <Card className="glass-card">
        <Tabs defaultActiveTab="distribution">
          <TabPane key="distribution" title="📊 情感分布">
            <Row gutter={16}>
              <Col span={12}>
                <SentimentDistribution
                  data={{
                    positive: sentimentStats.positive,
                    neutral: sentimentStats.neutral,
                    negative: sentimentStats.negative,
                    unlabeled: sentimentStats.unlabeled,
                  }}
                  title={`${source === "webmedia" ? "网媒" : "微博"}情感分布`}
                  height={350}
                />
              </Col>
              <Col span={12}>
                <div className="h-[350px] flex flex-col justify-center items-center bg-slate-50 border border-slate-200 rounded-lg p-6">
                  <div className="text-center space-y-4">
                    <div className="text-6xl font-bold text-blue-600">
                      {sentimentStats.avgScore || 0}
                    </div>
                    <div className="text-sm text-slate-500">平均情感分数</div>
                    <div className="flex items-center justify-center gap-4 mt-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-green-600">
                          {sentimentStats.analyzed}
                        </div>
                        <div className="text-xs text-slate-500">已分析</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-slate-500">
                          {sentimentStats.unlabeled}
                        </div>
                        <div className="text-xs text-slate-400">未分析</div>
                      </div>
                    </div>
                  </div>
                </div>
              </Col>
            </Row>
          </TabPane>
          <TabPane key="trend" title="📈 情感趋势">
            {trendData.length > 0 ? (
              <SentimentTrendChart
                data={trendData}
                title={`${
                  source === "webmedia" ? "网媒" : "微博"
                }情感趋势（最近14天）`}
                height={400}
              />
            ) : (
              <div className="h-[400px] flex items-center justify-center text-gray-500">
                暂无趋势数据，请先进行情感分析
              </div>
            )}
          </TabPane>
          <TabPane key="keywords" title="🔤 关键词提取">
            <Space direction="vertical" size={16} style={{ width: "100%" }}>
              <Space size={16} wrap>
                <Button
                  type="primary"
                  size="large"
                  disabled={loading || extractingKeywords || filteredData.length === 0}
                  onClick={handleExtractKeywords}
                >
                  提取关键词
                  {selectedRowKeys.length > 0
                    ? ` (已选 ${selectedRowKeys.length} 条)`
                    : " (未提取的数据)"}
                </Button>
                {extractingKeywords && (
                  <div className="flex-1 min-w-[300px]">
                    <Progress
                      percent={analyzeProgress}
                      status={analyzeProgress === 100 ? "success" : "normal"}
                      formatText={(percent) => `提取中 ${percent}%`}
                    />
                  </div>
                )}
              </Space>

              {keywordsData.length > 0 ? (
                <Row gutter={16}>
                  <Col span={16}>
                    <KeywordsWordCloud
                      data={keywordsData}
                      title={`${source === "webmedia" ? "网媒" : "微博"}热词词云`}
                      height={400}
                    />
                  </Col>
                  <Col span={8}>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 h-[400px] overflow-y-auto">
                      <h3 className="text-sm font-semibold text-slate-600 mb-3">
                        热词Top10
                      </h3>
                      <Space direction="vertical" size={8} style={{ width: "100%" }}>
                        {keywordsData.slice(0, 10).map((kw, index) => (
                          <div
                            key={kw.word}
                            className="flex items-center justify-between p-2 bg-white border border-slate-100 rounded"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-blue-600 font-bold w-6">
                                #{index + 1}
                              </span>
                              <span className="text-slate-700">{kw.word}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Tag color="arcoblue" size="small">
                                {kw.count}次
                              </Tag>
                              <Tag color="green" size="small">
                                权重{kw.weight}
                              </Tag>
                            </div>
                          </div>
                        ))}
                      </Space>
                    </div>
                  </Col>
                </Row>
              ) : (
                <div className="h-[400px] flex items-center justify-center text-gray-500">
                  暂无关键词数据，请先提取关键词
                </div>
              )}
            </Space>
          </TabPane>
          <TabPane key="summary" title="📝 内容摘要">
            <Space direction="vertical" size={16} style={{ width: "100%" }}>
              <Space size={16} wrap>
                <span className="text-sm text-slate-600">摘要长度：</span>
                <Radio.Group
                  type="button"
                  value={summaryLength}
                  onChange={(val) => setSummaryLength(val as 50 | 100 | 200)}
                >
                  <Radio value={50}>短(50字)</Radio>
                  <Radio value={100}>中(100字)</Radio>
                  <Radio value={200}>长(200字)</Radio>
                </Radio.Group>
                <Button
                  type="primary"
                  size="large"
                  disabled={loading || generatingSummary || filteredData.length === 0}
                  onClick={() => handleGenerateSummary(false)}
                >
                  生成摘要
                  {selectedRowKeys.length > 0
                    ? ` (已选 ${selectedRowKeys.length} 条)`
                    : " (未生成的数据)"}
                </Button>
                <Button
                  type="outline"
                  size="large"
                  disabled={loading || generatingSummary || selectedRowKeys.length < 2}
                  onClick={() => handleGenerateSummary(true)}
                >
                  智能合并摘要
                  {selectedRowKeys.length > 0 && ` (${selectedRowKeys.length}条)`}
                </Button>
                {generatingSummary && (
                  <div className="flex-1 min-w-[300px]">
                    <Progress
                      percent={analyzeProgress}
                      status={analyzeProgress === 100 ? "success" : "normal"}
                      formatText={(percent) => `生成中 ${percent}%`}
                    />
                  </div>
                )}
              </Space>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 max-h-[500px] overflow-y-auto">
                <h3 className="text-sm font-semibold text-slate-600 mb-3">
                  摘要列表（共 {filteredData.filter((d) => d.aiSummary).length} 条）
                </h3>
                <Space direction="vertical" size={12} style={{ width: "100%" }}>
                  {filteredData
                    .filter((d) => d.aiSummary)
                    .slice(0, 10)
                    .map((item) => (
                      <Card
                        key={item.id}
                        size="small"
                        className="bg-white border-slate-200 shadow-sm"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">
                              {item.title || item.content.slice(0, 30)}
                            </span>
                            <Tag color="arcoblue" size="small">
                              {item.publishTime.split(" ")[0]}
                            </Tag>
                          </div>
                          <div className="text-sm text-slate-800">
                            {item.aiSummary}
                          </div>
                          {item.summaryKeyPoints && item.summaryKeyPoints.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {item.summaryKeyPoints.map((point, idx) => (
                                <Tag key={idx} size="small" color="green">
                                  {point}
                                </Tag>
                              ))}
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                </Space>
              </div>
            </Space>
          </TabPane>
          <TabPane key="topic" title="🏷️ 话题识别">
            <Space direction="vertical" size={16} style={{ width: "100%" }}>
              <Space size={16} wrap>
                <Button
                  type="primary"
                  size="large"
                  disabled={loading || classifyingTopic || filteredData.length === 0}
                  onClick={handleClassifyTopic}
                >
                  识别话题
                  {selectedRowKeys.length > 0
                    ? ` (已选 ${selectedRowKeys.length} 条)`
                    : " (未识别的数据)"}
                </Button>
                {classifyingTopic && (
                  <div className="flex-1 min-w-[300px]">
                    <Progress
                      percent={analyzeProgress}
                      status={analyzeProgress === 100 ? "success" : "normal"}
                      formatText={(percent) => `识别中 ${percent}%`}
                    />
                  </div>
                )}
              </Space>

              <Row gutter={16}>
                <Col span={12}>
                  <TopicDistribution
                    data={topicStats}
                    title={`${source === "webmedia" ? "网媒" : "微博"}话题分类`}
                    height={350}
                  />
                </Col>
                <Col span={12}>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 h-[350px] overflow-y-auto">
                    <h3 className="text-sm font-semibold text-slate-600 mb-3">
                      话题列表
                    </h3>
                    <Space direction="vertical" size={8} style={{ width: "100%" }}>
                      {filteredData
                        .filter((d) => d.aiCategory)
                        .slice(0, 10)
                        .map((item) => (
                          <div
                            key={item.id}
                            className="p-3 bg-white border border-slate-100 rounded"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <Tag
                                color={
                                  item.aiCategory === "投诉"
                                    ? "red"
                                    : item.aiCategory === "表扬"
                                    ? "green"
                                    : item.aiCategory === "建议"
                                    ? "blue"
                                    : item.aiCategory === "咨询"
                                    ? "purple"
                                    : "gray"
                                }
                              >
                                {item.aiCategory}
                              </Tag>
                              <span className="text-xs text-slate-500">
                                置信度: {Math.round((item.topicConfidence || 0) * 100)}%
                              </span>
                            </div>
                            <div className="text-sm text-slate-800 mb-2">
                              {item.aiTopic || "未识别"}
                            </div>
                            {item.aiTags && item.aiTags.length > 0 && (
                              <Space wrap size="mini">
                                {item.aiTags.map((tag, idx) => (
                                  <Tag key={idx} size="small" color="arcoblue">
                                    #{tag}
                                  </Tag>
                                ))}
                              </Space>
                            )}
                          </div>
                        ))}
                    </Space>
                  </div>
                </Col>
              </Row>
            </Space>
          </TabPane>
        </Tabs>
      </Card>

      {/* 数据列表 */}
      <Card
        title={
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">
              📋 数据列表（共 {filteredData.length} 条 · {source === "webmedia" ? "网媒" : "微博"}）
            </span>
            {selectedRowKeys.length > 0 && (
              <Tag color="blue">已选择 {selectedRowKeys.length} 条</Tag>
            )}
          </div>
        }
        className="glass-card"
      >
        <Table
          loading={loading}
          data={filteredData}
          rowKey="id"
          columns={columns}
          pagination={{ pageSize: 10, showTotal: true }}
          rowSelection={{
            type: "checkbox",
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys as string[]),
          }}
          stripe
        />
      </Card>

      {/* 详情抽屉 */}
      <SentimentDetailDrawer
        visible={detailVisible}
        data={selectedDetail}
        onClose={() => {
          setDetailVisible(false);
          setSelectedDetail(null);
        }}
      />
    </div>
  );
}