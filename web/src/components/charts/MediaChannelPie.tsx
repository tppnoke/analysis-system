"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { PieChart } from "echarts/charts";
import {
  TooltipComponent,
  LegendComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([PieChart, TooltipComponent, LegendComponent, CanvasRenderer]);

interface MediaChannelPieProps {
  webCount: number;
  weiboCount: number;
}

export function MediaChannelPie({
  webCount,
  weiboCount,
}: MediaChannelPieProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);

    chart.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#e2e8f0",
        textStyle: { color: "#1e293b" },
        extraCssText: "box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); border-radius: 8px;",
      },
      legend: {
        bottom: 0,
        textStyle: { color: "#64748b", fontSize: 12 }, // Slate 500
      },
      series: [
        {
          type: "pie",
          radius: ["45%", "70%"],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 4,
            borderColor: "#ffffff",
            borderWidth: 2,
          },
          color: ["#3b82f6", "#f97316"], // Blue-500, Orange-500
          label: {
            show: true,
            color: "#475569", // Slate 600
            formatter: "{b}: {d}%",
          },
          data: [
            { name: "网媒数据", value: webCount },
            { name: "微博数据", value: weiboCount },
          ],
        },
      ],
    });

    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      chart.dispose();
    };
  }, [webCount, weiboCount]);

  return <div ref={ref} style={{ width: "100%", height: 260 }} />;
}


