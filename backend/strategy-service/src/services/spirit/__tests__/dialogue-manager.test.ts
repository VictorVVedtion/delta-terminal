import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DialogueManager } from '../dialogue-manager';
import pino from 'pino';

describe('DialogueManager', () => {
  let dialogueManager: DialogueManager;
  const logger = pino({ level: 'silent' });

  beforeEach(() => {
    dialogueManager = new DialogueManager(logger as any);
  });

  afterEach(async () => {
    await dialogueManager.close();
  });

  it('should set and get dialogue state', async () => {
    const sessionId = 'test-session-1';

    await dialogueManager.setState(sessionId, 'thinking');
    const state = await dialogueManager.getState(sessionId);

    expect(state).toBe('thinking');
  });

  it('should create and track intent', async () => {
    const sessionId = 'test-session-2';

    const intent = await dialogueManager.createIntent(
      sessionId,
      '创建交易策略',
      ['选择交易对', '设置参数', '确认策略']
    );

    expect(intent.primary).toBe('创建交易策略');
    expect(intent.subGoals.length).toBe(3);
    expect(intent.progress).toBe(0);
  });

  it('should update intent progress', async () => {
    const sessionId = 'test-session-3';

    await dialogueManager.createIntent(sessionId, '测试意图', ['步骤1', '步骤2']);

    await dialogueManager.updateIntentProgress(sessionId, 50);

    const intent = await dialogueManager.getCurrentIntent(sessionId);

    expect(intent?.progress).toBe(50);
  });

  it('should complete sub-goals', async () => {
    const sessionId = 'test-session-4';

    await dialogueManager.createIntent(sessionId, '测试', ['A', 'B', 'C']);

    await dialogueManager.completeSubGoal(sessionId, 'A');

    const intent = await dialogueManager.getCurrentIntent(sessionId);

    expect(intent?.subGoals).toEqual(['B', 'C']);
    expect(intent?.progress).toBeGreaterThan(0);
  });

  it('should detect resumable dialogue', async () => {
    const sessionId = 'test-session-5';

    // 创建未完成的意图
    await dialogueManager.createIntent(sessionId, '未完成任务', ['步骤1', '步骤2']);
    await dialogueManager.setState(sessionId, 'awaiting_input');

    const canResume = await dialogueManager.canResume(sessionId);

    expect(canResume).toBe(true);
  });

  it('should not resume completed dialogue', async () => {
    const sessionId = 'test-session-6';

    // 创建完成的意图
    const intent = await dialogueManager.createIntent(sessionId, '已完成任务', []);
    intent.progress = 100;
    await dialogueManager.trackIntent(sessionId, intent);

    const canResume = await dialogueManager.canResume(sessionId);

    expect(canResume).toBe(false);
  });

  it('should resume dialogue with message', async () => {
    const sessionId = 'test-session-7';

    await dialogueManager.createIntent(
      sessionId,
      '创建策略',
      ['选择币种', '设置参数'],
      { step: 1 }
    );
    await dialogueManager.setState(sessionId, 'paused');

    const resumeInfo = await dialogueManager.resumeDialogue(sessionId);

    expect(resumeInfo.canResume).toBe(true);
    expect(resumeInfo.message).toContain('创建策略');
    expect(resumeInfo.message).toContain('选择币种');
  });

  it('should clear intent', async () => {
    const sessionId = 'test-session-8';

    await dialogueManager.createIntent(sessionId, '测试', ['A']);

    await dialogueManager.clearIntent(sessionId);

    const intent = await dialogueManager.getCurrentIntent(sessionId);

    expect(intent).toBeNull();
  });

  it('should add sub-goal dynamically', async () => {
    const sessionId = 'test-session-9';

    await dialogueManager.createIntent(sessionId, '测试', ['A', 'B']);

    await dialogueManager.addSubGoal(sessionId, 'C');

    const intent = await dialogueManager.getCurrentIntent(sessionId);

    expect(intent?.subGoals).toEqual(['A', 'B', 'C']);
  });
});
