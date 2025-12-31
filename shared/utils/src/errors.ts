/**
 * AppError - 统一应用错误处理框架
 *
 * 提供类型安全的错误类，支持：
 * - 标准化错误码
 * - HTTP 状态码映射
 * - 错误链追踪
 * - 可序列化输出
 */

import { ApiErrorCode } from '@delta/common-types';

/**
 * HTTP 状态码映射
 */
const HTTP_STATUS_MAP: Record<string, number> = {
  // 通用错误 (1xxx) -> 5xx
  E1000: 500, // INTERNAL_ERROR
  E1001: 400, // VALIDATION_ERROR
  E1002: 404, // NOT_FOUND
  E1003: 429, // RATE_LIMITED
  E1004: 503, // SERVICE_UNAVAILABLE

  // 认证错误 (2xxx) -> 4xx
  E2000: 401, // UNAUTHORIZED
  E2001: 401, // INVALID_TOKEN
  E2002: 401, // TOKEN_EXPIRED
  E2003: 403, // FORBIDDEN
  E2004: 401, // INVALID_CREDENTIALS
  E2005: 403, // ACCOUNT_LOCKED
  E2006: 403, // EMAIL_NOT_VERIFIED

  // 用户错误 (3xxx) -> 4xx
  E3000: 404, // USER_NOT_FOUND
  E3001: 409, // EMAIL_ALREADY_EXISTS
  E3002: 400, // INVALID_PASSWORD

  // 交易所错误 (4xxx) -> 4xx/5xx
  E4000: 502, // EXCHANGE_ERROR
  E4001: 401, // INVALID_API_KEY
  E4002: 502, // EXCHANGE_CONNECTION_FAILED
  E4003: 429, // EXCHANGE_RATE_LIMITED
  E4004: 400, // INSUFFICIENT_BALANCE
  E4005: 400, // INVALID_ORDER
  E4006: 404, // ORDER_NOT_FOUND

  // 策略错误 (5xxx) -> 4xx
  E5000: 404, // STRATEGY_NOT_FOUND
  E5001: 409, // STRATEGY_ALREADY_RUNNING
  E5002: 400, // INVALID_STRATEGY
  E5003: 500, // BACKTEST_FAILED

  // AI 错误 (6xxx) -> 5xx
  E6000: 502, // AI_SERVICE_ERROR
  E6001: 429, // AI_RATE_LIMITED
  E6002: 400, // INVALID_PROMPT
};

/**
 * 错误详情接口
 */
export interface ErrorDetails {
  [key: string]: unknown;
}

/**
 * 可序列化的错误响应
 */
export interface SerializedError {
  code: string;
  message: string;
  statusCode: number;
  details?: ErrorDetails | undefined;
  stack?: string | undefined;
  timestamp: string;
}

/**
 * AppError 配置选项
 */
export interface AppErrorOptions {
  code: ApiErrorCode;
  message: string;
  details?: ErrorDetails | undefined;
  cause?: Error | undefined;
}

/**
 * 统一应用错误类
 *
 * @example
 * // 基本用法
 * throw new AppError({
 *   code: ApiErrorCode.VALIDATION_ERROR,
 *   message: '邮箱格式无效',
 *   details: { field: 'email', value: 'invalid' }
 * });
 *
 * @example
 * // 包装原始错误
 * try {
 *   await someOperation();
 * } catch (err) {
 *   throw new AppError({
 *     code: ApiErrorCode.INTERNAL_ERROR,
 *     message: '操作失败',
 *     cause: err as Error
 *   });
 * }
 */
export class AppError extends Error {
  public readonly code: ApiErrorCode;
  public readonly statusCode: number;
  public readonly details?: ErrorDetails | undefined;
  public readonly timestamp: Date;

  constructor(options: AppErrorOptions) {
    super(options.message);

    this.name = 'AppError';
    this.code = options.code;
    this.statusCode = HTTP_STATUS_MAP[options.code] || 500;
    this.details = options.details;
    this.timestamp = new Date();

    // 保持错误链
    if (options.cause) {
      this.cause = options.cause;
    }

    // 确保正确的原型链
    Object.setPrototypeOf(this, AppError.prototype);

    // 捕获堆栈追踪
    Error.captureStackTrace?.(this, AppError);
  }

  /**
   * 序列化错误为 JSON 响应
   */
  toJSON(includeStack = false): SerializedError {
    return {
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details,
      stack: includeStack ? this.stack : undefined,
      timestamp: this.timestamp.toISOString(),
    };
  }

  /**
   * 创建 API 错误响应
   */
  toResponse() {
    return {
      success: false as const,
      error: {
        code: this.code,
        message: this.message,
        details: this.details,
      },
      meta: {
        timestamp: this.timestamp.toISOString(),
      },
    };
  }

  /**
   * 检查错误是否为 AppError 实例
   */
  static isAppError(error: unknown): error is AppError {
    return error instanceof AppError;
  }

  /**
   * 从未知错误创建 AppError
   */
  static fromUnknown(error: unknown, defaultMessage = '未知错误'): AppError {
    if (AppError.isAppError(error)) {
      return error;
    }

    if (error instanceof Error) {
      return new AppError({
        code: 'E1000', // INTERNAL_ERROR
        message: error.message || defaultMessage,
        cause: error,
      });
    }

    return new AppError({
      code: 'E1000',
      message: typeof error === 'string' ? error : defaultMessage,
    });
  }

  // ==================== 快捷工厂方法 ====================

  static notFound(resource: string, id?: string): AppError {
    return new AppError({
      code: 'E1002',
      message: id ? `${resource} 不存在: ${id}` : `${resource} 不存在`,
      details: { resource, id },
    });
  }

  static validation(message: string, details?: ErrorDetails | undefined): AppError {
    return new AppError({
      code: 'E1001',
      message,
      details,
    });
  }

  static unauthorized(message = '未授权访问'): AppError {
    return new AppError({
      code: 'E2000',
      message,
    });
  }

  static forbidden(message = '无权限执行此操作'): AppError {
    return new AppError({
      code: 'E2003',
      message,
    });
  }

  static internal(message = '服务器内部错误', cause?: Error | undefined): AppError {
    return new AppError({
      code: 'E1000',
      message,
      cause,
    });
  }

  static rateLimited(message = '请求过于频繁，请稍后重试'): AppError {
    return new AppError({
      code: 'E1003',
      message,
    });
  }

  static serviceUnavailable(service: string): AppError {
    return new AppError({
      code: 'E1004',
      message: `${service} 服务暂时不可用`,
      details: { service },
    });
  }

  static exchangeError(exchange: string, message: string, cause?: Error | undefined): AppError {
    return new AppError({
      code: 'E4000',
      message: `${exchange}: ${message}`,
      details: { exchange },
      cause,
    });
  }

  static strategyNotFound(strategyId: string): AppError {
    return new AppError({
      code: 'E5000',
      message: `策略不存在: ${strategyId}`,
      details: { strategyId },
    });
  }

  static aiError(message: string, cause?: Error | undefined): AppError {
    return new AppError({
      code: 'E6000',
      message,
      cause,
    });
  }
}

/**
 * 断言函数 - 条件不满足时抛出 AppError
 */
export function assertCondition(
  condition: boolean,
  error: AppErrorOptions
): asserts condition {
  if (!condition) {
    throw new AppError(error);
  }
}

/**
 * 断言非空 - 值为 null/undefined 时抛出 NotFound 错误
 */
export function assertDefined<T>(
  value: T | null | undefined,
  resource: string,
  id?: string
): asserts value is T {
  if (value === null || value === undefined) {
    throw AppError.notFound(resource, id);
  }
}

/**
 * 安全执行异步操作并转换错误
 */
export async function tryCatch<T>(
  fn: () => Promise<T>,
  errorHandler?: (error: unknown) => AppError
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (errorHandler) {
      throw errorHandler(error);
    }
    throw AppError.fromUnknown(error);
  }
}
