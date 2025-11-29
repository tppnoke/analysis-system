export interface BaseRow {
  id: string;
  title: string;
  content: string;
  source: string;
  author: string;
  publishTime: string;
  url: string;
  viewCount: number;
  repostCount: number;
  mediaType: string;
  userName: string;
  likeCount: number;
  commentCount: number;
  topicTags: string;
  location: string;
};
// export interface WebMediaData extends BaseRow {
//   shareCount: number;
//   category: string;
//   keywords: string;
//   sentiment?: "positive" | "neutral" | "negative";
//   sentimentScore?: number;
//   aiKeywords?: string[];
//   aiSummary?: string;
//   aiCategory?: string;
//   isWarning?: boolean;
//   warningLevel?: "high" | "medium" | "low";
// }

// export interface WeiboData extends BaseRow {
//   isVerified: boolean;
//   userFollowers: number;
//   sentiment?: "positive" | "neutral" | "negative";
//   sentimentScore?: number;
//   aiKeywords?: string[];
//   aiSummary?: string;
//   aiCategory?: string;
//   isWarning?: boolean;
//   warningLevel?: "high" | "medium" | "low";
// }

export interface WebMediaData extends BaseRow {
  // 情感分析
  sentiment?: "positive" | "neutral" | "negative";
  sentimentScore?: number;
  
  // 关键词提取（简单格式，兼容旧版）
  aiKeywords?: string[];
  
  // 关键词提取（带权重）
  keywordsWithWeight?: Array<{ word: string; weight: number }>;
  
  // 内容摘要
  aiSummary?: string;
  summaryKeyPoints?: string[]; // 摘要关键要点
  
  // 话题识别
  aiCategory?: string; // 话题分类（投诉/建议/咨询/表扬/中性报道）
  aiTopic?: string; // 主要话题
  aiTags?: string[]; // 话题标签
  topicConfidence?: number; // 话题识别置信度
  
  // 预警
  isWarning?: boolean;
  warningLevel?: "high" | "medium" | "low";
}

export interface WeiboData extends BaseRow {
  // 情感分析
  sentiment?: "positive" | "neutral" | "negative";
  sentimentScore?: number;
  
  // 关键词提取（简单格式，兼容旧版）
  aiKeywords?: string[];
  
  // 关键词提取（带权重）
  keywordsWithWeight?: Array<{ word: string; weight: number }>;
  
  // 内容摘要
  aiSummary?: string;
  summaryKeyPoints?: string[]; // 摘要关键要点
  
  // 话题识别
  aiCategory?: string; // 话题分类（投诉/建议/咨询/表扬/中性报道）
  aiTopic?: string; // 主要话题
  aiTags?: string[]; // 话题标签
  topicConfidence?: number; // 话题识别置信度
  
  // 预警
  isWarning?: boolean;
  warningLevel?: "high" | "medium" | "low";
}

export type SentimentData = WebMediaData | WeiboData;


