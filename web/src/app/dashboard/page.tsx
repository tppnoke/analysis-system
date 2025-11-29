"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { Card, Radio, Statistic, Badge, Grid } from "@arco-design/web-react";
import { IconArrowUp } from "@arco-design/web-react/icon";
import { db } from "@/lib/db";
import type { WebMediaData, WeiboData } from "@/types/data";
import SingleSourceTrendChart from "@/components/dashboard/SingleSourceTrendChart";
import SentimentCompare from "@/components/dashboard/SentimentCompare";
import DataSourceRatio from "@/components/dashboard/DataSourceRatio";
import HotRankingList from "@/components/dashboard/HotRankingList";
import RealtimeWordCloud from "@/components/dashboard/RealtimeWordCloud";
import MediaActivityChart from "@/components/dashboard/MediaActivityChart";
import RecentActivityFeed from "@/components/dashboard/RecentActivityFeed";

const { Row, Col } = Grid;

type TimeRange = "hour" | "day" | "week";

export default function DashboardPage() {
  const [timeRange, setTimeRange] = useState<TimeRange>("day");
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [newDataCount, setNewDataCount] = useState(0);

  // 数据状态
  const [webmediaData, setWebmediaData] = useState<WebMediaData[]>([]);
  const [weiboData, setWeiboData] = useState<WeiboData[]>([]);

  // 最新动态列表（最多保留 20 条）
  const [recentActivities, setRecentActivities] = useState<
    Array<{
      id: string;
      title: string;
      source: string;
      type: "webmedia" | "weibo";
      time: string;
      hotScore: number;
      timestamp: number;
    }>
  >([]);

  // 加载初始数据
  const loadData = useCallback(async () => {
    const webmedia = await db.webMedia.toArray();
    const weibo = await db.weibo.toArray();
    setWebmediaData(webmedia);
    setWeiboData(weibo);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // WebSocket 实时推送
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: NodeJS.Timeout | null = null;
    let isActive = true;

    const connect = () => {
      if (!isActive) return;

      try {
        // 连接 WebSocket 服务器
        ws = new WebSocket("ws://localhost:3001");

        ws.onopen = () => {
          console.log("✅ WebSocket 已连接");
          setIsConnected(true);
        };

        ws.onmessage = async (event) => {
          try {
            const message = JSON.parse(event.data);

            if (message.type === "connected") {
              console.log("🔗 WebSocket 连接确认, 客户端ID:", message.clientId);
            } else if (message.type === "new_data") {
              const { dataSource, data } = message;
              const isWebMedia = dataSource === "webmedia";

              const displayTitle = isWebMedia
                ? (data.title || "").slice(0, 30)
                : (data.content || "").slice(0, 30);
              console.log("📡 收到新数据:", data.id, displayTitle);

              // 存入 IndexedDB
              if (isWebMedia) {
                await db.webMedia.add(data as WebMediaData);
              } else {
                await db.weibo.add(data as WeiboData);
              }

              // 计算热度分数
              const hotScore = isWebMedia
                ? (data.viewCount || 0) +
                  (data.likeCount || 0) * 2 +
                  (data.commentCount || 0) * 3
                : (data.likeCount || 0) * 2 +
                  (data.commentCount || 0) * 3 +
                  (data.repostCount || 0) * 5;

              const now = new Date();

              // 添加到最新动态列表
              setRecentActivities((prev) => {
                const newActivity = {
                  id: data.id,
                  title: displayTitle,
                  source: isWebMedia ? data.source : data.userName,
                  type: isWebMedia ? ("webmedia" as const) : ("weibo" as const),
                  time: now.toLocaleTimeString("zh-CN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  }),
                  hotScore,
                  timestamp: now.getTime(),
                };
                return [newActivity, ...prev].slice(0, 20);
              });

              // 更新状态
              setLastUpdate(now);
              setNewDataCount((prev) => prev + 1);

              // 刷新数据（避免内存泄露：不在回调中访问大数组）
              const webmedia = await db.webMedia.toArray();
              const weibo = await db.weibo.toArray();
              setWebmediaData(webmedia);
              setWeiboData(weibo);
            } else if (message.type === "heartbeat") {
              // 心跳消息，保持连接
            }
          } catch (error) {
            console.error("❌ 处理 WebSocket 消息时出错:", error);
          }
        };

        ws.onerror = (error) => {
          console.error("❌ WebSocket 错误:", error);
        };

        ws.onclose = () => {
          console.log("🔌 WebSocket 已断开");
          setIsConnected(false);

          // 5秒后自动重连（避免内存泄露：检查 isActive）
          if (isActive) {
            console.log("⏱️  5秒后自动重连...");
            reconnectTimer = setTimeout(connect, 5000);
          }
        };
      } catch (error) {
        console.error("❌ WebSocket 连接失败:", error);
        setIsConnected(false);

        // 5秒后重试
        if (isActive) {
          reconnectTimer = setTimeout(connect, 5000);
        }
      }
    };

    // 开始连接
    connect();

    // 清理函数（避免内存泄露）
    return () => {
      isActive = false;

      if (ws) {
        ws.close();
        ws = null;
      }

      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      console.log("⏹️  WebSocket 已清理");
    };
  }, []); // 空依赖，只在挂载时执行一次

  // 统计数据
  const stats = useMemo(() => {
    const totalCount = webmediaData.length + weiboData.length;
    const webmediaCount = webmediaData.length;
    const weiboCount = weiboData.length;

    const allSentiment = [
      ...webmediaData.filter((d) => d.sentiment),
      ...weiboData.filter((d) => d.sentiment),
    ];

    const positiveCount = allSentiment.filter(
      (d) => d.sentiment === "positive"
    ).length;
    const negativeCount = allSentiment.filter(
      (d) => d.sentiment === "negative"
    ).length;

    const positivePercent =
      allSentiment.length > 0
        ? ((positiveCount / allSentiment.length) * 100).toFixed(1)
        : "0";
    const negativePercent =
      allSentiment.length > 0
        ? ((negativeCount / allSentiment.length) * 100).toFixed(1)
        : "0";

    return {
      totalCount,
      webmediaCount,
      weiboCount,
      positiveCount,
      negativeCount,
      positivePercent,
      negativePercent,
    };
  }, [webmediaData, weiboData]);

  // 根据时间范围确定分组方式
  const getTimeKey = useCallback(
    (dateStr: string) => {
      const date = new Date(dateStr);
      if (timeRange === "hour") {
        return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:00`;
      } else if (timeRange === "day") {
        return `${date.getMonth() + 1}/${date.getDate()}`;
      } else {
        const weekNum = Math.ceil(date.getDate() / 7);
        return `第${weekNum}周`;
      }
    },
    [timeRange]
  );

  // 网媒单独趋势数据
  const webmediaTrendData = useMemo(() => {
    const dateMap = new Map<string, number>();

    webmediaData.forEach((d) => {
      const key = getTimeKey(d.publishTime);
      dateMap.set(key, (dateMap.get(key) || 0) + 1);
    });

    return Array.from(dateMap.entries())
      .map(([time, count]) => ({ time, count }))
      .sort((a, b) => a.time.localeCompare(b.time))
      .slice(-20);
  }, [webmediaData, getTimeKey]);

  // 微博单独趋势数据
  const weiboTrendData = useMemo(() => {
    const dateMap = new Map<string, number>();

    weiboData.forEach((d) => {
      const key = getTimeKey(d.publishTime);
      dateMap.set(key, (dateMap.get(key) || 0) + 1);
    });

    return Array.from(dateMap.entries())
      .map(([time, count]) => ({ time, count }))
      .sort((a, b) => a.time.localeCompare(b.time))
      .slice(-20);
  }, [weiboData, getTimeKey]);

  // 情感统计
  const sentimentStats = useMemo(() => {
    const webmediaSentiment = {
      positive: webmediaData.filter((d) => d.sentiment === "positive").length,
      neutral: webmediaData.filter((d) => d.sentiment === "neutral").length,
      negative: webmediaData.filter((d) => d.sentiment === "negative").length,
    };

    const weiboSentiment = {
      positive: weiboData.filter((d) => d.sentiment === "positive").length,
      neutral: weiboData.filter((d) => d.sentiment === "neutral").length,
      negative: weiboData.filter((d) => d.sentiment === "negative").length,
    };

    return { webmedia: webmediaSentiment, weibo: weiboSentiment };
  }, [webmediaData, weiboData]);

  // 热度排行
  const hotRanking = useMemo(() => {
    const webmediaRanking = webmediaData
      .map((d) => ({
        id: d.id,
        title: d.title,
        source: d.source,
        hotScore: d.viewCount + d.likeCount * 2 + d.commentCount * 3,
        time: d.publishTime.split(" ")[0],
      }))
      .sort((a, b) => b.hotScore - a.hotScore)
      .slice(0, 10);

    const weiboRanking = weiboData
      .map((d) => ({
        id: d.id,
        title: d.content.slice(0, 50),
        source: d.userName,
        hotScore: d.likeCount * 2 + d.commentCount * 3 + d.repostCount * 5,
        time: d.publishTime.split(" ")[0],
      }))
      .sort((a, b) => b.hotScore - a.hotScore)
      .slice(0, 10);

    return { webmedia: webmediaRanking, weibo: weiboRanking };
  }, [webmediaData, weiboData]);

  // 热词数据
  const keywordsData = useMemo(() => {
    const wordMap = new Map<
      string,
      { count: number; totalWeight: number; source: "webmedia" | "weibo" }
    >();

    webmediaData
      .filter((d) => d.keywordsWithWeight)
      .forEach((d) => {
        d.keywordsWithWeight!.forEach((kw) => {
          const key = kw.word;
          if (!wordMap.has(key)) {
            wordMap.set(key, { count: 0, totalWeight: 0, source: "webmedia" });
          }
          const stat = wordMap.get(key)!;
          stat.count++;
          stat.totalWeight += kw.weight;
        });
      });

    weiboData
      .filter((d) => d.keywordsWithWeight)
      .forEach((d) => {
        d.keywordsWithWeight!.forEach((kw) => {
          const key = kw.word;
          if (!wordMap.has(key)) {
            wordMap.set(key, { count: 0, totalWeight: 0, source: "weibo" });
          }
          const stat = wordMap.get(key)!;
          stat.count++;
          stat.totalWeight += kw.weight;
          // 如果微博词频更高，标记为微博来源
          if (stat.count > 1) {
            stat.source = "weibo";
          }
        });
      });

    return Array.from(wordMap.entries())
      .map(([word, stat]) => ({
        word,
        weight: Math.round(stat.totalWeight / stat.count),
        source: stat.source,
      }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 50);
  }, [webmediaData, weiboData]);

  // 媒体/用户活跃度
  const activityData = useMemo(() => {
    const mediaMap = new Map<string, number>();
    const userMap = new Map<string, number>();

    webmediaData.forEach((d) => {
      mediaMap.set(d.source, (mediaMap.get(d.source) || 0) + 1);
    });

    weiboData.forEach((d) => {
      userMap.set(d.userName, (userMap.get(d.userName) || 0) + 1);
    });

    return {
      media: Array.from(mediaMap.entries()).map(([name, count]) => ({
        name,
        count,
      })),
      user: Array.from(userMap.entries()).map(([name, count]) => ({
        name,
        count,
      })),
    };
  }, [webmediaData, weiboData]);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 rounded-2xl">
        <div>
          <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-linear-to-r from-blue-600 to-purple-600 mb-2">
            舆情分析指挥舱
          </h1>
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <Badge
              status={isConnected ? "processing" : "error"}
              text={isConnected ? "系统在线" : "连接断开"}
              className={isConnected ? "text-green-600" : "text-red-600"}
            />
            <span className="w-px h-3 bg-slate-300"></span>
            <span>最后更新: {lastUpdate.toLocaleTimeString()}</span>
            <span className="w-px h-3 bg-slate-300"></span>
            <span className="text-blue-600 font-mono">
              +{newDataCount} data
            </span>
          </div>
        </div>

        <div className="flex items-center">
          <Radio.Group
            type="button"
            value={timeRange}
            onChange={(val) => setTimeRange(val as TimeRange)}
            className="bg-white! p-1! rounded-lg! border border-slate-200 shadow-sm"
          >
            <Radio
              value="hour"
              className="bg-transparent! text-slate-500 hover:text-blue-600 hover:bg-slate-50"
            >
              时
            </Radio>
            <Radio
              value="day"
              className="bg-transparent! text-slate-500 hover:text-blue-600 hover:bg-slate-50"
            >
              日
            </Radio>
            <Radio
              value="week"
              className="bg-transparent! text-slate-500 hover:text-blue-600 hover:bg-slate-50"
            >
              周
            </Radio>
          </Radio.Group>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        {[
          {
            title: "今日舆情总数",
            value: stats.totalCount,
            icon: "📊",
            color: "blue",
          },
          {
            title: "网媒数据",
            value: stats.webmediaCount,
            icon: "📰",
            color: "cyan",
          },
          {
            title: "微博数据",
            value: stats.weiboCount,
            icon: "🐦",
            color: "purple",
          },
          {
            title: "正面情感",
            value: stats.positiveCount,
            suffix: `${stats.positivePercent}%`,
            icon: "😊",
            color: "green",
          },
          {
            title: "负面情感",
            value: stats.negativeCount,
            suffix: `${stats.negativePercent}%`,
            icon: "😟",
            color: "red",
          },
        ].map((stat, idx) => (
          <Card
            key={idx}
            className={`glass-card border-l-4 border-l-${stat.color}-500 animate-fade-in-up`}
            style={{ animationDelay: `${idx * 100}ms` }}
          >
            <Statistic
              title={
                <span className="text-slate-500 text-xs uppercase tracking-wider">
                  {stat.title}
                </span>
              }
              value={stat.value}
              groupSeparator
              prefix={<span className="mr-2 text-xl">{stat.icon}</span>}
              suffix={
                stat.suffix ? (
                  <span className={`text-xs text-${stat.color}-600 ml-1`}>
                    {stat.suffix}
                  </span>
                ) : (
                  <IconArrowUp className="text-green-600 text-xs ml-1" />
                )
              }
              style={{ color: "#0f172a" }}
            />
          </Card>
        ))}
      </div>

      {/* Main Content Grid */}
      <Row gutter={[24, 24]}>
        {/* Left Column - Web Media */}
        <Col span={24} lg={6}>
          <div className="space-y-6">
            <Card
              className="glass-card shadow-lg border-t-4 border-t-blue-500 animate-fade-in-up delay-100"
              title={
                (
                  <span className="text-blue-600 font-bold text-lg">
                    📰 网媒趋势
                  </span>
                ) as any
              }
            >
              <SingleSourceTrendChart
                data={webmediaTrendData}
                sourceType="webmedia"
                timeRange={timeRange}
              />
            </Card>
            <Card
              className="glass-card shadow-lg animate-fade-in-up delay-200"
              title={
                (
                  <span className="text-blue-600 font-bold text-lg">
                    🔥 热门报道
                  </span>
                ) as any
              }
            >
              <HotRankingList data={hotRanking.webmedia} type="webmedia" />
            </Card>
            <Card
              className="glass-card shadow-lg animate-fade-in-up delay-300"
              title={
                (
                  <span className="text-blue-600 font-bold text-lg">
                    📊 媒体活跃度
                  </span>
                ) as any
              }
            >
              <MediaActivityChart data={activityData.media} type="media" />
            </Card>
          </div>
        </Col>

        {/* Middle Column - Overview & Analysis - WIDER */}
        <Col span={24} lg={12}>
          <div className="space-y-6">
            {/* Top Row in Middle Column */}
            <Row gutter={24}>
              <Col span={12}>
                <Card
                  className="glass-card shadow-xl border-t-4 border-t-purple-500 animate-fade-in-up delay-300 h-full"
                  title={
                    (
                      <span className="text-purple-600 font-bold text-lg">
                        ☁️ 实时热词
                      </span>
                    ) as any
                  }
                >
                  <RealtimeWordCloud data={keywordsData} height={320} />
                </Card>
              </Col>
              <Col span={12}>
                <Card
                  className="glass-card shadow-xl border-t-4 border-t-green-500 animate-fade-in-up delay-400"
                  title={
                    (
                      <span className="text-slate-800 font-bold text-lg flex items-center gap-2">
                        🔔 实时动态{" "}
                        <span className="text-xs font-normal text-white bg-red-500 px-2 py-0.5 rounded-full shadow-md animate-pulse">
                          Live
                        </span>
                      </span>
                    ) as any
                  }
                >
                  <RecentActivityFeed data={recentActivities} height={320} />
                </Card>
              </Col>
            </Row>

            <Card
              className="glass-card shadow-xl border-2 border-blue-100 animate-fade-in-up delay-200"
              title={
                (
                  <span className="text-green-600 font-bold text-lg">
                    😊 情感分布
                  </span>
                ) as any
              }
            >
              <SentimentCompare
                webmedia={sentimentStats.webmedia}
                weibo={sentimentStats.weibo}
                height={320}
              />
            </Card>

            <Card
              className="glass-card shadow-lg animate-fade-in-up delay-400"
              title={
                (
                  <span className="text-slate-600 font-bold text-lg">
                    📊 数据来源占比
                  </span>
                ) as any
              }
            >
              <DataSourceRatio
                webmediaCount={stats.webmediaCount}
                weiboCount={stats.weiboCount}
                height={250}
              />
            </Card>
          </div>
        </Col>

        {/* Right Column - Weibo */}
        <Col span={24} lg={6}>
          <div className="space-y-6">
            <Card
              className="glass-card shadow-lg border-t-4 border-t-orange-500 animate-fade-in-up delay-100"
              title={
                (
                  <span className="text-orange-500 font-bold text-lg">
                    🐦 微博趋势
                  </span>
                ) as any
              }
            >
              <SingleSourceTrendChart
                data={weiboTrendData}
                sourceType="weibo"
                timeRange={timeRange}
              />
            </Card>
            <Card
              className="glass-card shadow-lg animate-fade-in-up delay-200"
              title={
                (
                  <span className="text-orange-500 font-bold text-lg">
                    🔥 热门话题
                  </span>
                ) as any
              }
            >
              <HotRankingList data={hotRanking.weibo} type="weibo" />
            </Card>
            <Card
              className="glass-card shadow-lg animate-fade-in-up delay-300"
              title={
                (
                  <span className="text-orange-500 font-bold text-lg">
                    👥 用户活跃度
                  </span>
                ) as any
              }
            >
              <MediaActivityChart data={activityData.user} type="user" />
            </Card>
          </div>
        </Col>
      </Row>
    </div>
  );
}
