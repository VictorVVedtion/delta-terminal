#!/usr/bin/env node

/**
 * SSE 连接测试脚本
 *
 * 用途: 测试 SPIRIT SSE 端点的连接和心跳功能
 * 运行: node test-sse.js
 */

const EventSource = require('eventsource');

const SSE_URL = process.env.SSE_URL || 'http://localhost:4003/api/v1/spirit/stream';

console.log('='.repeat(60));
console.log('SPIRIT SSE 连接测试');
console.log('='.repeat(60));
console.log(`URL: ${SSE_URL}`);
console.log(`时间: ${new Date().toISOString()}`);
console.log('='.repeat(60));
console.log('');

let connectionId = null;
let heartbeatCount = 0;
let eventCount = 0;
let startTime = Date.now();

const eventSource = new EventSource(SSE_URL);

// 连接建立
eventSource.addEventListener('connected', (e) => {
  const data = JSON.parse(e.data);
  connectionId = data.connectionId;
  console.log('✅ 连接已建立');
  console.log(`   连接 ID: ${connectionId}`);
  console.log(`   时间戳: ${new Date(data.timestamp).toLocaleString()}`);
  console.log('');
});

// 心跳消息
eventSource.addEventListener('heartbeat', (e) => {
  const data = JSON.parse(e.data);
  heartbeatCount++;

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`💓 心跳 #${heartbeatCount} (${elapsed}s)`);
  console.log(`   连接 ID: ${data.connectionId}`);
  console.log(`   时间戳: ${new Date(data.timestamp).toLocaleString()}`);
  console.log('');
});

// Spirit 事件
eventSource.addEventListener('spirit_event', (e) => {
  const data = JSON.parse(e.data);
  eventCount++;

  console.log(`📨 Spirit 事件 #${eventCount}`);
  console.log(`   类型: ${data.type}`);
  console.log(`   优先级: ${data.priority}`);
  console.log(`   标题: ${data.title}`);
  console.log(`   状态: ${data.spiritState}`);
  console.log(`   内容: ${data.content.substring(0, 50)}...`);
  console.log('');
});

// 连接错误
eventSource.onerror = (err) => {
  console.error('❌ 连接错误:', err.message || '未知错误');
  console.error('');
};

// 处理 Ctrl+C
process.on('SIGINT', () => {
  console.log('');
  console.log('='.repeat(60));
  console.log('连接统计');
  console.log('='.repeat(60));
  console.log(`运行时长: ${((Date.now() - startTime) / 1000).toFixed(1)} 秒`);
  console.log(`心跳次数: ${heartbeatCount}`);
  console.log(`事件次数: ${eventCount}`);
  console.log('='.repeat(60));

  eventSource.close();
  process.exit(0);
});

console.log('📡 正在连接...');
console.log('按 Ctrl+C 停止测试');
console.log('');
