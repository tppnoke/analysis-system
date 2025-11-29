"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface TrendDataPoint {
  date: string;
  positive: number;
  neutral: number;
  negative: number;
}

interface SentimentTrendChartProps {
  data: TrendDataPoint[];
  title?: string;
  height?: number;
}

/**
 * 情感趋势图 - 深色科技风
 */
export default function SentimentTrendChart({
  data,
  title = "情感趋势分析",
  height = 300,
}: SentimentTrendChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstance.current = echarts.init(chartRef.current); // Remove "dark" theme

    const dates = data.map((d) => d.date);
    const positiveData = data.map((d) => d.positive);
    const neutralData = data.map((d) => d.neutral);
    const negativeData = data.map((d) => d.negative);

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
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: {
          color: "#1e293b",
        },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
        axisPointer: {
          type: "cross",
          crossStyle: {
            color: "#94a3b8",
          },
        },
      },
      legend: {
        data: ["正面", "中性", "负面"],
        bottom: 10,
        left: "center",
        textStyle: {
          color: "#64748b", // Slate-500
        },
      },
      grid: {
        left: "3%",
        right: "4%",
        bottom: "15%",
        top: "15%",
        containLabel: true,
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: dates,
        axisLine: {
          lineStyle: {
            color: "#cbd5e1", // Slate-300
          },
        },
        axisLabel: {
          color: "#64748b",
          rotate: 45,
        },
      },
      yAxis: {
        type: "value",
        axisLine: {
          show: false,
        },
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
          name: "正面",
          type: "line",
          smooth: true,
          data: positiveData,
          symbol: "circle",
          symbolSize: 6,
          lineStyle: {
            color: "#22c55e",
            width: 3,
          },
          itemStyle: {
            color: "#fff",
            borderColor: "#22c55e",
            borderWidth: 2,
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(34, 197, 94, 0.3)" },
              { offset: 1, color: "rgba(34, 197, 94, 0.0)" },
            ]),
          },
          emphasis: {
            itemStyle: {
                color: "#22c55e",
                borderWidth: 0
            }
          }
        },
        {
          name: "中性",
          type: "line",
          smooth: true,
          data: neutralData,
          symbol: "circle",
          symbolSize: 6,
          lineStyle: {
            color: "#3b82f6",
            width: 3,
          },
          itemStyle: {
            color: "#fff",
            borderColor: "#3b82f6",
            borderWidth: 2,
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(59, 130, 246, 0.3)" },
              { offset: 1, color: "rgba(59, 130, 246, 0.0)" },
            ]),
          },
          emphasis: {
            itemStyle: {
                color: "#3b82f6",
                borderWidth: 0
            }
          }
        },
        {
          name: "负面",
          type: "line",
          smooth: true,
          data: negativeData,
          symbol: "circle",
          symbolSize: 6,
          lineStyle: {
            color: "#ef4444",
            width: 3,
          },
          itemStyle: {
            color: "#fff",
            borderColor: "#ef4444",
            borderWidth: 2,
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(239, 68, 68, 0.3)" },
              { offset: 1, color: "rgba(239, 68, 68, 0.0)" },
            ]),
          },
          emphasis: {
            itemStyle: {
                color: "#ef4444",
                borderWidth: 0
            }
          }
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

