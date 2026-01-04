import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ContextManager } from '../context-manager';
import pino from 'pino';

describe('ContextManager', () => {
  let contextManager: ContextManager;
  const logger = pino({ level: 'silent' }); // 静默日志

  beforeEach(() => {
    contextManager = new ContextManager(logger as any);
  });

  afterEach(async () => {
    await contextManager.close();
  });

  it('should create a new session', async () => {
    const userId = 'test-user-1';
    const context = await contextManager.createSession(userId);

    expect(context.userId).toBe(userId);
    expect(context.sessionId).toBeTruthy();
    expect(context.messages).toEqual([]);
    expect(context.messageCount).toBe(0);
  });

  it('should add message to session', async () => {
    const userId = 'test-user-2';
    let context = await contextManager.createSession(userId);

    context = await contextManager.addMessage(context, 'user', '你好，SPIRIT！');

    expect(context.messages.length).toBe(1);
    expect(context.messageCount).toBe(1);
    expect(context.messages[0].role).toBe('user');
    expect(context.messages[0].content).toBe('你好，SPIRIT！');
  });

  it('should load existing session', async () => {
    const userId = 'test-user-3';
    const context = await contextManager.createSession(userId);
    const sessionId = context.sessionId;

    const loaded = await contextManager.loadSession(userId, sessionId);

    expect(loaded).toBeTruthy();
    expect(loaded?.sessionId).toBe(sessionId);
    expect(loaded?.userId).toBe(userId);
  });

  it('should compress context when exceeding limits', async () => {
    const userId = 'test-user-4';
    let context = await contextManager.createSession(userId);

    // 添加超过限制的消息
    for (let i = 0; i < 25; i++) {
      context = await contextManager.addMessage(
        context,
        i % 2 === 0 ? 'user' : 'assistant',
        `消息 ${i + 1}`
      );
    }

    // 应该被压缩
    expect(context.summary).toBeTruthy();
    expect(context.messages.length).toBeLessThan(25);
    expect(context.messageCount).toBe(25); // 总计数不变
  });

  it('should update user preferences', async () => {
    const userId = 'test-user-5';

    await contextManager.updatePreferences(userId, {
      riskTolerance: 'aggressive',
      favoriteSymbols: ['BTCUSDT', 'ETHUSDT', 'BNBUSDT'],
    });

    const prefs = await contextManager.loadPreferences(userId);

    expect(prefs.riskTolerance).toBe('aggressive');
    expect(prefs.favoriteSymbols).toEqual(['BTCUSDT', 'ETHUSDT', 'BNBUSDT']);
  });

  it('should estimate tokens correctly', async () => {
    const userId = 'test-user-6';
    let context = await contextManager.createSession(userId);

    // 中文文本
    context = await contextManager.addMessage(context, 'user', '这是一段中文文本，大约20个字');

    expect(context.tokenEstimate).toBeGreaterThan(0);

    // 英文文本
    context = await contextManager.addMessage(context, 'assistant', 'This is an English response');

    expect(context.tokenEstimate).toBeGreaterThan(40); // 累加
  });
});
