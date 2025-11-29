"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  TooltipComponent,
  LegendComponent,
  GridComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  LineChart,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  CanvasRenderer,
]);

interface MetricsPoint {
  date: string;
  viewCount: number;
  likeCount: number;
  repostCount: number;
  commentCount: number;
}

interface MetricsLineChartProps {
  data: MetricsPoint[];
}

export function MetricsLineChart({ data }: MetricsLineChartProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);

    const dates = data.map((d) => d.date);

    chart.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: { color: "#1e293b" },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
      },
      legend: {
        top: 0,
        textStyle: { color: "#64748b", fontSize: 12 }, // Slate 500
      },
      grid: {
        left: "3%",
        right: "3%",
        bottom: "8%",
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: dates,
        axisLabel: { color: "#64748b", fontSize: 11 }, // Slate 500
        axisLine: { lineStyle: { color: "#cbd5e1" } }, // Slate 300
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#64748b", fontSize: 11 }, // Slate 500
        splitLine: { lineStyle: { color: "#f1f5f9" } }, // Slate 100
      },
      series: [
        {
          name: "阅读量",
          type: "line",
          smooth: true,
          symbol: "circle",
          symbolSize: 4,
          lineStyle: { width: 2, color: "#22c55e" }, // Green 500
          itemStyle: { color: "#22c55e" },
          data: data.map((d) => d.viewCount),
        },
        {
          name: "点赞量",
          type: "line",
          smooth: true,
          symbol: "circle",
          symbolSize: 4,
          lineStyle: { width: 2, color: "#3b82f6" }, // Blue 500
          itemStyle: { color: "#3b82f6" },
          data: data.map((d) => d.likeCount),
        },
        {
          name: "转发量",
          type: "line",
          smooth: true,
          symbol: "circle",
          symbolSize: 4,
          lineStyle: { width: 2, color: "#f97316" }, // Orange 500
          itemStyle: { color: "#f97316" },
          data: data.map((d) => d.repostCount),
        },
        {
          name: "评论量",
          type: "line",
          smooth: true,
          symbol: "circle",
          symbolSize: 4,
          lineStyle: { width: 2, color: "#eab308" }, // Yellow 500
          itemStyle: { color: "#eab308" },
          data: data.map((d) => d.commentCount),
        },
      ],
    });

    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      chart.dispose();
    };
  }, [data]);

  return <div ref={ref} style={{ width: "100%", height: 260 }} />;
}


