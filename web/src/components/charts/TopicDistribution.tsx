"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface TopicDistributionProps {
  data: {
    complaint: number; // 投诉
    suggestion: number; // 建议
    inquiry: number; // 咨询
    praise: number; // 表扬
    neutral: number; // 中性报道
  };
  title?: string;
  height?: number;
}

/**
 * 话题分类分布图 - 深色科技风
 */
export default function TopicDistribution({
  data,
  title = "话题分类分布",
  height = 350,
}: TopicDistributionProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstance.current = echarts.init(chartRef.current); // Remove "dark" theme

    const chartData = [
      {
        name: "投诉",
        value: data.complaint,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: "#f87171" }, // Red-400
            { offset: 1, color: "#dc2626" }, // Red-600
          ]),
        },
      },
      {
        name: "建议",
        value: data.suggestion,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: "#60a5fa" }, // Blue-400
            { offset: 1, color: "#2563eb" }, // Blue-600
          ]),
        },
      },
      {
        name: "咨询",
        value: data.inquiry,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: "#a78bfa" }, // Violet-400
            { offset: 1, color: "#7c3aed" }, // Violet-600
          ]),
        },
      },
      {
        name: "表扬",
        value: data.praise,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: "#34d399" }, // Emerald-400
            { offset: 1, color: "#059669" }, // Emerald-600
          ]),
        },
      },
      {
        name: "中性报道",
        value: data.neutral,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: "#cbd5e1" }, // Slate-300
            { offset: 1, color: "#64748b" }, // Slate-500
          ]),
        },
      },
    ].filter((item) => item.value > 0);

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
        trigger: "axis",
        axisPointer: {
          type: "shadow",
        },
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: {
          color: "#1e293b",
        },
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
        data: chartData.map((d) => d.name),
        axisLine: {
          lineStyle: {
            color: "#cbd5e1", // Slate-300
          },
        },
        axisLabel: {
          color: "#64748b", // Slate-500
        },
      },
      yAxis: {
        type: "value",
        axisLine: { show: false },
        axisLabel: {
          color: "#64748b",
        },
        splitLine: {
          lineStyle: {
            color: "#f1f5f9",
            type: "dashed",
          },
        },
      },
      series: [
        {
          name: "数量",
          type: "bar",
          data: chartData,
          barWidth: "60%",
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
          },
          label: {
            show: true,
            position: "top",
            color: "#475569", // Slate-600
            fontSize: 14,
            fontWeight: "bold",
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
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
  }, [data, title]);

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}

