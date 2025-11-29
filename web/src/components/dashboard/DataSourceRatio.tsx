"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface DataSourceRatioProps {
  webmediaCount: number;
  weiboCount: number;
  height?: number;
}

/**
 * 数据源占比环形图
 */
export default function DataSourceRatio({
  webmediaCount,
  weiboCount,
  height = 280,
}: DataSourceRatioProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstance.current = echarts.init(chartRef.current); // Remove "dark" theme

    const total = webmediaCount + weiboCount;
    const webmediaPercent = total > 0 ? ((webmediaCount / total) * 100).toFixed(1) : "0";
    const weiboPercent = total > 0 ? ((weiboCount / total) * 100).toFixed(1) : "0";

    const option: echarts.EChartsOption = {
      backgroundColor: "transparent",
      title: {
        text: "数据源占比",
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
        formatter: "{b}: {c} ({d}%)",
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: { color: "#1e293b" },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
      },
      legend: {
        bottom: 10,
        left: "center",
        textStyle: { color: "#475569" }, // Slate 600
        itemGap: 30,
      },
      series: [
        {
          name: "数据源",
          type: "pie",
          radius: ["45%", "70%"],
          center: ["50%", "50%"],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 8,
            borderColor: "#ffffff",
            borderWidth: 3,
          },
          label: {
            show: true,
            position: "outside",
            formatter: "{b}\n{c}\n{d}%",
            color: "#475569", // Slate 600
            fontSize: 13,
            fontWeight: "bold",
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 16,
              fontWeight: "bold",
              color: "#1e293b",
            },
            itemStyle: {
              shadowBlur: 20,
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
              value: webmediaCount,
              name: "网媒",
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "#60a5fa" },
                  { offset: 1, color: "#2563eb" },
                ]),
              },
            },
            {
              value: weiboCount,
              name: "微博",
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "#a78bfa" },
                  { offset: 1, color: "#7c3aed" },
                ]),
              },
            },
          ],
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
  }, [webmediaCount, weiboCount]);

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}

