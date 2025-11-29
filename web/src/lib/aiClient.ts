export type AnalysisItemInput = {
  id: string;
  type: "webmedia" | "weibo";
  content: string;
};

export type AnalysisResult = {
  id: string;
  type: "webmedia" | "weibo";
  sentiment: {
    label: "positive" | "neutral" | "negative";
    score: number;
  };
  keywords: string[];
  summary: string;
};

export async function analyzeBatch(
  items: AnalysisItemInput[]
): Promise<AnalysisResult[]> {
  if (!items.length) return [];

  const res = await fetch("/api/ai/analyze-batch", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ items }),
  });

  if (!res.ok) {
    throw new Error("AI 分析接口调用失败");
  }

  const data = (await res.json()) as AnalysisResult[];
  return data;
}


