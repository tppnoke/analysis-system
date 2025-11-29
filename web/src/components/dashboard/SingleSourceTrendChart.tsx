"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface TrendDataPoint {
  time: string;
  count: number;
}

interface SingleSourceTrendChartProps {
  data: TrendDataPoint[];
  sourceType: "webmedia" | "weibo";
  timeRange: "hour" | "day" | "week";
  height?: number;
}

/**
 * 单数据源舆情趋势图 - 分别显示网媒或微博
 */
export default function SingleSourceTrendChart({
  data,
  sourceType,
  timeRange,
  height = 280,
}: SingleSourceTrendChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstance.current = echarts.init(chartRef.current); // Remove "dark" theme

    const times = data.map((d) => d.time);
    const counts = data.map((d) => d.count);

    const isWebMedia = sourceType === "webmedia";
    // 使用更鲜艳的渐变色
    const color = isWebMedia ? "#3b82f6" : "#8b5cf6"; // Blue-500 : Violet-500
    const colorDark = isWebMedia ? "#2563eb" : "#7c3aed"; // Blue-600 : Violet-600
    const sourceName = isWebMedia ? "网媒" : "微博";

    const option: echarts.EChartsOption = {
      backgroundColor: "transparent",
      title: {
        text: `${sourceName}舆情趋势`,
        left: "center",
        top: 5,
        textStyle: {
          color: "#334155", // Slate 700
          fontSize: 14,
          fontWeight: "bold",
        },
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: { color: "#1e293b" },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
        formatter: (params: any) => {
          const param = params[0];
          return `<div class="font-medium text-slate-600 mb-1">${param.axisValue}</div>
                  <div class="flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full" style="background-color: ${color}"></span>
                    <span class="text-slate-800">${sourceName}: <b>${param.value}</b> 条</span>
                  </div>`;
        },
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
        boundaryGap: false,
        data: times,
        axisLine: { lineStyle: { color: "#cbd5e1" } }, // Slate 300
        axisLabel: {
          color: "#64748b", // Slate 500
          rotate: timeRange === "hour" ? 0 : 30,
          fontSize: 10,
        },
      },
      yAxis: {
        type: "value",
        name: "数量",
        nameTextStyle: { color: "#64748b", fontSize: 11 },
        axisLine: { show: false },
        axisLabel: { color: "#64748b", fontSize: 10 },
        splitLine: {
          lineStyle: { color: "#f1f5f9", type: "dashed" }, // Slate 100
        },
      },
      series: [
        {
          name: sourceName,
          type: "line",
          smooth: true,
          data: counts,
          symbol: "circle",
          symbolSize: 6,
          lineStyle: {
            color: color,
            width: 3,
            shadowColor: `${color}40`,
            shadowBlur: 10,
            shadowOffsetY: 5,
          },
          itemStyle: {
            color: "#fff",
            borderWidth: 2,
            borderColor: color,
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: `${color}40` }, // More opaque at top
              { offset: 1, color: `${color}00` }, // Transparent at bottom
            ]),
          },
          emphasis: {
            focus: "series",
            itemStyle: {
                color: color,
                borderWidth: 0,
                shadowBlur: 5,
                shadowColor: `${color}80`
            }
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
  }, [data, sourceType, timeRange]);

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}

