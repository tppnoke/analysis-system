/**
 * 历史预警数据分析
 */
import { NextRequest, NextResponse } from 'next/server';
import { callQwen } from '@/lib/qwen';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { alerts, timeRange } = body;

    if (!alerts || alerts.length === 0) {
      return NextResponse.json(
        { error: '没有预警数据' },
        { status: 400 }
      );
    }

    // 统计数据
    const total = alerts.length;
    const criticalCount = alerts.filter((a: any) => a.level === 'critical').length;
    const warningCount = alerts.filter((a: any) => a.level === 'warning').length;
    const infoCount = alerts.filter((a: any) => a.level === 'info').length;

    const typeDistribution = alerts.reduce((acc: any, alert: any) => {
      acc[alert.type] = (acc[alert.type] || 0) + 1;
      return acc;
    }, {});

    const resolvedCount = alerts.filter((a: any) => a.status === 'resolved').length;
    const resolveRate = total > 0 ? (resolvedCount / total * 100).toFixed(1) : 0;

    // 按日期统计
    const dailyStats = alerts.reduce((acc: any, alert: any) => {
      const date = alert.triggeredAt.split('T')[0];
      if (!acc[date]) {
        acc[date] = { total: 0, critical: 0 };
      }
      acc[date].total++;
      if (alert.level === 'critical') {
        acc[date].critical++;
      }
      return acc;
    }, {});

    const systemPrompt = `你是一个数据分析专家，擅长从预警数据中发现趋势和问题。`;

    const userPrompt = `
请分析以下预警数据（时间范围：${timeRange}）：

总体统计：
- 总预警数：${total}
- 严重级别：${criticalCount}
- 警告级别：${warningCount}
- 提示级别：${infoCount}
- 处理完成率：${resolveRate}%

预警类型分布：
${Object.entries(typeDistribution).map(([type, count]) => `- ${type}: ${count}`).join('\n')}

每日趋势：
${Object.entries(dailyStats).slice(-7).map(([date, stats]: any) => 
  `- ${date}: 共${stats.total}条，严重${stats.critical}条`
).join('\n')}

请提供分析报告（返回 JSON 格式）：
{
  "summary": "整体情况总结（100字以内）",
  "trends": [
    "趋势发现1",
    "趋势发现2"
  ],
  "highRiskPeriods": [
    "高发时段1",
    "高发时段2"
  ],
  "recommendations": [
    "改进建议1",
    "改进建议2",
    "改进建议3"
  ]
}
`;

    const response = await callQwen(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { temperature: 0.6, maxTokens: 1200 }
    );

    // 提取 JSON
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('AI 返回格式错误');
    }

    const analysis = JSON.parse(jsonMatch[0]);

    return NextResponse.json({
      success: true,
      stats: {
        total,
        criticalCount,
        warningCount,
        infoCount,
        resolveRate: parseFloat(resolveRate as string),
        typeDistribution,
      },
      analysis: {
        summary: analysis.summary,
        trends: analysis.trends || [],
        highRiskPeriods: analysis.highRiskPeriods || [],
        recommendations: analysis.recommendations || [],
        analyzedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('历史数据分析失败:', error);
    return NextResponse.json(
      {
        error: '分析失败',
        details: error instanceof Error ? error.message : '未知错误',
      },
      { status: 500 }
    );
  }
}

