import { NextRequest, NextResponse } from "next/server";
import { generateSummaryBatch, mergeSummaries } from "@/lib/qwen";

export interface SummaryGenerationRequest {
  items: Array<{
    id: string;
    content: string;
    sourceType: "webmedia" | "weibo";
  }>;
  maxLength?: number;
  merge?: boolean; // 是否合并摘要
}

export interface SummaryGenerationResponse {
  success: boolean;
  results: Array<{
    id: string;
    summary: string;
    keyPoints: string[];
  }>;
  mergedSummary?: string; // 合并后的摘要
  error?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as SummaryGenerationRequest;
    
    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          results: [],
          error: "请提供待分析的数据",
        } as SummaryGenerationResponse,
        { status: 400 }
      );
    }

    // 限制批量数量
    const maxBatchSize = 20;
    if (body.items.length > maxBatchSize) {
      return NextResponse.json(
        {
          success: false,
          results: [],
          error: `批量生成数量不能超过 ${maxBatchSize} 条`,
        } as SummaryGenerationResponse,
        { status: 400 }
      );
    }

    const maxLength = body.maxLength || 100;

    // 调用批量生成
    const resultsMap = await generateSummaryBatch(body.items, maxLength);

    // 转换为数组格式
    const results = body.items.map((item) => {
      const result = resultsMap.get(item.id) || { summary: "", keyPoints: [] };
      return {
        id: item.id,
        summary: result.summary,
        keyPoints: result.keyPoints,
      };
    });

    // 如果需要合并摘要
    let mergedSummary: string | undefined;
    if (body.merge && results.length > 1) {
      const summaries = results.map((r) => r.summary).filter(Boolean);
      mergedSummary = await mergeSummaries(summaries, maxLength * 2);
    }

    return NextResponse.json({
      success: true,
      results,
      mergedSummary,
    } as SummaryGenerationResponse);
  } catch (error) {
    console.error("摘要生成 API 错误:", error);
    return NextResponse.json(
      {
        success: false,
        results: [],
        error: error instanceof Error ? error.message : "摘要生成失败",
      } as SummaryGenerationResponse,
      { status: 500 }
    );
  }
}

