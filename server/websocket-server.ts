import { WebSocketServer, WebSocket } from 'ws';
import fs from 'fs';
import path from 'path';

const PORT = 3001;

// 数据类型定义
interface WebMediaData {
  id: string;
  title: string;
  content: string;
  source: string;
  url: string;
  publishTime: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  [key: string]: any;
}

interface WeiboData {
  id: string;
  content: string;
  userName: string;
  publishTime: string;
  likeCount: number;
  commentCount: number;
  repostCount: number;
  [key: string]: any;
}

interface SeedData {
  data: {
    webMedia: WebMediaData[];
    weibo: WeiboData[];
  };
}

// 加载种子数据
let seedData: SeedData;
try {
  const seedFilePath = path.join(__dirname, 'seed-data.json');
  const fileContent = fs.readFileSync(seedFilePath, 'utf-8');
  seedData = JSON.parse(fileContent);
  console.log('✅ 种子数据加载成功');
  console.log(`📊 网媒: ${seedData.data.webMedia.length} 条`);
  console.log(`📊 微博: ${seedData.data.weibo.length} 条`);
} catch (error) {
  console.error('❌ 种子数据加载失败，请先导出数据到 server/seed-data.json');
  console.error('访问 http://localhost:3000/data/export 导出数据');
  process.exit(1);
}

// 创建 WebSocket 服务器
const wss = new WebSocketServer({ port: PORT });

console.log(`🚀 WebSocket 服务器运行在 ws://localhost:${PORT}`);

// 连接计数
let connectionCount = 0;

wss.on('connection', (ws: WebSocket) => {
  connectionCount++;
  const clientId = connectionCount;
  console.log(`✅ 客户端 #${clientId} 已连接 (总连接数: ${wss.clients.size})`);

  // 发送连接确认
  ws.send(JSON.stringify({
    type: 'connected',
    timestamp: Date.now(),
    clientId,
  }));

  let pushTimer: NodeJS.Timeout;
  let isActive = true;

  // 推送数据函数
  const pushData = () => {
    if (!isActive) return;

    try {
      // 随机选择数据源
      const isWebMedia = Math.random() > 0.5;
      const dataSource = isWebMedia ? seedData.data.webMedia : seedData.data.weibo;

      if (dataSource.length === 0) {
        console.warn('⚠️ 数据源为空，跳过推送');
        schedulerNextPush();
        return;
      }

      // 随机选择一条数据
      const randomData = dataSource[Math.floor(Math.random() * dataSource.length)];

      // 生成新数据
      const newId = `ws_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const now = new Date();
      const newData = {
        ...randomData,
        id: newId,
        publishTime: now.toLocaleString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };

      // 推送到客户端
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'new_data',
          dataSource: isWebMedia ? 'webmedia' : 'weibo',
          data: newData,
          timestamp: Date.now(),
        }));

        const displayTitle = isWebMedia 
          ? ((newData as WebMediaData).title || '').slice(0, 30) 
          : ((newData as WeiboData).content || '').slice(0, 30);
        console.log(`📡 [客户端 #${clientId}] 推送新数据: ${isWebMedia ? '📰 网媒' : '🐦 微博'} - ${displayTitle}...`);
      }

      schedulerNextPush();
    } catch (error) {
      console.error('❌ 推送数据时出错:', error);
      schedulerNextPush();
    }
  };

  // 调度下次推送
  const schedulerNextPush = () => {
    if (!isActive) return;
    
    // 随机延迟 5-15 秒
    const nextDelay = 5000 + Math.random() * 10000;
    pushTimer = setTimeout(pushData, nextDelay);
    console.log(`⏱️  [客户端 #${clientId}] 下次推送将在 ${(nextDelay / 1000).toFixed(1)} 秒后`);
  };

  // 首次推送延迟2秒
  console.log(`⏱️  [客户端 #${clientId}] 首次推送将在 2 秒后开始`);
  pushTimer = setTimeout(pushData, 2000);

  // 心跳检测（每30秒）
  const heartbeatInterval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'heartbeat',
        timestamp: Date.now(),
      }));
    }
  }, 30000);

  // 处理客户端消息
  ws.on('message', (message: Buffer) => {
    try {
      const data = JSON.parse(message.toString());
      console.log(`📨 [客户端 #${clientId}] 收到消息:`, data);
      
      // 可以在这里处理客户端发来的消息
      if (data.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
      }
    } catch (error) {
      console.error('❌ 解析消息失败:', error);
    }
  });

  // 处理连接关闭
  ws.on('close', () => {
    isActive = false;
    clearTimeout(pushTimer);
    clearInterval(heartbeatInterval);
    console.log(`❌ 客户端 #${clientId} 已断开 (剩余连接数: ${wss.clients.size})`);
  });

  // 处理错误
  ws.on('error', (error: Error) => {
    console.error(`❌ 客户端 #${clientId} 错误:`, error);
  });
});

// 处理服务器错误
wss.on('error', (error: Error) => {
  console.error('❌ WebSocket 服务器错误:', error);
});

// 优雅关闭
process.on('SIGINT', () => {
  console.log('\n⏹️  正在关闭 WebSocket 服务器...');
  wss.close(() => {
    console.log('✅ WebSocket 服务器已关闭');
    process.exit(0);
  });
});

// 定期输出连接状态（每分钟）
setInterval(() => {
  console.log(`📊 当前活跃连接数: ${wss.clients.size}`);
}, 60000);

