/**
 * 预警规则列表表格
 */
'use client';

import { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Switch,
  Popconfirm,
  Message,
  Badge,
} from '@arco-design/web-react';
import { IconEdit, IconDelete, IconPlus } from '@arco-design/web-react/icon';
import { AlertRule, db } from '@/lib/db';
import AlertRuleForm from './AlertRuleForm';

export default function AlertRuleTable() {
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | undefined>();

  const loadRules = async () => {
    setLoading(true);
    try {
      const data = await db.alertRules.orderBy('createdAt').reverse().toArray();
      setRules(data);
    } catch (error) {
      console.error('加载规则失败:', error);
      Message.error('加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRules();
  }, []);

  const handleToggleStatus = async (rule: AlertRule) => {
    try {
      const newStatus = rule.status === 'active' ? 'inactive' : 'active';
      await db.alertRules.update(rule.id, {
        status: newStatus,
        updatedAt: new Date().toISOString(),
      });
      Message.success(newStatus === 'active' ? '规则已启用' : '规则已禁用');
      loadRules();
    } catch (error) {
      Message.error('操作失败');
    }
  };

  const handleDelete = async (rule: AlertRule) => {
    try {
      await db.alertRules.delete(rule.id);
      Message.success('删除成功');
      loadRules();
    } catch (error) {
      Message.error('删除失败');
    }
  };

  const handleEdit = (rule: AlertRule) => {
    setEditingRule(rule);
    setFormVisible(true);
  };

  const handleCreate = () => {
    setEditingRule(undefined);
    setFormVisible(true);
  };

  const getRuleTypeText = (type: AlertRule['type']) => {
    const map = {
      keyword: '关键词',
      sentiment: '情感阈值',
      volume: '舆情激增',
      spread: '传播速度',
    };
    return map[type];
  };

  const getRuleTypeIcon = (type: AlertRule['type']) => {
    const map = {
      keyword: '🔍',
      sentiment: '😟',
      volume: '📈',
      spread: '🚀',
    };
    return map[type];
  };

  const getLevelTag = (level: AlertRule['level']) => {
    const config = {
      critical: { color: 'red', text: '严重' },
      warning: { color: 'orange', text: '警告' },
      info: { color: 'blue', text: '提示' },
    };
    return <Tag color={config[level].color}>{config[level].text}</Tag>;
  };

  const getConfigSummary = (rule: AlertRule) => {
    switch (rule.type) {
      case 'keyword':
        return `监控 ${rule.config.keywords?.length || 0} 个关键词`;
      case 'sentiment':
        return `阈值≥${rule.config.sentimentThreshold}，${rule.config.sentimentTimeWindow}分钟内≥${rule.config.sentimentCount}条`;
      case 'volume':
        return `增长≥${rule.config.volumeThreshold}倍（${rule.config.volumeTimeWindow}分钟）`;
      case 'spread':
        return `速度≥${rule.config.spreadThreshold}次/小时`;
      default:
        return '-';
    }
  };

  const columns = [
    {
      title: '规则名称',
      dataIndex: 'name',
      width: 200,
      render: (name: string, rule: AlertRule) => (
        <Space>
          <span>{getRuleTypeIcon(rule.type)}</span>
          <span style={{ fontWeight: 500 }}>{name}</span>
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      width: 100,
      render: (type: AlertRule['type']) => (
        <Tag>{getRuleTypeText(type)}</Tag>
      ),
    },
    {
      title: '配置详情',
      dataIndex: 'config',
      render: (_: any, rule: AlertRule) => (
        <span style={{ fontSize: 12, color: 'var(--color-text-3)' }}>
          {getConfigSummary(rule)}
        </span>
      ),
    },
    {
      title: '预警级别',
      dataIndex: 'level',
      width: 100,
      render: (level: AlertRule['level']) => getLevelTag(level),
    },
    {
      title: '通知方式',
      dataIndex: 'notifyMethods',
      width: 150,
      render: (methods: string[]) => (
        <Space size={4}>
          {methods.includes('toast') && <Tag size="small" color="blue">系统通知</Tag>}
          {methods.includes('email') && <Tag size="small" color="gray">邮件通知</Tag>}
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: string, rule: AlertRule) => (
        <Switch
          checked={status === 'active'}
          onChange={() => handleToggleStatus(rule)}
        />
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 160,
      render: (time: string) => new Date(time).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      width: 150,
      render: (_: any, rule: AlertRule) => (
        <Space>
          <Button
            type="text"
            size="small"
            icon={<IconEdit />}
            onClick={() => handleEdit(rule)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定删除此规则吗？"
            onOk={() => handleDelete(rule)}
          >
            <Button
              type="text"
              size="small"
              status="danger"
              icon={<IconDelete />}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
          <div>
            <span style={{ fontSize: 14, color: 'var(--color-text-2)' }}>
              共 {rules.length} 条规则，启用 {rules.filter(r => r.status === 'active').length} 条
            </span>
          </div>
          <Button type="primary" icon={<IconPlus />} onClick={handleCreate}>
            新建规则
          </Button>
        </Space>
      </div>

      <Table
        columns={columns}
        data={rules}
        loading={loading}
        pagination={{
          pageSize: 10,
          showTotal: true,
        }}
        stripe
        border={{ wrapper: true, cell: true }}
      />

      <AlertRuleForm
        visible={formVisible}
        rule={editingRule}
        onClose={() => setFormVisible(false)}
        onSuccess={loadRules}
      />
    </>
  );
}

