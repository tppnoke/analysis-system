/**
 * 预警详情抽屉
 */
'use client';

import { useState, useEffect } from 'react';
import {
  Drawer,
  Descriptions,
  Tag,
  Space,
  Button,
  Spin,
  Alert,
  List,
  Empty,
  Card,
  Input,
  Message,
  Divider,
} from '@arco-design/web-react';
import {
  IconClockCircle,
  IconCheckCircle,
  IconClose,
  IconRefresh,
} from '@arco-design/web-react/icon';
import { AlertRecord, db } from '@/lib/db';
import type { WebMediaData, WeiboData } from '@/types/data';

const TextArea = Input.TextArea;

interface AlertDetailDrawerProps {
  visible: boolean;
  alert: AlertRecord | null;
  onClose: () => void;
  onUpdate: () => void;
}

export default function AlertDetailDrawer({
  visible,
  alert,
  onClose,
  onUpdate,
}: AlertDetailDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [triggerData, setTriggerData] = useState<Array<WebMediaData | WeiboData>>([]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (visible && alert) {
      loadTriggerData();
      setNotes(alert.handlerNotes || '');
    }
  }, [visible, alert]);

  const loadTriggerData = async () => {
    if (!alert) return;

    setLoading(true);
    try {
      const dataIds = alert.triggeredBy.dataIds;
      const dataSource = alert.triggeredBy.dataSource;

      const data: Array<WebMediaData | WeiboData> = [];

      if (dataSource === 'webmedia' || dataSource === 'mixed') {
        const webmedia = await db.webMedia.bulkGet(dataIds);
        data.push(...webmedia.filter(Boolean) as WebMediaData[]);
      }

      if (dataSource === 'weibo' || dataSource === 'mixed') {
        const weibo = await db.weibo.bulkGet(dataIds);
        data.push(...weibo.filter(Boolean) as WeiboData[]);
      }

      setTriggerData(data);
    } catch (error) {
      console.error('加载触发数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAIAnalysis = async () => {
    if (!alert) return;

    setAiLoading(true);
    try {
      // 获取内容摘要
      const contentSummary = triggerData
        .map((d) => {
          const content = d.content || (d as WebMediaData).title || '';
          return content.slice(0, 100);
        })
        .join('\n---\n');

      const response = await fetch('/api/alerts/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alert,
          dataContents: contentSummary,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        
        // 更新预警记录
        await db.alerts.update(alert.id, {
          aiAnalysis: result.analysis,
        });

        Message.success('AI 分析完成');
        onUpdate();
      } else {
        Message.error('AI 分析失败');
      }
    } catch (error) {
      console.error('AI 分析失败:', error);
      Message.error('分析失败，请稍后重试');
    } finally {
      setAiLoading(false);
    }
  };

  const handleUpdateStatus = async (newStatus: AlertRecord['status']) => {
    if (!alert) return;

    try {
      await db.alerts.update(alert.id, {
        status: newStatus,
        handledAt: new Date().toISOString(),
        handlerNotes: notes,
      });

      Message.success('状态更新成功');
      onUpdate();
      onClose();
    } catch (error) {
      Message.error('更新失败');
    }
  };

  if (!alert) return null;

  const getLevelConfig = (level: AlertRecord['level']) => {
    const map = {
      critical: { color: 'red', text: '🚨 严重', icon: '🔴' },
      warning: { color: 'orange', text: '⚠️ 警告', icon: '🟠' },
      info: { color: 'blue', text: '💡 提示', icon: '🔵' },
    };
    return map[level];
  };

  const getStatusConfig = (status: AlertRecord['status']) => {
    const map = {
      pending: { color: 'red', text: '待处理', icon: <IconClockCircle /> },
      processing: { color: 'orange', text: '处理中', icon: <IconRefresh /> },
      resolved: { color: 'green', text: '已解决', icon: <IconCheckCircle /> },
      ignored: { color: 'gray', text: '已忽略', icon: <IconClose /> },
    };
    return map[status];
  };

  const getTypeText = (type: AlertRecord['type']) => {
    const map = {
      keyword: '🔍 关键词预警',
      sentiment: '😟 情感阈值预警',
      volume: '📈 舆情激增预警',
      spread: '🚀 传播速度预警',
    };
    return map[type];
  };

  const levelConfig = getLevelConfig(alert.level);
  const statusConfig = getStatusConfig(alert.status);

  return (
    <Drawer
      width={720}
      title={
        <Space>
          <span>{levelConfig.icon}</span>
          <span>{alert.ruleName}</span>
          <Tag color={statusConfig.color}>{statusConfig.text}</Tag>
        </Space>
      }
      visible={visible}
      onCancel={onClose}
      footer={
        <Space>
          {alert.status === 'pending' && (
            <>
              <Button onClick={() => handleUpdateStatus('processing')}>
                开始处理
              </Button>
              <Button onClick={() => handleUpdateStatus('ignored')}>
                忽略
              </Button>
            </>
          )}
          {alert.status === 'processing' && (
            <Button type="primary" onClick={() => handleUpdateStatus('resolved')}>
              标记已解决
            </Button>
          )}
          <Button onClick={onClose}>关闭</Button>
        </Space>
      }
    >
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        {/* 基本信息 */}
        <Card title="预警信息" bordered>
          <Descriptions
            column={2}
            data={[
              { label: '预警类型', value: getTypeText(alert.type) },
              { label: '预警级别', value: <Tag color={levelConfig.color}>{levelConfig.text}</Tag> },
              {
                label: '触发时间',
                value: new Date(alert.triggeredAt).toLocaleString('zh-CN'),
              },
              {
                label: '影响数据',
                value: `${alert.stats.affectedCount} 条`,
              },
              ...(alert.stats.negativeRate
                ? [{ label: '负面比例', value: `${alert.stats.negativeRate.toFixed(1)}%` }]
                : []),
              ...(alert.stats.avgSentimentScore
                ? [{ label: '平均情感分数', value: alert.stats.avgSentimentScore.toFixed(1) }]
                : []),
            ]}
          />
          
          {alert.stats.keywords && alert.stats.keywords.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{ marginBottom: 8, fontSize: 12, color: 'var(--color-text-3)' }}>
                触发关键词：
              </div>
              <Space wrap>
                {alert.stats.keywords.map((keyword, idx) => (
                  <Tag key={idx} color="red">
                    {keyword}
                  </Tag>
                ))}
              </Space>
            </div>
          )}
        </Card>

        {/* AI 分析结果 */}
        <Card
          title="AI 智能分析"
          bordered
          extra={
            !alert.aiAnalysis && (
              <Button
                type="primary"
                size="small"
                loading={aiLoading}
                onClick={handleAIAnalysis}
              >
                启动 AI 分析
              </Button>
            )
          }
        >
          {alert.aiAnalysis ? (
            <Space direction="vertical" size="medium" style={{ width: '100%' }}>
              <div>
                <div style={{ marginBottom: 8, fontWeight: 500 }}>预警原因分析：</div>
                <Alert type="info" content={alert.aiAnalysis.reason} />
              </div>

              <div>
                <div style={{ marginBottom: 8, fontWeight: 500 }}>风险等级评估：</div>
                <Tag
                  color={
                    alert.aiAnalysis.riskLevel === 'high'
                      ? 'red'
                      : alert.aiAnalysis.riskLevel === 'medium'
                      ? 'orange'
                      : 'blue'
                  }
                >
                  {alert.aiAnalysis.riskLevel === 'high'
                    ? '高风险'
                    : alert.aiAnalysis.riskLevel === 'medium'
                    ? '中风险'
                    : '低风险'}
                </Tag>
              </div>

              {alert.aiAnalysis.suggestions.length > 0 && (
                <div>
                  <div style={{ marginBottom: 8, fontWeight: 500 }}>应对建议：</div>
                  <List
                    size="small"
                    dataSource={alert.aiAnalysis.suggestions}
                    render={(item, index) => (
                      <List.Item key={index}>
                        <Space>
                          <span style={{ color: 'var(--color-primary)' }}>
                            {index + 1}.
                          </span>
                          <span>{item}</span>
                        </Space>
                      </List.Item>
                    )}
                  />
                </div>
              )}
            </Space>
          ) : (
            <Empty description="暂无 AI 分析，点击按钮启动分析" />
          )}
        </Card>

        {/* 触发数据列表 */}
        <Card title={`触发数据（${triggerData.length} 条）`} bordered>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 24 }}>
              <Spin />
            </div>
          ) : triggerData.length > 0 ? (
            <List
              dataSource={triggerData}
              render={(item) => {
                const isWebMedia = 'title' in item;
                return (
                  <List.Item key={item.id}>
                    <List.Item.Meta
                      title={
                        <Space>
                          <Tag size="small">{isWebMedia ? '网媒' : '微博'}</Tag>
                          <span>
                            {item.title}
                          </span>
                          {item.sentiment && (
                            <Tag
                              size="small"
                              color={
                                item.sentiment === 'negative'
                                  ? 'red'
                                  : item.sentiment === 'positive'
                                  ? 'green'
                                  : 'gray'
                              }
                            >
                              {item.sentiment === 'negative'
                                ? '负面'
                                : item.sentiment === 'positive'
                                ? '正面'
                                : '中性'}
                              {item.sentimentScore && ` ${item.sentimentScore}`}
                            </Tag>
                          )}
                        </Space>
                      }
                      description={
                        <div style={{ fontSize: 12, color: 'var(--color-text-3)' }}>
                          {item.content.slice(0, 80)}...
                        </div>
                      }
                    />
                  </List.Item>
                );
              }}
            />
          ) : (
            <Empty description="无触发数据" />
          )}
        </Card>

        {/* 处理备注 */}
        <Card title="处理备注" bordered>
          <TextArea
            placeholder="记录处理过程和备注..."
            value={notes}
            onChange={setNotes}
            rows={4}
          />
        </Card>
      </Space>
    </Drawer>
  );
}

