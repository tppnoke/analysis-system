/**
 * 通义千问 API 客户端
 * 使用 OpenAI 兼容接口
 */

const QWEN_API_BASE = "https://dashscope.aliyuncs.com/compatible-mode/v1";
const QWEN_API_KEY = process.env.QWEN_API_KEY || "";
const QWEN_MODEL = "qwen-coder-plus"; // 使用用户指定的模型

interface QwenMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface QwenChatRequest {
  model: string;
  messages: QwenMessage[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
}

interface QwenChatResponse {
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * 调用通义千问 Chat API
 */
export async function callQwen(
  messages: QwenMessage[],
  options?: {
    temperature?: number;
    maxTokens?: number;
  }
): Promise<string> {
  const response = await fetch(`${QWEN_API_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${QWEN_API_KEY}`,
    },
    body: JSON.stringify({
      model: QWEN_MODEL,
      messages,
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 1500,
    } as QwenChatRequest),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`通义千问 API 调用失败: ${response.status} - ${error}`);
  }

  const data = (await response.json()) as QwenChatResponse;
  return data.choices[0]?.message?.content || "";
}

/**
 * 情感分析
 */
export interface SentimentAnalysisResult {
  sentiment: "positive" | "neutral" | "negative";
  score: number; // 0-100
  confidence: number; // 0-1
  reason: string;
  keywords: string[];
}

export async function analyzeSentiment(
  content: string,
  sourceType: "webmedia" | "weibo"
): Promise<SentimentAnalysisResult> {
  const sourceDesc = sourceType === "webmedia" ? "网络媒体报道" : "微博用户内容";
  
  const systemPrompt = `你是一个专业的舆情分析专家，擅长分析中文文本的情感倾向。
请分析文本的情感，注意：
- 网络媒体报道：关注客观性、倾向性、报道角度
- 微博用户内容：关注情绪化表达、用户情感态度

返回严格的 JSON 格式，不要有任何其他文字：
{
  "sentiment": "positive|neutral|negative",
  "score": 0-100之间的整数（情感强度）,
  "confidence": 0-1之间的小数（置信度）,
  "reason": "简短的判断理由（不超过50字）",
  "keywords": ["关键词1", "关键词2", "关键词3"]（3-5个情感相关的关键词）
}`;

  const userPrompt = `请分析以下${sourceDesc}的情感倾向：

${content}

请返回JSON格式的分析结果。`;

  try {
    const response = await callQwen(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { temperature: 0.3, maxTokens: 500 }
    );

    // 尝试提取 JSON
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("AI 返回格式错误");
    }

    const result = JSON.parse(jsonMatch[0]) as SentimentAnalysisResult;
    
    // 验证结果
    if (!["positive", "neutral", "negative"].includes(result.sentiment)) {
      throw new Error("情感标签无效");
    }
    
    return result;
  } catch (error) {
    console.error("情感分析失败:", error);
    // 返回默认值
    return {
      sentiment: "neutral",
      score: 50,
      confidence: 0.5,
      reason: "分析失败，使用默认值",
      keywords: [],
    };
  }
}

/**
 * 批量情感分析
 */
export async function analyzeSentimentBatch(
  items: Array<{ id: string; content: string; sourceType: "webmedia" | "weibo" }>,
  onProgress?: (current: number, total: number) => void
): Promise<Map<string, SentimentAnalysisResult>> {
  const results = new Map<string, SentimentAnalysisResult>();
  
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      const result = await analyzeSentiment(item.content, item.sourceType);
      results.set(item.id, result);
      
      if (onProgress) {
        onProgress(i + 1, items.length);
      }
      
      // 避免请求过快，稍微延迟
      if (i < items.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    } catch (error) {
      console.error(`分析失败 [${item.id}]:`, error);
      // 失败的项使用默认值
      results.set(item.id, {
        sentiment: "neutral",
        score: 50,
        confidence: 0,
        reason: "分析失败",
        keywords: [],
      });
    }
  }
  
  return results;
}

/**
 * 关键词提取结果
 */
export interface KeywordExtractionResult {
  id: string;
  keywords: Array<{ word: string; weight: number }>;
}

/**
 * 单条关键词提取
 */
export async function extractKeywords(
  content: string,
  sourceType: "webmedia" | "weibo",
  count: number = 8
): Promise<Array<{ word: string; weight: number }>> {
  const sourceDesc = sourceType === "webmedia" ? "网络媒体报道" : "微博用户内容";
  
  const systemPrompt = `你是一个关键词提取专家。请从${sourceDesc}中提取最重要的关键词。

要求：
1. 提取名词、专有名词、热点话题词
2. ${sourceType === "webmedia" ? "关注媒体报道的焦点" : "关注用户讨论的热点"}
3. 按重要性给出权重（1-10分）
4. 返回 JSON 数组格式：[{"word": "关键词1", "weight": 9}, ...]`;

  const userPrompt = `请从以下${sourceDesc}中提取 ${count} 个最重要的关键词：

${content}

返回 JSON 格式的关键词数组。`;

  try {
    const response = await callQwen(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { temperature: 0.3, maxTokens: 400 }
    );

    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return [];
    }

    const keywords = JSON.parse(jsonMatch[0]) as Array<{ word: string; weight: number }>;
    return keywords.slice(0, count);
  } catch (error) {
    console.error("关键词提取失败:", error);
    return [];
  }
}

/**
 * 批量关键词提取
 */
export async function extractKeywordsBatch(
  items: Array<{ id: string; content: string; sourceType: "webmedia" | "weibo" }>,
  onProgress?: (current: number, total: number) => void
): Promise<Map<string, Array<{ word: string; weight: number }>>> {
  const results = new Map<string, Array<{ word: string; weight: number }>>();
  
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      const keywords = await extractKeywords(item.content, item.sourceType);
      results.set(item.id, keywords);
      
      if (onProgress) {
        onProgress(i + 1, items.length);
      }
      
      // 避免请求过快
      if (i < items.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    } catch (error) {
      console.error(`关键词提取失败 [${item.id}]:`, error);
      results.set(item.id, []);
    }
  }
  
  return results;
}

/**
 * 内容摘要结果
 */
export interface SummaryResult {
  id: string;
  summary: string;
  keyPoints: string[];
}

/**
 * 单条内容摘要生成
 */
export async function generateSummary(
  content: string,
  sourceType: "webmedia" | "weibo",
  maxLength: number = 100
): Promise<{ summary: string; keyPoints: string[] }> {
  const sourceDesc = sourceType === "webmedia" ? "网络媒体报道" : "微博用户观点";
  
  const systemPrompt = `你是一个内容摘要专家。请为${sourceDesc}生成简洁准确的摘要。

要求：
1. 摘要长度控制在 ${maxLength} 字以内
2. ${sourceType === "webmedia" ? "提取新闻要点" : "提取用户核心观点"}
3. 保持客观中立
4. 提取 3-5 个关键要点

返回 JSON 格式：
{
  "summary": "摘要内容",
  "keyPoints": ["要点1", "要点2", "要点3"]
}`;

  const userPrompt = `请为以下${sourceDesc}生成摘要：

${content}`;

  try {
    const response = await callQwen(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { temperature: 0.5, maxTokens: 600 }
    );

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return {
        summary: content.slice(0, maxLength) + "...",
        keyPoints: [],
      };
    }

    const result = JSON.parse(jsonMatch[0]) as { summary: string; keyPoints: string[] };
    return result;
  } catch (error) {
    console.error("摘要生成失败:", error);
    return {
      summary: content.slice(0, maxLength) + "...",
      keyPoints: [],
    };
  }
}

/**
 * 批量摘要生成
 */
export async function generateSummaryBatch(
  items: Array<{ id: string; content: string; sourceType: "webmedia" | "weibo" }>,
  maxLength: number = 100,
  onProgress?: (current: number, total: number) => void
): Promise<Map<string, { summary: string; keyPoints: string[] }>> {
  const results = new Map<string, { summary: string; keyPoints: string[] }>();
  
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      const result = await generateSummary(item.content, item.sourceType, maxLength);
      results.set(item.id, result);
      
      if (onProgress) {
        onProgress(i + 1, items.length);
      }
      
      // 避免请求过快
      if (i < items.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    } catch (error) {
      console.error(`摘要生成失败 [${item.id}]:`, error);
      results.set(item.id, {
        summary: item.content.slice(0, maxLength) + "...",
        keyPoints: [],
      });
    }
  }
  
  return results;
}

/**
 * 智能合并摘要
 */
export async function mergeSummaries(
  summaries: string[],
  maxLength: number = 200
): Promise<string> {
  if (summaries.length === 0) return "";
  if (summaries.length === 1) return summaries[0];

  const systemPrompt = `你是一个内容整合专家。请将多条摘要智能合并为一条综合摘要。

要求：
1. 提取共同主题和关键信息
2. 去除重复内容
3. 保持逻辑连贯
4. 长度控制在 ${maxLength} 字以内`;

  const userPrompt = `请将以下 ${summaries.length} 条摘要合并：

${summaries.map((s, i) => `${i + 1}. ${s}`).join("\n")}

请返回合并后的综合摘要。`;

  try {
    const response = await callQwen(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { temperature: 0.6, maxTokens: 800 }
    );

    return response.trim();
  } catch (error) {
    console.error("摘要合并失败:", error);
    return summaries.join("；");
  }
}

/**
 * 话题识别结果
 */
export interface TopicClassificationResult {
  id: string;
  category: string; // 投诉/建议/咨询/表扬/中性报道
  topic: string; // 主题
  tags: string[]; // 标签
  confidence: number; // 置信度
}

/**
 * 单条话题识别
 */
export async function classifyTopic(
  content: string,
  sourceType: "webmedia" | "weibo"
): Promise<Omit<TopicClassificationResult, "id">> {
  const sourceDesc = sourceType === "webmedia" ? "网络媒体报道" : "微博用户内容";
  
  const systemPrompt = `你是一个舆情分类专家。请对${sourceDesc}进行分类和话题识别。

分类标准：
- 投诉：用户投诉、抱怨、不满
- 建议：提出建议、改进意见
- 咨询：询问问题、寻求帮助
- 表扬：赞美、表扬、感谢
- 中性报道：${sourceType === "webmedia" ? "客观报道" : "中性陈述"}

返回 JSON 格式：
{
  "category": "投诉|建议|咨询|表扬|中性报道",
  "topic": "主要话题（简短描述）",
  "tags": ["标签1", "标签2", "标签3"],
  "confidence": 0.0-1.0（置信度）
}`;

  const userPrompt = `请对以下${sourceDesc}进行分类：

${content}`;

  try {
    const response = await callQwen(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { temperature: 0.3, maxTokens: 400 }
    );

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return {
        category: "中性报道",
        topic: "未识别",
        tags: [],
        confidence: 0,
      };
    }

    const result = JSON.parse(jsonMatch[0]) as Omit<TopicClassificationResult, "id">;
    return result;
  } catch (error) {
    console.error("话题识别失败:", error);
    return {
      category: "中性报道",
      topic: "未识别",
      tags: [],
      confidence: 0,
    };
  }
}

/**
 * 批量话题识别
 */
export async function classifyTopicBatch(
  items: Array<{ id: string; content: string; sourceType: "webmedia" | "weibo" }>,
  onProgress?: (current: number, total: number) => void
): Promise<Map<string, Omit<TopicClassificationResult, "id">>> {
  const results = new Map<string, Omit<TopicClassificationResult, "id">>();
  
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      const result = await classifyTopic(item.content, item.sourceType);
      results.set(item.id, result);
      
      if (onProgress) {
        onProgress(i + 1, items.length);
      }
      
      // 避免请求过快
      if (i < items.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    } catch (error) {
      console.error(`话题识别失败 [${item.id}]:`, error);
      results.set(item.id, {
        category: "中性报道",
        topic: "未识别",
        tags: [],
        confidence: 0,
      });
    }
  }
  
  return results;
}

