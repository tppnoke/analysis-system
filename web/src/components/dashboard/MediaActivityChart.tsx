"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface MediaActivity {
  name: string;
  count: number;
}

interface MediaActivityChartProps {
  data: MediaActivity[];
  type: "media" | "user";
  height?: number;
}

/**
 * 媒体/用户活跃度分布图
 */
export default function MediaActivityChart({
  data,
  type,
  height = 280,
}: MediaActivityChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstance.current = echarts.init(chartRef.current); // Remove "dark" theme

    const title = type === "media" ? "媒体活跃度分布" : "用户活跃度分布";
    const sortedData = [...data].sort((a, b) => b.count - a.count).slice(0, 10);
    const names = sortedData.map((d) => d.name);
    const values = sortedData.map((d) => d.count);

    const option: echarts.EChartsOption = {
      backgroundColor: "transparent",
      title: {
        text: title,
        left: "center",
        top: 10,
        textStyle: {
          color: "#334155", // Slate 700
          fontSize: 16,
          fontWeight: "bold",
        },
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: { color: "#1e293b" },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
      },
      grid: {
        left: "3%",
        right: "4%",
        bottom: "10%",
        top: "20%",
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: names,
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisLabel: {
          color: "#64748b",
          rotate: 45,
          fontSize: 10,
        },
      },
      yAxis: {
        type: "value",
        axisLine: { show: false },
        axisLabel: { color: "#64748b" },
        splitLine: {
          lineStyle: { color: "#f1f5f9", type: "dashed" },
        },
      },
      series: [
        {
          name: "报道数/发布数",
          type: "bar",
          data: values,
          barWidth: "60%",
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: type === "media" ? "#3b82f6" : "#8b5cf6" }, // More vibrant Blue/Purple
              { offset: 1, color: type === "media" ? "#60a5fa" : "#a78bfa" }, // Lighter gradient
            ]),
          },
          label: {
            show: true,
            position: "top",
            color: "#475569", // Slate 600
            fontSize: 11,
            fontWeight: "bold",
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 15,
              shadowColor: "rgba(0, 0, 0, 0.1)",
            },
          },
        },
      ],
    };

    chartInstance.current.setOption(option);

    const handleResize = () => {
      chartInstance.current?.resize();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chartInstance.current?.dispose();
    };
  }, [data, type]);

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}

