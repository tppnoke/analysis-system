import { NextRequest, NextResponse } from "next/server";
import { analyzeSentimentBatch } from "@/lib/qwen";

export interface SentimentAnalysisRequest {
  items: Array<{
    id: string;
    content: string;
    sourceType: "webmedia" | "weibo";
  }>;
}

export interface SentimentAnalysisResponse {
  success: boolean;
  results: Array<{
    id: string;
    sentiment: "positive" | "neutral" | "negative";
    score: number;
    confidence: number;
    reason: string;
    keywords: string[];
  }>;
  error?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as SentimentAnalysisRequest;
    
    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          results: [],
          error: "请提供待分析的数据",
        } as SentimentAnalysisResponse,
        { status: 400 }
      );
    }

    // 限制批量数量
    const maxBatchSize = 50;
    if (body.items.length > maxBatchSize) {
      return NextResponse.json(
        {
          success: false,
          results: [],
          error: `批量分析数量不能超过 ${maxBatchSize} 条`,
        } as SentimentAnalysisResponse,
        { status: 400 }
      );
    }

    // 调用批量分析
    const resultsMap = await analyzeSentimentBatch(body.items);

    // 转换为数组格式
    const results = body.items.map((item) => {
      const analysis = resultsMap.get(item.id);
      return {
        id: item.id,
        sentiment: analysis?.sentiment || "neutral",
        score: analysis?.score || 50,
        confidence: analysis?.confidence || 0,
        reason: analysis?.reason || "",
        keywords: analysis?.keywords || [],
      };
    });

    return NextResponse.json({
      success: true,
      results,
    } as SentimentAnalysisResponse);
  } catch (error) {
    console.error("情感分析 API 错误:", error);
    return NextResponse.json(
      {
        success: false,
        results: [],
        error: error instanceof Error ? error.message : "分析失败",
      } as SentimentAnalysisResponse,
      { status: 500 }
    );
  }
}

