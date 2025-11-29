import { NextRequest, NextResponse } from "next/server";
import type { AnalysisItemInput, AnalysisResult } from "@/lib/aiClient";

const pickSentiment = (text: string): AnalysisResult["sentiment"] => {
  const lower = text.toLowerCase();
  let label: "positive" | "neutral" | "negative" = "neutral";
  if (/[好赞优秀满意幸福开心]/u.test(text) || lower.includes("good")) {
    label = "positive";
  } else if (/[差糟糕愤怒生气投诉失望]/u.test(text) || lower.includes("bad")) {
    label = "negative";
  }
  const base =
    label === "positive" ? 70 : label === "negative" ? 65 : 50;
  const score = Math.max(
    0,
    Math.min(100, base + Math.round((Math.random() - 0.5) * 20))
  );
  return { label, score };
};

const extractKeywords = (text: string): string[] => {
  const clean = text
    .replace(/[^\p{Letter}\p{Number}\u4e00-\u9fa5]+/gu, " ")
    .trim();
  const tokens = clean.split(/\s+/).filter((t) => t.length > 1);
  const freq = new Map<string, number>();
  for (const t of tokens) {
    freq.set(t, (freq.get(t) ?? 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => word);
};

const summarize = (text: string): string => {
  if (!text) return "";
  if (text.length <= 80) return text;
  return `${text.slice(0, 80)}...`;
};

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { items: AnalysisItemInput[] };
  const items = body.items ?? [];

  const results: AnalysisResult[] = items.map((item) => {
    const sentiment = pickSentiment(item.content);
    const keywords = extractKeywords(item.content);
    const summary = summarize(item.content);
    return {
      id: item.id,
      type: item.type,
      sentiment,
      keywords,
      summary,
    };
  });

  return NextResponse.json(results);
}


