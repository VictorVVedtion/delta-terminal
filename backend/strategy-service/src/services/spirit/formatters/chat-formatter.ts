import { FastifyBaseLogger } from 'fastify';
import type { SpiritProfile, SpiritEmotionState, SpiritEmotion } from '@delta/common-types';

interface PersonalityStyle {
  greeting: string;
  signOff: string;
  emojiSet: string[];
  tonePrefixes: Record<SpiritEmotion, string>;
}

const PERSONALITY_STYLES: Record<string, PersonalityStyle> = {
  default: {
    greeting: '你好',
    signOff: '祝交易顺利！',
    emojiSet: ['✨', '📊', '💡', '🎯', '📈'],
    tonePrefixes: {
      calm: '',
      curious: '我发现了一些有趣的信息：',
      excited: '好消息！',
      concerned: '请注意：',
      frustrated: '我需要提醒你：',
      proud: '恭喜！',
    },
  },
};

export class ChatFormatter {
  constructor(_logger: FastifyBaseLogger) {}

  format(text: string, profile: SpiritProfile, emotion: SpiritEmotionState): string {
    const style = PERSONALITY_STYLES.default;
    const traits = profile.base_persona.traits;
    const emojiUsage = profile.base_persona.style.emoji_usage;

    let result = text;

    const tonePrefix = style.tonePrefixes[emotion.current];
    if (tonePrefix && emotion.intensity > 0.5) {
      result = `${tonePrefix} ${result}`;
    }

    result = this.adjustFormality(result, traits.formality);
    result = this.adjustVerbosity(result, traits.verbosity);

    if (emojiUsage !== 'none') {
      result = this.addEmoji(result, emojiUsage, style.emojiSet, emotion.current);
    }

    return result;
  }

  formatGreeting(profile: SpiritProfile, emotion: SpiritEmotionState): string {
    const hour = new Date().getHours();

    let timeGreeting: string;
    if (hour < 6) {
      timeGreeting = '夜深了';
    } else if (hour < 12) {
      timeGreeting = '早上好';
    } else if (hour < 18) {
      timeGreeting = '下午好';
    } else {
      timeGreeting = '晚上好';
    }

    const emotionEmoji = this.getEmotionEmoji(emotion.current);
    const emojiUsage = profile.base_persona.style.emoji_usage;

    if (emojiUsage === 'none' || emojiUsage === 'minimal') {
      return `${timeGreeting}！我是 Spirit，您的交易助手。`;
    }

    return `${timeGreeting}！${emotionEmoji} 我是 Spirit，您的交易助手。`;
  }

  formatError(error: string, profile: SpiritProfile): string {
    const errorHandling = profile.base_persona.voice.error_handling;

    switch (errorHandling) {
      case 'supportive':
        return `抱歉，遇到了一些问题：${error}。让我们一起解决这个问题。`;
      case 'direct':
        return `错误：${error}`;
      case 'humorous':
        return `哎呀，出了点小状况 😅：${error}。别担心，我们会搞定的！`;
      default:
        return `出现问题：${error}`;
    }
  }

  private adjustFormality(text: string, formality: number): string {
    if (formality > 0.7) {
      return text.replace(/你/g, '您').replace(/吗？/g, '吗？请').replace(/！/g, '。');
    }
    return text;
  }

  private adjustVerbosity(text: string, verbosity: number): string {
    if (verbosity < 0.3 && text.length > 100) {
      const sentences = text.split(/[。！？]/);
      return sentences.slice(0, 2).join('。') + '。';
    }
    return text;
  }

  private addEmoji(
    text: string,
    usage: 'minimal' | 'moderate' | 'frequent',
    emojiSet: string[],
    emotion: SpiritEmotion
  ): string {
    const emotionEmoji = this.getEmotionEmoji(emotion);
    const randomEmoji = emojiSet[Math.floor(Math.random() * emojiSet.length)];

    switch (usage) {
      case 'minimal':
        return text;
      case 'moderate':
        return `${emotionEmoji} ${text}`;
      case 'frequent':
        return `${emotionEmoji} ${text} ${randomEmoji}`;
      default:
        return text;
    }
  }

  private getEmotionEmoji(emotion: SpiritEmotion): string {
    const emojiMap: Record<SpiritEmotion, string> = {
      calm: '😊',
      curious: '🤔',
      excited: '🎉',
      concerned: '😰',
      frustrated: '😤',
      proud: '🌟',
    };
    return emojiMap[emotion];
  }
}
