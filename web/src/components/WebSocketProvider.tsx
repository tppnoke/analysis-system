'use client';

import { useEffect, useRef } from 'react';
import { db } from '@/lib/db';
import type { WebMediaData, WeiboData } from '@/types/data';
import { AlertEngine } from '@/lib/alertEngine';
import { Modal, Notification } from '@arco-design/web-react';
import Link from 'next/link';

/**
 * 全局 WebSocket 连接
 * 即使离开 Dashboard 页面，连接也会保持
 */
export default function WebSocketProvider() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const alertEngineRef = useRef(new AlertEngine());

  useEffect(() => {
    let isActive = true;

    const connect = () => {
      if (!isActive) return;

      try {
        const ws = new WebSocket('ws://localhost:3001');
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('✅ [全局] WebSocket 已连接');
        };

        ws.onmessage = async (event) => {
          try {
            const message = JSON.parse(event.data);

            if (message.type === 'connected') {
              console.log('🔗 [全局] WebSocket 连接确认, 客户端ID:', message.clientId);
            } else if (message.type === 'new_data') {
              const { dataSource, data } = message;
              const isWebMedia = dataSource === 'webmedia';

              const displayTitle = isWebMedia 
                ? (data.title || '').slice(0, 30) 
                : (data.content || '').slice(0, 30);
              console.log('📡 [全局] 收到新数据:', data.id, displayTitle);

              // 存入 IndexedDB
              if (isWebMedia) {
                await db.webMedia.add(data as WebMediaData);
              } else {
                await db.weibo.add(data as WeiboData);
              }

              // 立即检测预警（关键词预警不需要情感数据）
              console.log('🔍 [全局] 检测预警规则...');
              const alerts = await alertEngineRef.current.detect(data, dataSource);
              
              for (const alert of alerts) {
                // 检查是否已存在相同预警（避免重复）
                const existing = await db.alerts
                  .where('[ruleId+triggeredAt]')
                  .equals([alert.ruleId, alert.triggeredAt.split('T')[0]])
                  .first();
                
                if (!existing) {
                  await db.alerts.add(alert);
                  console.log('📢 [全局] 触发预警:', alert.ruleName, alert.level);
                  
                  // 获取规则的通知方式
                  const rule = await db.alertRules.get(alert.ruleId);
                  const notifyMethods = rule?.notifyMethods || ['toast'];
                  
                  // 根据配置的通知方式显示通知
                  if (typeof window !== 'undefined') {
                    // 系统通知（toast）
                    if (notifyMethods.includes('toast')) {
                      const notifyFn = alert.level === 'critical' ? Notification.error :
                                     alert.level === 'warning' ? Notification.warning :
                                     Notification.info;
                      
                      notifyFn({
                        title: alert.level === 'critical' ? '🚨 严重预警' :
                               alert.level === 'warning' ? '⚠️ 预警提醒' :
                               '💡 预警提示',
                        content: (
                          <div>
                            <div>{alert.ruleName}</div>
                            {alert.stats.keywords && (
                              <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                                关键词：{alert.stats.keywords.join('、')}
                              </div>
                            )}
                            <Link
                              href="/alerts"
                              style={{ color: 'rgb(var(--primary-6))', fontSize: 12, marginTop: 8, display: 'block' }}
                            >
                              点击查看详情 →
                            </Link>
                          </div>
                        ),
                        duration: alert.level === 'critical' ? 10000 : 5000,
                      });
                    }
                    
                    // 邮件通知（email）- 这里只是标记，实际需要后端实现
                    if (notifyMethods.includes('email')) {
                      console.log('📧 [邮件通知] 规则:', alert.ruleName, '级别:', alert.level);
                      // TODO: 实际项目中应调用后端 API 发送邮件
                    }
                  }
                }
              }

              // AI 情感分析（如果没有情感数据且符合条件）
              if (!data.sentiment) {
                const shouldAnalyze = await alertEngineRef.current.requestAIAnalysis(data, dataSource);
                if (shouldAnalyze) {
                  console.log('🤖 [全局] 请求 AI 情感分析...');
                  // AI 分析会异步进行，结果会存入数据库
                }
              }
            } else if (message.type === 'heartbeat') {
              // 心跳消息
            }
          } catch (error) {
            console.error('❌ [全局] 处理 WebSocket 消息时出错:', error);
          }
        };

        ws.onerror = (error) => {
          console.error('❌ [全局] WebSocket 错误:', error);
        };

        ws.onclose = () => {
          console.log('🔌 [全局] WebSocket 已断开');

          // 5秒后自动重连
          if (isActive) {
            console.log('⏱️  [全局] 5秒后自动重连...');
            reconnectTimerRef.current = setTimeout(connect, 5000);
          }
        };
      } catch (error) {
        console.error('❌ [全局] WebSocket 连接失败:', error);
        
        // 5秒后重试
        if (isActive) {
          reconnectTimerRef.current = setTimeout(connect, 5000);
        }
      }
    };

    // 开始连接
    connect();

    // 清理函数
    return () => {
      isActive = false;
      
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      
      console.log('⏹️  [全局] WebSocket 已清理');
    };
  }, []); // 空依赖，只在挂载时执行一次

  return null; // 不渲染任何内容
}

