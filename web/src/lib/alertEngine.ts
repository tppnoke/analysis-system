/**
 * 智能预警检测引擎
 * 特点：
 * 1. 本地规则优先（节省 AI 额度）
 * 2. AI 调用限流（每分钟最多 3 次）
 * 3. 只对高风险内容调用 AI
 * 4. 优先使用已有分析结果
 */

import { db, AlertRule, AlertRecord } from './db';
import type { WebMediaData, WeiboData } from '@/types/data';

// AI 调用限流器
class AIRateLimiter {
  private callTimes: number[] = [];
  private maxCallsPerMinute = 30;

  canCall(): boolean {
    const now = Date.now();
    // 清理1分钟前的记录
    this.callTimes = this.callTimes.filter(time => now - time < 60000);
    return this.callTimes.length < this.maxCallsPerMinute;
  }

  recordCall(): void {
    this.callTimes.push(Date.now());
  }

  getRemaining(): number {
    const now = Date.now();
    this.callTimes = this.callTimes.filter(time => now - time < 60000);
    return Math.max(0, this.maxCallsPerMinute - this.callTimes.length);
  }
}

export class AlertEngine {
  private aiLimiter = new AIRateLimiter();

  // 敏感词库（可扩展）
  private negativeKeywords = [
    '投诉', '欺诈', '质量问题', '不满', '差评', '垃圾', '骗子',
    '维权', '退款', '曝光', '虚假', '误导', '黑心', '坑人',
    '举报', '揭露', '造假', '劣质', '欺骗', '坑爹', '失望',
    '愤怒', '抗议', '声讨', '谴责', '批评', '反对'
  ];

  /**
   * 综合检测入口
   */
  async detect(
    data: WebMediaData | WeiboData,
    dataSource: 'webmedia' | 'weibo'
  ): Promise<AlertRecord[]> {
    const alerts: AlertRecord[] = [];

    // 获取所有启用的规则
    const rules = await db.alertRules
      .where('status')
      .equals('active')
      .toArray();

    for (const rule of rules) {
      const alert = await this.checkRule(data, dataSource, rule);
      if (alert) {
        alerts.push(alert);
      }
    }

    return alerts;
  }

  /**
   * 检查单条规则
   */
  private async checkRule(
    data: WebMediaData | WeiboData,
    dataSource: 'webmedia' | 'weibo',
    rule: AlertRule
  ): Promise<AlertRecord | null> {
    let triggered = false;
    const stats: AlertRecord['stats'] = {
      affectedCount: 1,
    };

    switch (rule.type) {
      case 'keyword':
        triggered = this.checkKeywordRule(data, rule, stats);
        break;

      case 'sentiment':
        triggered = await this.checkSentimentRule(data, dataSource, rule, stats);
        break;

      case 'volume':
        triggered = await this.checkVolumeRule(dataSource, rule, stats);
        break;

      case 'spread':
        triggered = this.checkSpreadRule(data, rule, stats);
        break;
    }

    if (triggered) {
      return this.createAlert(data, dataSource, rule, stats);
    }

    return null;
  }

  /**
   * 1. 关键词预警检测（本地规则，不消耗 AI）
   */
  private checkKeywordRule(
    data: WebMediaData | WeiboData,
    rule: AlertRule,
    stats: AlertRecord['stats']
  ): boolean {
    const content = data.content || (data as WebMediaData).title || '';
    const keywords = rule.config.keywords || [];
    const matchType = rule.config.keywordMatchType || 'any';

    const matchedKeywords: string[] = [];
    
    for (const keyword of keywords) {
      if (content.includes(keyword)) {
        matchedKeywords.push(keyword);
      }
    }

    stats.keywords = matchedKeywords;

    if (matchType === 'any') {
      return matchedKeywords.length > 0;
    } else {
      return matchedKeywords.length === keywords.length;
    }
  }

  /**
   * 2. 情感阈值预警检测
   * 策略：优先使用已有结果，避免 AI 调用
   */
  private async checkSentimentRule(
    data: WebMediaData | WeiboData,
    dataSource: 'webmedia' | 'weibo',
    rule: AlertRule,
    stats: AlertRecord['stats']
  ): Promise<boolean> {
    const threshold = rule.config.sentimentThreshold || 70;
    const timeWindow = rule.config.sentimentTimeWindow || 60; // 默认60分钟
    const requiredCount = rule.config.sentimentCount || 5;

    // 优先使用已有的情感分析结果
    if (data.sentiment && data.sentimentScore !== undefined) {
      // 检查单条数据
      if (data.sentiment === 'negative' && data.sentimentScore >= threshold) {
        stats.avgSentimentScore = data.sentimentScore;
        stats.negativeRate = 100;
        
        // 再检查时间窗口内的其他负面内容
        const count = await this.countRecentNegative(
          dataSource,
          timeWindow,
          threshold
        );
        
        stats.affectedCount = count;
        return count >= requiredCount;
      }
      return false;
    }

    // 如果没有情感分析结果，只检查是否包含敏感词（快速判断）
    const content = data.content || (data as WebMediaData).title || '';
    const hasNegativeKeyword = this.negativeKeywords.some(
      keyword => content.includes(keyword)
    );

    if (hasNegativeKeyword) {
      console.log('⚠️ 检测到敏感词，但未进行 AI 分析（节省额度）');
      // 标记为可疑，但不触发情感预警（除非手动分析）
      return false;
    }

    return false;
  }

  /**
   * 统计时间窗口内的负面内容数量
   */
  private async countRecentNegative(
    dataSource: 'webmedia' | 'weibo',
    timeWindowMinutes: number,
    threshold: number
  ): Promise<number> {
    const now = new Date();
    const startTime = new Date(now.getTime() - timeWindowMinutes * 60000);

    const table = dataSource === 'webmedia' ? db.webMedia : db.weibo;

    const recentData = await table
      .where('publishTime')
      .above(startTime.toISOString())
      .toArray();

    return recentData.filter(
      item =>
        item.sentiment === 'negative' &&
        (item.sentimentScore || 0) >= threshold
    ).length;
  }

  /**
   * 3. 舆情量激增预警检测
   */
  private async checkVolumeRule(
    dataSource: 'webmedia' | 'weibo',
    rule: AlertRule,
    stats: AlertRecord['stats']
  ): Promise<boolean> {
    const threshold = rule.config.volumeThreshold || 2; // 默认2倍增长
    const timeWindow = rule.config.volumeTimeWindow || 60; // 默认60分钟

    const now = new Date();
    const currentWindowStart = new Date(now.getTime() - timeWindow * 60000);
    const previousWindowStart = new Date(
      now.getTime() - timeWindow * 60000 * 2
    );

    const table = dataSource === 'webmedia' ? db.webMedia : db.weibo;

    // 当前时段数量
    const currentCount = await table
      .where('publishTime')
      .above(currentWindowStart.toISOString())
      .count();

    // 上一时段数量
    const previousCount = await table
      .where('publishTime')
      .between(
        previousWindowStart.toISOString(),
        currentWindowStart.toISOString()
      )
      .count();

    stats.affectedCount = currentCount;

    // 避免除以0
    if (previousCount === 0) {
      return currentCount > 10; // 如果之前没有数据，超过10条就预警
    }

    const growthRate = currentCount / previousCount;
    return growthRate >= threshold;
  }

  /**
   * 4. 传播速度预警检测（本地规则）
   */
  private checkSpreadRule(
    data: WebMediaData | WeiboData,
    rule: AlertRule,
    stats: AlertRecord['stats']
  ): boolean {
    const threshold = rule.config.spreadThreshold || 1000;

    const publishTime = new Date(data.publishTime);
    const now = new Date();
    const hoursPassed = (now.getTime() - publishTime.getTime()) / 3600000;

    // 至少发布1小时才计算
    if (hoursPassed < 1) {
      return false;
    }

    const totalInteractions =
      data.likeCount + data.commentCount + data.repostCount;
    const interactionRate = totalInteractions / hoursPassed;

    stats.affectedCount = 1;
    stats.keywords = [`传播速度: ${Math.round(interactionRate)}/小时`];

    return interactionRate >= threshold;
  }

  /**
   * 创建预警记录
   */
  private createAlert(
    data: WebMediaData | WeiboData,
    dataSource: 'webmedia' | 'weibo',
    rule: AlertRule,
    stats: AlertRecord['stats']
  ): AlertRecord {
    return {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ruleId: rule.id,
      ruleName: rule.name,
      level: rule.level,
      type: rule.type,
      status: 'pending',
      triggeredAt: new Date().toISOString(),
      triggeredBy: {
        dataIds: [data.id],
        dataSource,
      },
      stats,
    };
  }

  /**
   * 快速检测（不依赖 AI）
   * 用于 WebSocket 实时推送
   */
  async quickCheck(
    data: WebMediaData | WeiboData,
    dataSource: 'webmedia' | 'weibo'
  ): Promise<{
    hasRisk: boolean;
    riskType: string[];
    needsAI: boolean;
  }> {
    const content = data.content || (data as WebMediaData).title || '';
    const riskType: string[] = [];
    let hasRisk = false;

    // 1. 检查敏感词
    const hasNegativeKeyword = this.negativeKeywords.some(keyword =>
      content.includes(keyword)
    );
    if (hasNegativeKeyword) {
      riskType.push('敏感词');
      hasRisk = true;
    }

    // 2. 检查传播速度
    const publishTime = new Date(data.publishTime);
    const now = new Date();
    const hoursPassed = (now.getTime() - publishTime.getTime()) / 3600000;
    
    if (hoursPassed >= 1 && hoursPassed < 24) {
      const totalInteractions =
        data.likeCount + data.commentCount + data.repostCount;
      const interactionRate = totalInteractions / hoursPassed;
      
      if (interactionRate > 500) {
        riskType.push('高速传播');
        hasRisk = true;
      }
    }

    // 3. 判断是否需要 AI 分析
    const needsAI =
      hasRisk &&
      !data.sentiment && // 没有情感分析结果
      this.aiLimiter.canCall(); // AI 额度允许

    return { hasRisk, riskType, needsAI };
  }

  /**
   * 获取 AI 调用剩余额度
   */
  getAIQuota(): { remaining: number; total: number } {
    return {
      remaining: this.aiLimiter.getRemaining(),
      total: 3,
    };
  }

  /**
   * 请求 AI 分析（需要记录调用）
   */
  async requestAIAnalysis(
    data: WebMediaData | WeiboData,
    dataSource: 'webmedia' | 'weibo'
  ): Promise<boolean> {
    if (!this.aiLimiter.canCall()) {
      console.warn('⚠️ AI 调用额度已用完，请稍后再试');
      return false;
    }

    this.aiLimiter.recordCall();
    
    // 调用 AI API
    try {
      const content = data.content || (data as WebMediaData).title || '';
      const response = await fetch('/api/ai/sentiment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          items: [{
            id: data.id,
            content,
            sourceType: dataSource,
          }]
        }),
      });

      if (response.ok) {
        const result = await response.json();
        
        // 从批量结果中取第一条
        if (!result.success || !result.results || result.results.length === 0) {
          console.error('❌ AI 分析返回格式错误');
          return false;
        }
        
        const analysisResult = result.results[0];
        
        // 更新数据库
        const table = dataSource === 'webmedia' ? db.webMedia : db.weibo;
        await table.update(data.id, {
          sentiment: analysisResult.sentiment,
          sentimentScore: analysisResult.score,
          aiKeywords: analysisResult.keywords,
        });

        console.log(`✅ AI 分析完成: ${result.sentiment} (${result.score})`);
        return true;
      }
    } catch (error) {
      console.error('❌ AI 分析失败:', error);
    }

    return false;
  }
}

// 导出单例
export const alertEngine = new AlertEngine();

