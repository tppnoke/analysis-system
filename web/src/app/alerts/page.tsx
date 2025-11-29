'use client';

import { useEffect, useState } from 'react';
import {
  Card,
  Tabs,
  Statistic,
  Space,
  Table,
  Tag,
  Button,
  Input,
  Select,
  DatePicker,
  Empty,
  Message,
  Modal,
  Spin,
} from '@arco-design/web-react';
import {
  IconClockCircle,
  IconCheckCircle,
  IconClose,
  IconRefresh,
  IconSearch,
  IconNotification,
} from '@arco-design/web-react/icon';
import { db, AlertRecord } from '@/lib/db';
import AlertRuleTable from '@/components/alerts/AlertRuleTable';
import AlertDetailDrawer from '@/components/alerts/AlertDetailDrawer';

const TabPane = Tabs.TabPane;
const RangePicker = DatePicker.RangePicker;

export default function AlertsPage() {
  const [activeTab, setActiveTab] = useState('list');
  const [alertStatus, setAlertStatus] = useState<AlertRecord['status'] | 'all'>('pending');
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState<AlertRecord | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  
  // 统计数据
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    processing: 0,
    resolved: 0,
    todayCount: 0,
  });

  // 筛选条件
  const [filters, setFilters] = useState({
    level: 'all' as 'all' | 'critical' | 'warning' | 'info',
    type: 'all' as 'all' | 'keyword' | 'sentiment' | 'volume' | 'spread',
    keyword: '',
    dateRange: [] as string[],
  });

  const loadAlerts = async () => {
    setLoading(true);
    try {
      let query = db.alerts.orderBy('triggeredAt').reverse();
      const allAlerts = await query.toArray();

      // 应用筛选
      let filtered = allAlerts;

      if (alertStatus !== 'all') {
        filtered = filtered.filter(a => a.status === alertStatus);
      }

      if (filters.level !== 'all') {
        filtered = filtered.filter(a => a.level === filters.level);
      }

      if (filters.type !== 'all') {
        filtered = filtered.filter(a => a.type === filters.type);
      }

      if (filters.keyword) {
        filtered = filtered.filter(a =>
          a.ruleName.includes(filters.keyword) ||
          a.stats.keywords?.some(k => k.includes(filters.keyword))
        );
      }

      if (filters.dateRange.length === 2) {
        const [start, end] = filters.dateRange;
        filtered = filtered.filter(a => {
          const time = a.triggeredAt;
          return time >= start && time <= end;
        });
      }

      setAlerts(filtered);

      // 更新统计
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = today.toISOString();

      setStats({
        total: allAlerts.length,
        pending: allAlerts.filter(a => a.status === 'pending').length,
        processing: allAlerts.filter(a => a.status === 'processing').length,
        resolved: allAlerts.filter(a => a.status === 'resolved').length,
        todayCount: allAlerts.filter(a => a.triggeredAt >= todayStr).length,
      });
    } catch (error) {
      console.error('加载预警数据失败:', error);
      Message.error('加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [alertStatus, filters]);

  const handleViewDetail = (alert: AlertRecord) => {
    setSelectedAlert(alert);
    setDrawerVisible(true);
  };

  const handleHistoryAnalysis = async () => {
    if (alerts.length === 0) {
      Message.warning('暂无预警数据可分析');
      return;
    }

    Modal.info({
      title: '🤖 AI 历史分析',
      content: (
        <div style={{ textAlign: 'center', padding: 24 }}>
          <Spin />
          <div style={{ marginTop: 12 }}>正在分析历史预警数据...</div>
        </div>
      ),
    });

    try {
      const response = await fetch('/api/alerts/history-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alerts: alerts.slice(0, 100), // 最多分析100条
          timeRange: filters.dateRange.length === 2 
            ? `${filters.dateRange[0]} 至 ${filters.dateRange[1]}`
            : '全部时间',
        }),
      });

      if (response.ok) {
        const result = await response.json();
        
        Modal.success({
          title: '📊 历史预警分析报告',
          style: { width: 700 },
          content: (
            <div>
              <Card style={{ marginBottom: 12 }}>
                <Space size="large" style={{ width: '100%', justifyContent: 'space-around' }}>
                  <Statistic title="总预警数" value={result.stats.total} />
                  <Statistic 
                    title="严重预警" 
                    value={result.stats.criticalCount}
                  />
                  <Statistic 
                    title="解决率" 
                    value={result.stats.resolveRate}
                    suffix="%"
                  />
                </Space>
              </Card>

              <div style={{ marginBottom: 12 }}>
                <h4 style={{ marginBottom: 8 }}>整体情况：</h4>
                <p style={{ color: 'var(--color-text-2)' }}>
                  {result.analysis.summary}
                </p>
              </div>

              {result.analysis.trends.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <h4 style={{ marginBottom: 8 }}>趋势发现：</h4>
                  <ul>
                    {result.analysis.trends.map((trend: string, idx: number) => (
                      <li key={idx}>{trend}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.analysis.recommendations.length > 0 && (
                <div>
                  <h4 style={{ marginBottom: 8 }}>改进建议：</h4>
                  <ul>
                    {result.analysis.recommendations.map((rec: string, idx: number) => (
                      <li key={idx} style={{ color: 'rgb(var(--primary-6))' }}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ),
        });
      } else {
        Message.error('分析失败');
      }
    } catch (error) {
      console.error('历史分析失败:', error);
      Message.error('分析失败，请稍后重试');
    }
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

  const getLevelTag = (level: AlertRecord['level']) => {
    const config = {
      critical: { color: 'red', text: '🚨 严重' },
      warning: { color: 'orange', text: '⚠️ 警告' },
      info: { color: 'blue', text: '💡 提示' },
    };
    return <Tag color={config[level].color}>{config[level].text}</Tag>;
  };

  const getTypeText = (type: AlertRecord['type']) => {
    const map = {
      keyword: '关键词',
      sentiment: '情感阈值',
      volume: '舆情激增',
      spread: '传播速度',
    };
    return map[type];
  };

  const columns = [
    {
      title: '预警级别',
      dataIndex: 'level',
      width: 120,
      render: (level: AlertRecord['level']) => getLevelTag(level),
    },
    {
      title: '规则名称',
      dataIndex: 'ruleName',
      width: 200,
      render: (name: string, record: AlertRecord) => (
        <div>
          <div style={{ fontWeight: 500 }}>{name}</div>
          <div style={{ fontSize: 12, color: 'var(--color-text-3)' }}>
            {getTypeText(record.type)}
          </div>
        </div>
      ),
    },
    {
      title: '触发信息',
      dataIndex: 'stats',
      render: (stats: AlertRecord['stats']) => (
        <div style={{ fontSize: 12 }}>
          <div>影响：{stats.affectedCount} 条数据</div>
          {stats.keywords && stats.keywords.length > 0 && (
            <div style={{ marginTop: 4 }}>
              <Space size={4}>
                {stats.keywords.slice(0, 3).map((keyword) => (
                  <Tag key={keyword} size="small" color="red">
                    {keyword}
                  </Tag>
                ))}
              </Space>
            </div>
          )}
        </div>
      ),
    },
    {
      title: '触发时间',
      dataIndex: 'triggeredAt',
      width: 160,
      render: (time: string) => new Date(time).toLocaleString('zh-CN'),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: AlertRecord['status']) => {
        const config = getStatusConfig(status);
        return <Tag color={config.color}>{config.text}</Tag>;
      },
    },
    {
      title: 'AI 分析',
      dataIndex: 'aiAnalysis',
      width: 100,
      render: (analysis: AlertRecord['aiAnalysis']) => (
        <Tag color={analysis ? 'green' : 'gray'}>
          {analysis ? '已分析' : '未分析'}
        </Tag>
      ),
    },
    {
      title: '操作',
      width: 100,
      render: (_: any, record: AlertRecord) => (
        <Button type="text" size="small" onClick={() => handleViewDetail(record)}>
          查看详情
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 flex items-center gap-2">
          <IconNotification className="text-blue-600" />
          智能预警配置与管理
        </h1>
        <p className="text-slate-500 text-sm mt-1 ml-8">
          实时监控舆情风险，自动触发预警通知
        </p>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <Card className="glass-card">
          <Statistic
            title="总预警数"
            value={stats.total}
            groupSeparator
          />
        </Card>
        <Card className="glass-card border-l-4 border-l-red-500">
          <Statistic
            title="待处理"
            value={stats.pending}
          />
        </Card>
        <Card className="glass-card border-l-4 border-l-orange-500">
          <Statistic
            title="处理中"
            value={stats.processing}
          />
        </Card>
        <Card className="glass-card border-l-4 border-l-green-500">
          <Statistic
            title="已解决"
            value={stats.resolved}
          />
        </Card>
        <Card className="glass-card">
          <Statistic
            title="今日触发"
            value={stats.todayCount}
          />
        </Card>
      </div>

      {/* 主内容 */}
      <Card className="glass-card">
        <Tabs activeTab={activeTab} onChange={setActiveTab}>
          <TabPane key="list" title="预警列表">
            {/* 筛选器 */}
            <div style={{ marginBottom: 16 }}>
              <Space wrap>
                <Select
                  placeholder="预警级别"
                  style={{ width: 140 }}
                  value={filters.level}
                  onChange={(value) => setFilters({ ...filters, level: value })}
                >
                  <Select.Option value="all">全部级别</Select.Option>
                  <Select.Option value="critical">严重</Select.Option>
                  <Select.Option value="warning">警告</Select.Option>
                  <Select.Option value="info">提示</Select.Option>
                </Select>

                <Select
                  placeholder="预警类型"
                  style={{ width: 140 }}
                  value={filters.type}
                  onChange={(value) => setFilters({ ...filters, type: value })}
                >
                  <Select.Option value="all">全部类型</Select.Option>
                  <Select.Option value="keyword">关键词</Select.Option>
                  <Select.Option value="sentiment">情感阈值</Select.Option>
                  <Select.Option value="volume">舆情激增</Select.Option>
                  <Select.Option value="spread">传播速度</Select.Option>
                </Select>

                <Input
                  style={{ width: 200 }}
                  placeholder="搜索关键词..."
                  prefix={<IconSearch />}
                  value={filters.keyword}
                  onChange={(value) => setFilters({ ...filters, keyword: value })}
                  allowClear
                />

                <RangePicker
                  style={{ width: 260 }}
                  showTime
                  onChange={(dateStrings) =>
                    setFilters({ ...filters, dateRange: dateStrings || [] })
                  }
                />

                <Button className="border-slate-200 text-slate-600 hover:text-blue-600 hover:bg-slate-50 hover:border-blue-300" onClick={() => setFilters({
                  level: 'all',
                  type: 'all',
                  keyword: '',
                  dateRange: [],
                })}>
                  重置
                </Button>

                <Button type="primary" onClick={handleHistoryAnalysis}>
                  🤖 AI 历史分析
                </Button>
              </Space>
            </div>

            {/* 状态标签页 */}
            <Tabs
              type="rounded"
              activeTab={alertStatus}
              onChange={(key) => setAlertStatus(key as AlertRecord['status'] | 'all')}
              style={{ marginBottom: 16 }}
            >
              <TabPane key="pending" title={`待处理 (${stats.pending})`} />
              <TabPane key="processing" title={`处理中 (${stats.processing})`} />
              <TabPane key="resolved" title={`已解决 (${stats.resolved})`} />
              <TabPane key="all" title="全部" />
            </Tabs>

            {/* 预警表格 */}
            <Table
              columns={columns}
              data={alerts}
              loading={loading}
              rowKey="id"
              pagination={{
                pageSize: 20,
                showTotal: true,
              }}
              stripe
              border={{ wrapper: true, cell: true }}
            />
          </TabPane>

          <TabPane key="rules" title="规则配置">
            <AlertRuleTable />
          </TabPane>
        </Tabs>
      </Card>

      {/* 预警详情抽屉 */}
      <AlertDetailDrawer
        visible={drawerVisible}
        alert={selectedAlert}
        onClose={() => setDrawerVisible(false)}
        onUpdate={() => {
          loadAlerts();
          if (selectedAlert) {
            db.alerts.get(selectedAlert.id).then(updated => {
              if (updated) setSelectedAlert(updated);
            });
          }
        }}
      />
    </div>
  );
}


