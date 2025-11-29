"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface SentimentStats {
  positive: number;
  neutral: number;
  negative: number;
}

interface SentimentCompareProps {
  webmedia: SentimentStats;
  weibo: SentimentStats;
  height?: number;
}

/**
 * 情感分布对比 - 双饼图
 */
export default function SentimentCompare({
  webmedia,
  weibo,
  height = 280,
}: SentimentCompareProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstance.current = echarts.init(chartRef.current); // Remove "dark" theme

    const option: echarts.EChartsOption = {
      backgroundColor: "transparent",
      title: {
        text: "情感分布对比",
        left: "center",
        top: 10,
        textStyle: {
          color: "#334155", // Slate 700
          fontSize: 16,
          fontWeight: "bold",
        },
      },
      tooltip: {
        trigger: "item",
        formatter: "{a} <br/>{b}: {c} ({d}%)",
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: { color: "#1e293b" },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
      },
      legend: {
        bottom: 10,
        left: "center",
        textStyle: { color: "#64748b", fontSize: 11 }, // Slate 500
        itemGap: 15,
      },
      series: [
        // 网媒情感分布
        {
          name: "网媒",
          type: "pie",
          radius: ["35%", "55%"],
          center: ["25%", "55%"],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: "#ffffff",
            borderWidth: 2,
          },
          label: {
            show: true,
            position: "outside",
            formatter: "{b}\n{d}%",
            color: "#475569", // Slate 600
            fontSize: 11,
          },
          emphasis: {
            label: { show: true, fontSize: 13, fontWeight: "bold", color: "#1e293b" },
            itemStyle: {
              shadowBlur: 15,
              shadowOffsetX: 0,
              shadowColor: "rgba(0, 0, 0, 0.1)",
            },
          },
          labelLine: {
            show: true,
            lineStyle: { color: "#cbd5e1" },
          },
          data: [
            {
              value: webmedia.positive,
              name: "正面",
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "#4ade80" },
                  { offset: 1, color: "#16a34a" },
                ]),
              },
            },
            {
              value: webmedia.neutral,
              name: "中性",
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "#60a5fa" },
                  { offset: 1, color: "#2563eb" },
                ]),
              },
            },
            {
              value: webmedia.negative,
              name: "负面",
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "#f87171" },
                  { offset: 1, color: "#dc2626" },
                ]),
              },
            },
          ],
        },
        // 微博情感分布
        {
          name: "微博",
          type: "pie",
          radius: ["35%", "55%"],
          center: ["75%", "55%"],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: "#ffffff",
            borderWidth: 2,
          },
          label: {
            show: true,
            position: "outside",
            formatter: "{b}\n{d}%",
            color: "#475569",
            fontSize: 11,
          },
          emphasis: {
            label: { show: true, fontSize: 13, fontWeight: "bold", color: "#1e293b" },
            itemStyle: {
              shadowBlur: 15,
              shadowOffsetX: 0,
              shadowColor: "rgba(0, 0, 0, 0.1)",
            },
          },
          labelLine: {
            show: true,
            lineStyle: { color: "#cbd5e1" },
          },
          data: [
            {
              value: weibo.positive,
              name: "正面",
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "#4ade80" },
                  { offset: 1, color: "#16a34a" },
                ]),
              },
            },
            {
              value: weibo.neutral,
              name: "中性",
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "#60a5fa" },
                  { offset: 1, color: "#2563eb" },
                ]),
              },
            },
            {
              value: weibo.negative,
              name: "负面",
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "#f87171" },
                  { offset: 1, color: "#dc2626" },
                ]),
              },
            },
          ],
        },
      ],
      graphic: [
        {
          type: "text",
          left: "25%",
          top: "45%",
          style: {
            text: "网媒",
            fill: "#3b82f6",
            fontSize: 14,
            fontWeight: "bold",
          },
        },
        {
          type: "text",
          left: "75%",
          top: "45%",
          style: {
            text: "微博",
            fill: "#8b5cf6",
            fontSize: 14,
            fontWeight: "bold",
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
  }, [webmedia, weibo]);

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}

