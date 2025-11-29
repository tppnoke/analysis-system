import { NextRequest, NextResponse } from "next/server";
import { extractKeywordsBatch } from "@/lib/qwen";

export interface KeywordsExtractionRequest {
  items: Array<{
    id: string;
    content: string;
    sourceType: "webmedia" | "weibo";
  }>;
}

export interface KeywordsExtractionResponse {
  success: boolean;
  results: Array<{
    id: string;
    keywords: Array<{ word: string; weight: number }>;
  }>;
  error?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as KeywordsExtractionRequest;
    
    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          results: [],
          error: "请提供待分析的数据",
        } as KeywordsExtractionResponse,
        { status: 400 }
      );
    }

    // 限制批量数量
    const maxBatchSize = 30;
    if (body.items.length > maxBatchSize) {
      return NextResponse.json(
        {
          success: false,
          results: [],
          error: `批量提取数量不能超过 ${maxBatchSize} 条`,
        } as KeywordsExtractionResponse,
        { status: 400 }
      );
    }

    // 调用批量提取
    const resultsMap = await extractKeywordsBatch(body.items);

    // 转换为数组格式
    const results = body.items.map((item) => {
      const keywords = resultsMap.get(item.id) || [];
      return {
        id: item.id,
        keywords,
      };
    });

    return NextResponse.json({
      success: true,
      results,
    } as KeywordsExtractionResponse);
  } catch (error) {
    console.error("关键词提取 API 错误:", error);
    return NextResponse.json(
      {
        success: false,
        results: [],
        error: error instanceof Error ? error.message : "关键词提取失败",
      } as KeywordsExtractionResponse,
      { status: 500 }
    );
  }
}

