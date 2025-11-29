"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface SentimentDistributionProps {
  data: {
    positive: number;
    neutral: number;
    negative: number;
    unlabeled?: number;
  };
  title?: string;
  height?: number;
}

/**
 * 情感分布饼图组件 - 深色科技风
 */
export default function SentimentDistribution({
  data,
  title = "情感分布",
  height = 300,
}: SentimentDistributionProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // 初始化图表 - 去除 dark 主题
    chartInstance.current = echarts.init(chartRef.current);

    const chartData = [
      {
        name: "正面",
        value: data.positive,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: "#4ade80" },
            { offset: 1, color: "#16a34a" }, // Green-600
          ]),
        },
      },
      {
        name: "中性",
        value: data.neutral,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: "#60a5fa" },
            { offset: 1, color: "#2563eb" }, // Blue-600
          ]),
        },
      },
      {
        name: "负面",
        value: data.negative,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: "#f87171" },
            { offset: 1, color: "#dc2626" }, // Red-600
          ]),
        },
      },
    ];

    if (data.unlabeled && data.unlabeled > 0) {
      chartData.push({
        name: "未分析",
        value: data.unlabeled,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: "#cbd5e1" },
            { offset: 1, color: "#94a3b8" }, // Slate-400
          ]),
        },
      });
    }

    const option: echarts.EChartsOption = {
      backgroundColor: "transparent",
      title: {
        text: title,
        left: "center",
        top: 10,
        textStyle: {
          color: "#334155", // Slate-700
          fontSize: 16,
          fontWeight: "bold",
        },
      },
      tooltip: {
        trigger: "item",
        formatter: "{b}: {c} ({d}%)",
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: {
          color: "#1e293b",
        },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
      },
      legend: {
        bottom: 10,
        left: "center",
        textStyle: {
          color: "#64748b", // Slate-500
        },
        itemGap: 20,
      },
      series: [
        {
          name: "情感分布",
          type: "pie",
          radius: ["40%", "70%"],
          center: ["50%", "50%"],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 8,
            borderColor: "#ffffff",
            borderWidth: 2,
          },
          label: {
            show: true,
            position: "outside",
            formatter: "{b}\n{c} ({d}%)",
            color: "#475569", // Slate-600
            fontSize: 12,
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 14,
              fontWeight: "bold",
              color: "#1e293b",
            },
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: "rgba(0, 0, 0, 0.1)",
            },
          },
          labelLine: {
            show: true,
            lineStyle: {
              color: "#cbd5e1",
            },
          },
          data: chartData,
        },
      ],
    };

    chartInstance.current.setOption(option);

    // 响应式
    const handleResize = () => {
      chartInstance.current?.resize();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chartInstance.current?.dispose();
    };
  }, [data, title]);

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}

