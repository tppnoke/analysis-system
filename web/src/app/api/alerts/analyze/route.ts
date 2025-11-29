/**
 * AI 分析预警原因和建议
 */
import { NextRequest, NextResponse } from 'next/server';
import { callQwen } from '@/lib/qwen';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { alert, dataContents } = body;

    if (!alert) {
      return NextResponse.json(
        { error: '缺少预警数据' },
        { status: 400 }
      );
    }

    // 构建分析提示词
    const systemPrompt = `你是一个专业的舆情分析和危机公关专家。请基于预警信息提供专业分析和建议。`;

    const userPrompt = `
预警信息：
- 预警类型：${alert.type === 'keyword' ? '关键词预警' : alert.type === 'sentiment' ? '情感阈值预警' : alert.type === 'volume' ? '舆情量激增' : '传播速度预警'}
- 预警级别：${alert.level === 'critical' ? '严重' : alert.level === 'warning' ? '警告' : '提示'}
- 触发时间：${alert.triggeredAt}
- 影响数据：${alert.stats.affectedCount} 条
${alert.stats.keywords ? `- 关键词：${alert.stats.keywords.join('、')}` : ''}
${alert.stats.negativeRate ? `- 负面比例：${alert.stats.negativeRate.toFixed(1)}%` : ''}
${alert.stats.avgSentimentScore ? `- 平均情感分数：${alert.stats.avgSentimentScore.toFixed(1)}` : ''}

${dataContents ? `相关内容摘要：\n${dataContents.slice(0, 500)}` : ''}

请提供以下分析（返回 JSON 格式）：
{
  "reason": "预警原因分析（80字以内）",
  "riskLevel": "high|medium|low（风险等级评估）",
  "suggestions": [
    "短期应对建议1（24小时内）",
    "中期解决方案2（1周内）",
    "长期预防策略3"
  ],
  "keyPoints": [
    "关键发现1",
    "关键发现2"
  ]
}
`;

    const response = await callQwen(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { temperature: 0.6, maxTokens: 1000 }
    );

    // 提取 JSON
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('AI 返回格式错误');
    }

    const analysis = JSON.parse(jsonMatch[0]);

    return NextResponse.json({
      success: true,
      analysis: {
        reason: analysis.reason,
        suggestions: analysis.suggestions || [],
        riskLevel: analysis.riskLevel || 'medium',
        keyPoints: analysis.keyPoints || [],
        analyzedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('AI 分析预警失败:', error);
    return NextResponse.json(
      {
        error: 'AI 分析失败',
        details: error instanceof Error ? error.message : '未知错误',
      },
      { status: 500 }
    );
  }
}

