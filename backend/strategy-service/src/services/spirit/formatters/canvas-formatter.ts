import { FastifyBaseLogger } from 'fastify';
import type { SpiritProfile, SpiritEmotionState } from '@delta/common-types';
import type { CanvasOutput, InsightCardOutput } from '../output-adapter.js';

interface CanvasFormatInput {
  mode: CanvasOutput['mode'];
  title: string;
  insight: InsightCardOutput;
  canvasData?: CanvasOutput['canvasData'];
}

export class CanvasFormatter {
  constructor(_logger: FastifyBaseLogger) {}

  format(
    data: CanvasFormatInput,
    profile: SpiritProfile,
    _emotion: SpiritEmotionState
  ): CanvasOutput {
    const title = this.formatTitle(data.title, data.mode, profile);
    const canvasData = this.formatCanvasData(data.canvasData, profile);

    return {
      mode: data.mode,
      title,
      insight: data.insight,
      canvasData,
    };
  }

  private formatTitle(title: string, mode: CanvasOutput['mode'], profile: SpiritProfile): string {
    const modeLabels: Record<CanvasOutput['mode'], string> = {
      proposal: '策略提案',
      backtest: '回测结果',
      explorer: '数据探索',
      monitor: '策略监控',
      config: '配置设置',
      detail: '详细信息',
      deploy: '部署策略',
    };

    const modeLabel = modeLabels[mode];
    const formality = profile.base_persona.traits.formality;

    if (formality > 0.7) {
      return title || `${modeLabel}面板`;
    }

    return title || modeLabel;
  }

  private formatCanvasData(
    data: CanvasOutput['canvasData'] | undefined,
    profile: SpiritProfile
  ): CanvasOutput['canvasData'] | undefined {
    if (!data) return undefined;

    const prefersVisual = profile.user_profile.communication.prefers_visual;
    const detailLevel = profile.user_profile.communication.preferred_detail_level;

    let trades = data.trades;
    if (trades && detailLevel === 'minimal') {
      trades = trades.slice(0, 10);
    }

    let equityCurve = data.equityCurve;
    if (equityCurve && !prefersVisual) {
      equityCurve = this.downsampleData(equityCurve as unknown[], 50) as unknown[];
    }

    return {
      ...data,
      trades,
      equityCurve,
    };
  }

  private downsampleData<T>(data: T[], targetSize: number): T[] {
    if (data.length <= targetSize) return data;

    const step = Math.ceil(data.length / targetSize);
    return data.filter((_, index) => index % step === 0);
  }
}
