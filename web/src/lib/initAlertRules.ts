/**
 * 初始化默认预警规则
 */
import { db, AlertRule } from './db';

const defaultRules: Omit<AlertRule, 'id' | 'createdAt' | 'updatedAt'>[] = [
  // 关键词预警规则（3条）
  {
    name: '严重负面关键词预警',
    type: 'keyword',
    status: 'active',
    level: 'critical',
    config: {
      keywords: [
        '投诉', '质量问题', '欺诈', '退款', '维权', '曝光', '虚假', '骗子',
        '造假', '黑心', '坑人', '诈骗', '恶意', '欺骗', '失信', '违规',
        '劣质', '假货', '翻车', '踩雷', '血亏', '割韭菜', '坑爹', '无良'
      ],
      keywordMatchType: 'any',
    },
    notifyMethods: ['toast', 'modal'],
    description: '监控严重负面关键词，如投诉、欺诈、质量问题等，立即触发严重预警',
  },
  {
    name: '品牌声誉监控',
    type: 'keyword',
    status: 'active',
    level: 'warning',
    config: {
      keywords: [
        '服务差', '态度恶劣', '不专业', '敷衍', '推诿', '不负责',
        '失望', '后悔', '坑', '不推荐', '差评', '垃圾'
      ],
      keywordMatchType: 'any',
    },
    notifyMethods: ['toast'],
    description: '监控品牌声誉相关负面词汇，包括服务态度、用户体验等方面',
  },
  {
    name: '竞品提及监控',
    type: 'keyword',
    status: 'inactive',
    level: 'info',
    config: {
      keywords: ['竞品A', '竞品B', '对手', '同类产品', '其他品牌'],
      keywordMatchType: 'any',
    },
    notifyMethods: ['toast'],
    description: '监控竞品提及情况，了解市场对比和用户选择（默认关闭，可按需开启）',
  },
  
  // 情感预警规则（3条）
  {
    name: '严重负面情感爆发',
    type: 'sentiment',
    status: 'active',
    level: 'critical',
    config: {
      sentimentThreshold: 75,
      sentimentCount: 3,
      sentimentTimeWindow: 30,
    },
    notifyMethods: ['toast', 'modal'],
    description: '30分钟内出现3条及以上高强度负面情感（≥75分），预警可能的舆情危机',
  },
  {
    name: '中度负面情感预警',
    type: 'sentiment',
    status: 'active',
    level: 'warning',
    config: {
      sentimentThreshold: 65,
      sentimentCount: 5,
      sentimentTimeWindow: 60,
    },
    notifyMethods: ['toast'],
    description: '1小时内累计5条中度负面情感（≥65分），建议关注并采取应对措施',
  },
  {
    name: '负面情感趋势提示',
    type: 'sentiment',
    status: 'active',
    level: 'info',
    config: {
      sentimentThreshold: 60,
      sentimentCount: 8,
      sentimentTimeWindow: 120,
    },
    notifyMethods: ['toast'],
    description: '2小时内累计8条轻度负面情感（≥60分），注意舆情趋势变化',
  },
  
  // 舆情量激增规则（2条）
  {
    name: '舆情量异常激增',
    type: 'volume',
    status: 'active',
    level: 'warning',
    config: {
      volumeThreshold: 2.0,
      volumeTimeWindow: 60,
    },
    notifyMethods: ['toast'],
    description: '1小时内舆情量增长超过2倍，可能存在突发事件或热点话题',
  },
  {
    name: '舆情量剧烈爆发',
    type: 'volume',
    status: 'active',
    level: 'critical',
    config: {
      volumeThreshold: 3.0,
      volumeTimeWindow: 30,
    },
    notifyMethods: ['toast', 'modal'],
    description: '30分钟内舆情量激增3倍以上，存在重大舆情风险，需立即处理',
  },
  
  // 传播速度规则（2条）
  {
    name: '病毒式传播监控',
    type: 'spread',
    status: 'active',
    level: 'warning',
    config: {
      spreadThreshold: 1000,
    },
    notifyMethods: ['toast'],
    description: '单条内容每小时互动量超过1000次，呈现病毒式传播趋势',
  },
  {
    name: '超高速传播预警',
    type: 'spread',
    status: 'active',
    level: 'critical',
    config: {
      spreadThreshold: 2000,
    },
    notifyMethods: ['toast', 'modal'],
    description: '单条内容每小时互动量超过2000次，极高传播速度，需密切关注',
  },
];

/**
 * 初始化预警规则（如果不存在）
 */
export async function initializeAlertRules(): Promise<void> {
  try {
    const existingRules = await db.alertRules.count();

    if (existingRules === 0) {
      console.log('🔧 初始化默认预警规则...');

      const now = new Date().toISOString();
      const rules: AlertRule[] = defaultRules.map((rule, index) => ({
        ...rule,
        id: `default_rule_${index + 1}`,
        createdAt: now,
        updatedAt: now,
      }));

      await db.alertRules.bulkAdd(rules);

      // 统计规则类型
      const typeCount = {
        keyword: rules.filter(r => r.type === 'keyword').length,
        sentiment: rules.filter(r => r.type === 'sentiment').length,
        volume: rules.filter(r => r.type === 'volume').length,
        spread: rules.filter(r => r.type === 'spread').length,
      };

      console.log(`✅ 已创建 ${rules.length} 条默认预警规则：`);
      console.log(`   📝 关键词预警: ${typeCount.keyword} 条`);
      console.log(`   😟 情感预警: ${typeCount.sentiment} 条`);
      console.log(`   📈 舆情量预警: ${typeCount.volume} 条`);
      console.log(`   🚀 传播速度预警: ${typeCount.spread} 条`);
    } else {
      console.log(`ℹ️  已有 ${existingRules} 条预警规则，跳过初始化`);
    }
  } catch (error) {
    console.error('❌ 初始化预警规则失败:', error);
  }
}


