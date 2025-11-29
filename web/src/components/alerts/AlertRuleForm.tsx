/**
 * 预警规则配置表单
 */
'use client';

import { useState, useEffect } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  Radio,
  InputNumber,
  Switch,
  Space,
  Tag,
  Message,
} from '@arco-design/web-react';
import { AlertRule, db } from '@/lib/db';

const FormItem = Form.Item;
const TextArea = Input.TextArea;

interface AlertRuleFormProps {
  visible: boolean;
  rule?: AlertRule;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AlertRuleForm({
  visible,
  rule,
  onClose,
  onSuccess,
}: AlertRuleFormProps) {
  const [form] = Form.useForm();
  const [ruleType, setRuleType] = useState<AlertRule['type']>('keyword');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && rule) {
      // 编辑模式：将 keywords 数组转换为字符串显示在表单中
      const formValues = {
        name: rule.name,
        type: rule.type,
        level: rule.level,
        status: rule.status,
        notifyMethods: rule.notifyMethods,
        ...rule.config,
      };
      
      // 如果 keywords 是数组，转换为逗号分隔的字符串
      if (rule.type === 'keyword' && Array.isArray(rule.config.keywords)) {
        (formValues as any).keywords = rule.config.keywords.join(',');
      }
      
      form.setFieldsValue(formValues);
      setRuleType(rule.type);
    } else if (visible) {
      form.resetFields();
      setRuleType('keyword');
    }
  }, [visible, rule, form]);

  const handleSubmit = async () => {
    try {
      await form.validate();
      const values = form.getFieldsValue();

      setLoading(true);

      const newRule: AlertRule = {
        id: rule?.id || `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: values.name,
        type: values.type,
        status: values.status || 'active',
        level: values.level,
        notifyMethods: values.notifyMethods || ['toast'],
        config: {},
        createdAt: rule?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // 根据类型设置配置
      switch (values.type) {
        case 'keyword':
          // 处理关键词：如果已经是数组就直接使用，如果是字符串则分割
          let keywords: string[] = [];
          if (Array.isArray(values.keywords)) {
            keywords = values.keywords;
          } else if (typeof values.keywords === 'string') {
            keywords = values.keywords.split(/[,，、\n]/).filter((k: string) => k.trim());
          }
          newRule.config = {
            keywords,
            keywordMatchType: values.keywordMatchType || 'any',
          };
          break;

        case 'sentiment':
          newRule.config = {
            sentimentThreshold: values.sentimentThreshold || 70,
            sentimentCount: values.sentimentCount || 5,
            sentimentTimeWindow: values.sentimentTimeWindow || 60,
          };
          break;

        case 'volume':
          newRule.config = {
            volumeThreshold: values.volumeThreshold || 2,
            volumeTimeWindow: values.volumeTimeWindow || 60,
          };
          break;

        case 'spread':
          newRule.config = {
            spreadThreshold: values.spreadThreshold || 1000,
          };
          break;
      }

      // 保存到数据库
      if (rule) {
        await db.alertRules.put(newRule);
        Message.success('规则更新成功');
      } else {
        await db.alertRules.add(newRule);
        Message.success('规则创建成功');
      }

      onSuccess();
      onClose();
    } catch (error) {
      console.error('保存规则失败:', error);
      Message.error('保存失败，请检查表单');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={rule ? '编辑预警规则' : '新建预警规则'}
      visible={visible}
      onOk={handleSubmit}
      onCancel={onClose}
      confirmLoading={loading}
      style={{ width: 600 }}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          type: 'keyword',
          level: 'warning',
          status: 'active',
          notifyMethods: ['toast'],
          keywordMatchType: 'any',
          sentimentThreshold: 70,
          sentimentCount: 5,
          sentimentTimeWindow: 60,
          volumeThreshold: 2,
          volumeTimeWindow: 60,
          spreadThreshold: 1000,
        }}
      >
        <FormItem
          label="规则名称"
          field="name"
          rules={[{ required: true, message: '请输入规则名称' }]}
        >
          <Input placeholder="例如：负面关键词监控" />
        </FormItem>

        <FormItem
          label="预警类型"
          field="type"
          rules={[{ required: true }]}
        >
          <Select
            placeholder="选择预警类型"
            onChange={(value) => setRuleType(value as AlertRule['type'])}
          >
            <Select.Option value="keyword">
              <Space>
                <span>🔍</span>
                <span>关键词预警</span>
              </Space>
            </Select.Option>
            <Select.Option value="sentiment">
              <Space>
                <span>😟</span>
                <span>情感阈值预警</span>
              </Space>
            </Select.Option>
            <Select.Option value="volume">
              <Space>
                <span>📈</span>
                <span>舆情量激增预警</span>
              </Space>
            </Select.Option>
            <Select.Option value="spread">
              <Space>
                <span>🚀</span>
                <span>传播速度预警</span>
              </Space>
            </Select.Option>
          </Select>
        </FormItem>

        {/* 关键词预警配置 */}
        {ruleType === 'keyword' && (
          <>
            <FormItem
              label="监控关键词"
              field="keywords"
              rules={[{ required: true, message: '请输入关键词' }]}
              extra="多个关键词用逗号、换行分隔"
            >
              <TextArea
                placeholder="例如：投诉,质量问题,欺诈,退款"
                rows={4}
              />
            </FormItem>
            <FormItem label="匹配模式" field="keywordMatchType">
              <Radio.Group>
                <Radio value="any">匹配任意关键词</Radio>
                <Radio value="all">匹配所有关键词</Radio>
              </Radio.Group>
            </FormItem>
          </>
        )}

        {/* 情感阈值预警配置 */}
        {ruleType === 'sentiment' && (
          <>
            <FormItem
              label="负面情感阈值"
              field="sentimentThreshold"
              extra="负面情感分数超过此值将触发预警（0-100）"
            >
              <InputNumber
                min={0}
                max={100}
                style={{ width: '100%' }}
                suffix="分"
              />
            </FormItem>
            <FormItem
              label="触发数量"
              field="sentimentCount"
              extra="时间窗口内达到此数量触发预警"
            >
              <InputNumber
                min={1}
                style={{ width: '100%' }}
                suffix="条"
              />
            </FormItem>
            <FormItem
              label="时间窗口"
              field="sentimentTimeWindow"
              extra="统计时间范围"
            >
              <InputNumber
                min={5}
                style={{ width: '100%' }}
                suffix="分钟"
              />
            </FormItem>
          </>
        )}

        {/* 舆情量激增预警配置 */}
        {ruleType === 'volume' && (
          <>
            <FormItem
              label="增长倍数阈值"
              field="volumeThreshold"
              extra="与前一时段相比的增长倍数"
            >
              <InputNumber
                min={1.5}
                step={0.5}
                style={{ width: '100%' }}
                suffix="倍"
              />
            </FormItem>
            <FormItem
              label="时间窗口"
              field="volumeTimeWindow"
              extra="对比时段长度"
            >
              <InputNumber
                min={10}
                style={{ width: '100%' }}
                suffix="分钟"
              />
            </FormItem>
          </>
        )}

        {/* 传播速度预警配置 */}
        {ruleType === 'spread' && (
          <FormItem
            label="传播速度阈值"
            field="spreadThreshold"
            extra="每小时互动数（点赞+评论+转发）"
          >
            <InputNumber
              min={100}
              step={100}
              style={{ width: '100%' }}
              suffix="次/小时"
            />
          </FormItem>
        )}

        <FormItem
          label="预警级别"
          field="level"
          rules={[{ required: true }]}
        >
          <Radio.Group>
            <Radio value="critical">
              <Tag color="red">严重</Tag>
            </Radio>
            <Radio value="warning">
              <Tag color="orange">警告</Tag>
            </Radio>
            <Radio value="info">
              <Tag color="blue">提示</Tag>
            </Radio>
          </Radio.Group>
        </FormItem>

        <FormItem label="通知方式" field="notifyMethods">
          <Select mode="multiple" placeholder="选择通知方式">
            <Select.Option value="toast">系统通知</Select.Option>
            <Select.Option value="email">邮件通知</Select.Option>
          </Select>
        </FormItem>

        <FormItem label="规则状态" field="status">
          <Radio.Group>
            <Radio value="active">启用</Radio>
            <Radio value="inactive">禁用</Radio>
          </Radio.Group>
        </FormItem>
      </Form>
    </Modal>
  );
}

