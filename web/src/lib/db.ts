import Dexie, { Table } from "dexie";
import type { WebMediaData, WeiboData } from "@/types/data";

// 预警规则类型
export interface AlertRule {
  id: string;
  name: string;
  type: 'keyword' | 'sentiment' | 'volume' | 'spread';
  status: 'active' | 'inactive';
  config: {
    // 关键词预警
    keywords?: string[];
    keywordMatchType?: 'any' | 'all';
    
    // 情感阈值预警
    sentimentThreshold?: number;
    sentimentCount?: number;
    sentimentTimeWindow?: number; // 分钟
    
    // 舆情量激增预警
    volumeThreshold?: number;
    volumeTimeWindow?: number;
    
    // 传播速度预警
    spreadThreshold?: number;
  };
  level: 'critical' | 'warning' | 'info';
  notifyMethods: Array<'toast' | 'modal' | 'email'>;
  description?: string; // 规则描述说明
  createdAt: string;
  updatedAt: string;
}

// 预警记录类型
export interface AlertRecord {
  id: string;
  ruleId: string;
  ruleName: string;
  level: 'critical' | 'warning' | 'info';
  type: 'keyword' | 'sentiment' | 'volume' | 'spread';
  status: 'pending' | 'processing' | 'resolved' | 'ignored';
  
  triggeredAt: string;
  triggeredBy: {
    dataIds: string[];
    dataSource: 'webmedia' | 'weibo' | 'mixed';
  };
  
  stats: {
    affectedCount: number;
    negativeRate?: number;
    avgSentimentScore?: number;
    keywords?: string[];
  };
  
  aiAnalysis?: {
    reason: string;
    suggestions: string[];
    riskLevel: 'high' | 'medium' | 'low';
    analyzedAt: string;
  };
  
  handledBy?: string;
  handledAt?: string;
  handlerNotes?: string;
}

export class SentimentDatabase extends Dexie {
  webMedia!: Table<WebMediaData, string>;
  weibo!: Table<WeiboData, string>;
  alertRules!: Table<AlertRule, string>;
  alerts!: Table<AlertRecord, string>;

  constructor() {
    super("sentiment-db");
    
    // 版本1：原有表
    this.version(1).stores({
      webMedia: "id, source, publishTime, category, sentiment",
      weibo: "id, userId, publishTime, topicTags, sentiment",
    });
    
    // 版本2：添加预警相关表
    this.version(2).stores({
      webMedia: "id, source, publishTime, category, sentiment",
      weibo: "id, userId, publishTime, topicTags, sentiment",
      alertRules: "id, type, status, createdAt",
      alerts: "id, ruleId, level, status, triggeredAt, type, [ruleId+triggeredAt]",
    });
  }
}

export const db = new SentimentDatabase();


