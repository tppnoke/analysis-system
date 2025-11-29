"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface KeywordItem {
  word: string;
  weight: number;
  source: "webmedia" | "weibo";
}

interface RealtimeWordCloudProps {
  data: KeywordItem[];
  height?: number;
}

/**
 * 实时热词词云 - 颜色区分数据源
 */
export default function RealtimeWordCloud({
  data,
  height = 350,
}: RealtimeWordCloudProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current || data.length === 0) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    const maxWeight = Math.max(...data.map((d) => d.weight));
    const minWeight = Math.min(...data.map((d) => d.weight));

    const getFontSize = (weight: number) => {
      const ratio = (weight - minWeight) / (maxWeight - minWeight || 1);
      return 16 + ratio * 36; // 16-52px
    };

    const getColor = (source: string) => {
      return source === "webmedia" ? "#60a5fa" : "#a78bfa";
    };

    const option: echarts.EChartsOption = {
      backgroundColor: "transparent",
      title: {
        text: "实时热词词云",
        subtext: "蓝色=网媒 紫色=微博",
        left: "center",
        top: 10,
        textStyle: {
          color: "#334155",
          fontSize: 16,
          fontWeight: "bold",
        },
        subtextStyle: {
          color: "#64748b",
          fontSize: 11,
        },
      },
      tooltip: {
        show: true,
        trigger: "item",
        formatter: (params: any) => {
          const sourceName = params.data.source === "webmedia" ? "网媒" : "微博";
          return `${params.data.word}<br/>来源: ${sourceName}<br/>权重: ${params.data.weight}`;
        },
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: { color: "#0f172a" },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
      },
      xAxis: {
        type: "value",
        show: false,
        min: 0,
        max: 100,
      },
      yAxis: {
        type: "value",
        show: false,
        min: 0,
        max: 100,
      },
      series: [
        {
          type: "scatter",
          coordinateSystem: "cartesian2d",
          symbolSize: 0,
          label: {
            show: true,
            formatter: (params: any) => params.data.word,
            fontWeight: "bold",
          },
          labelLayout: {
            hideOverlap: false,
          },
          data: data.map((item) => {
            const fontSize = getFontSize(item.weight);
            const color = getColor(item.source);
            const shadowColor = item.source === "webmedia"
              ? "rgba(96, 165, 250, 0.8)"
              : "rgba(167, 139, 250, 0.8)";
            
            return {
              word: item.word,
              source: item.source,
              weight: item.weight,
              value: [
                Math.random() * 90 + 5,
                Math.random() * 70 + 15,
              ],
              label: {
                show: true,
                fontSize,
                color,
                fontWeight: "bold",
              },
              emphasis: {
                label: {
                  show: true,
                  fontSize: fontSize * 1.2,
                  shadowBlur: 10,
                  shadowColor,
                },
              },
            };
          }),
        },
      ] as any,
    };

    chartInstance.current.setOption(option);

    const handleResize = () => {
      chartInstance.current?.resize();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, [data]);

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-slate-500 bg-slate-50 rounded-lg border border-slate-100"
        style={{ height }}
      >
        暂无热词数据
      </div>
    );
  }

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}

