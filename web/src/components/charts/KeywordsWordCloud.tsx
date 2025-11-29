"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface KeywordItem {
  word: string;
  weight: number;
  count?: number;
}

interface KeywordsWordCloudProps {
  data: KeywordItem[];
  title?: string;
  height?: number;
}

/**
 * 关键词词云图组件 - 深色科技风（使用散点图模拟）
 */
export default function KeywordsWordCloud({
  data,
  title = "热词词云",
  height = 400,
}: KeywordsWordCloudProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current || data.length === 0) return;

    chartInstance.current = echarts.init(chartRef.current); // Remove "dark" theme

    // 根据权重计算字体大小和颜色
    const maxWeight = Math.max(...data.map((d) => d.weight));
    const minWeight = Math.min(...data.map((d) => d.weight));
    
    // 热力渐变色 - 更鲜艳
    const colors = [
      "#3b82f6", // Blue
      "#10b981", // Emerald
      "#f59e0b", // Amber
      "#ef4444", // Red
      "#8b5cf6", // Violet
    ];

    const getFontSize = (weight: number) => {
      const ratio = (weight - minWeight) / (maxWeight - minWeight || 1);
      return 14 + ratio * 40; // 14-54px
    };

    const getColor = (weight: number) => {
      const ratio = (weight - minWeight) / (maxWeight - minWeight || 1);
      const index = Math.floor(ratio * (colors.length - 1));
      return colors[index];
    };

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
        formatter: (params: any) => {
          const item = params.data;
          return `${item.name}<br/>权重: ${item.value[2]}<br/>出现: ${item.value[3] || 1} 次`;
        },
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: {
          color: "#1e293b",
        },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
      },
      grid: {
        left: "5%",
        right: "5%",
        top: "15%",
        bottom: "5%",
        containLabel: true,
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
      //@ts-ignore
      series: [
        {
          type: "scatter",
          symbolSize: (data: any) => {
            return getFontSize(data[2]);
          },
          label: {
            show: true,
            formatter: (params: any) => params.data.name,
            fontSize: (params: any) => getFontSize(params.data.value[2]),
            color: (params: any) => getColor(params.data.value[2]),
            fontWeight: "bold",
          },
          itemStyle: {
            opacity: 0, // 隐藏点
          },
          emphasis: {
            scale: 1.2,
            label: {
              shadowBlur: 10,
              shadowColor: "rgba(59, 130, 246, 0.2)",
            },
          },
          data: data.map((item, index) => ({
            name: item.word,
            value: [
              Math.random() * 100, // x 随机位置
              Math.random() * 100, // y 随机位置
              item.weight,
              item.count || 1,
            ],
          })),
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

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-slate-500"
        style={{ height }}
      >
        暂无关键词数据
      </div>
    );
  }

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}

