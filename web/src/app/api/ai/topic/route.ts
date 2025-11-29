import { NextRequest, NextResponse } from "next/server";
import { classifyTopicBatch } from "@/lib/qwen";

export interface TopicClassificationRequest {
  items: Array<{
    id: string;
    content: string;
    sourceType: "webmedia" | "weibo";
  }>;
}

export interface TopicClassificationResponse {
  success: boolean;
  results: Array<{
    id: string;
    category: string;
    topic: string;
    tags: string[];
    confidence: number;
  }>;
  error?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as TopicClassificationRequest;
    
    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        {
          success: false,
          results: [],
          error: "请提供待分析的数据",
        } as TopicClassificationResponse,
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
          error: `批量识别数量不能超过 ${maxBatchSize} 条`,
        } as TopicClassificationResponse,
        { status: 400 }
      );
    }

    // 调用批量识别
    const resultsMap = await classifyTopicBatch(body.items);

    // 转换为数组格式
    const results = body.items.map((item) => {
      const result = resultsMap.get(item.id) || {
        category: "中性报道",
        topic: "未识别",
        tags: [],
        confidence: 0,
      };
      return {
        id: item.id,
        ...result,
      };
    });

    return NextResponse.json({
      success: true,
      results,
    } as TopicClassificationResponse);
  } catch (error) {
    console.error("话题识别 API 错误:", error);
    return NextResponse.json(
      {
        success: false,
        results: [],
        error: error instanceof Error ? error.message : "话题识别失败",
      } as TopicClassificationResponse,
      { status: 500 }
    );
  }
}

