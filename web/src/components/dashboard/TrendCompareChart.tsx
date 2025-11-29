"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface TrendDataPoint {
  time: string;
  webmedia: number;
  weibo: number;
}

interface TrendCompareChartProps {
  data: TrendDataPoint[];
  timeRange: "hour" | "day" | "week";
  height?: number;
}

/**
 * 舆情趋势对比折线图 - 双Y轴
 */
export default function TrendCompareChart({
  data,
  timeRange,
  height = 300,
}: TrendCompareChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstance.current = echarts.init(chartRef.current, "dark");

    const times = data.map((d) => d.time);
    const webmediaData = data.map((d) => d.webmedia);
    const weiboData = data.map((d) => d.weibo);

    const option: echarts.EChartsOption = {
      backgroundColor: "transparent",
      title: {
        text: "舆情趋势对比",
        left: "center",
        top: 10,
        textStyle: {
          color: "#e5e7eb",
          fontSize: 16,
          fontWeight: "bold",
        },
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        borderColor: "#4b5563",
        textStyle: { color: "#e5e7eb" },
        axisPointer: {
          type: "cross",
          crossStyle: { color: "#6b7280" },
        },
      },
      legend: {
        data: ["网媒", "微博"],
        bottom: 10,
        left: "center",
        textStyle: { color: "#9ca3af" },
        itemGap: 30,
      },
      grid: {
        left: "3%",
        right: "4%",
        bottom: "15%",
        top: "20%",
        containLabel: true,
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: times,
        axisLine: { lineStyle: { color: "#4b5563" } },
        axisLabel: {
          color: "#9ca3af",
          rotate: timeRange === "hour" ? 0 : 45,
          fontSize: 11,
        },
      },
      yAxis: [
        {
          type: "value",
          name: "网媒数量",
          position: "left",
          nameTextStyle: { color: "#60a5fa", fontSize: 12 },
          axisLine: { lineStyle: { color: "#4b5563" } },
          axisLabel: { color: "#9ca3af" },
          splitLine: {
            lineStyle: { color: "#374151", type: "dashed" },
          },
        },
        {
          type: "value",
          name: "微博数量",
          position: "right",
          nameTextStyle: { color: "#a78bfa", fontSize: 12 },
          axisLine: { lineStyle: { color: "#4b5563" } },
          axisLabel: { color: "#9ca3af" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "网媒",
          type: "line",
          smooth: true,
          yAxisIndex: 0,
          data: webmediaData,
          lineStyle: {
            color: "#60a5fa",
            width: 3,
            shadowColor: "rgba(96, 165, 250, 0.5)",
            shadowBlur: 10,
          },
          itemStyle: {
            color: "#60a5fa",
            borderWidth: 2,
            borderColor: "#1e40af",
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(96, 165, 250, 0.3)" },
              { offset: 1, color: "rgba(96, 165, 250, 0.05)" },
            ]),
          },
          emphasis: {
            focus: "series",
            lineStyle: { width: 4 },
          },
        },
        {
          name: "微博",
          type: "line",
          smooth: true,
          yAxisIndex: 1,
          data: weiboData,
          lineStyle: {
            color: "#a78bfa",
            width: 3,
            shadowColor: "rgba(167, 139, 250, 0.5)",
            shadowBlur: 10,
          },
          itemStyle: {
            color: "#a78bfa",
            borderWidth: 2,
            borderColor: "#6d28d9",
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(167, 139, 250, 0.3)" },
              { offset: 1, color: "rgba(167, 139, 250, 0.05)" },
            ]),
          },
          emphasis: {
            focus: "series",
            lineStyle: { width: 4 },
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
  }, [data, timeRange]);

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}

