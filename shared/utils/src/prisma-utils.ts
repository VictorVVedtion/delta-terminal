/**
 * Prisma JSON 字段类型安全工具函数
 *
 * 解决 Prisma InputJsonValue 类型转换问题
 * 替代 `as unknown as Prisma.InputJsonValue` 的不安全写法
 */

/**
 * JSON 值的基本类型（不含 null，与 Prisma InputJsonValue 兼容）
 */
export type JsonPrimitive = string | number | boolean;

/**
 * JSON 对象类型
 */
export type JsonObject = { [key: string]: JsonValue };

/**
 * JSON 数组类型
 */
export type JsonArray = JsonValue[];

/**
 * 完整的 JSON 值类型（与 Prisma InputJsonValue 兼容）
 * 注意：不包含顶级 null，null 在嵌套中作为值处理
 */
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;

/**
 * 将任意值转换为 JSON 兼容值（Prisma InputJsonValue 兼容）
 *
 * 这是类型安全的替代方案，避免使用 `as unknown as Prisma.InputJsonValue`
 *
 * @param value - 任意值
 * @returns JSON 兼容的值（与 Prisma InputJsonValue 类型兼容）
 *
 * @example
 * ```typescript
 * // 之前（不安全）
 * config: data.config as unknown as Prisma.InputJsonValue
 *
 * // 之后（类型安全）
 * config: toJsonValue(data.config)
 * ```
 */
export function toJsonValue(value: unknown): JsonValue {
  if (value === null || value === undefined) {
    // Prisma InputJsonValue 不接受顶级 null，返回空对象
    return {};
  }

  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }

  // 数组需要递归转换所有元素
  if (Array.isArray(value)) {
    return value.map((item) => toJsonValue(item));
  }

  // 对象需要递归转换所有属性
  if (typeof value === 'object') {
    const result: JsonObject = {};
    for (const [key, val] of Object.entries(value)) {
      result[key] = toJsonValue(val);
    }
    return result;
  }

  // 函数、Symbol 等非 JSON 序列化类型返回空对象
  return {};
}

/**
 * 从 JSON 值读取时的类型安全转换
 *
 * 使用类型守卫确保返回值符合预期类型
 *
 * @param value - JSON 值
 * @param guard - 类型守卫函数
 * @returns 类型检查后的值，如果检查失败返回 null
 */
export function fromJsonValue<T>(
  value: unknown,
  guard: (val: unknown) => val is T,
): T | null {
  if (!guard(value)) {
    return null;
  }
  return value;
}

/**
 * 可选的 JSON 值转换
 *
 * 如果输入值为 undefined，返回 undefined（用于 Prisma update 操作）
 *
 * @param value - 可选的任意值
 * @returns JSON 兼容的值或 undefined
 */
export function toJsonValueOptional(value: unknown): JsonValue | undefined {
  if (value === undefined) {
    return undefined;
  }
  return toJsonValue(value);
}

/**
 * 检查值是否为有效的 JSON 对象
 */
export function isJsonObject(value: unknown): value is JsonObject {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

/**
 * 检查值是否为有效的 JSON 数组
 */
export function isJsonArray(value: unknown): value is JsonArray {
  return Array.isArray(value);
}

/**
 * 深度合并两个 JSON 对象
 *
 * @param target - 目标对象
 * @param source - 源对象
 * @returns 合并后的新对象
 */
export function mergeJsonObjects(
  target: JsonObject,
  source: JsonObject,
): JsonObject {
  const result: JsonObject = { ...target };

  for (const [key, value] of Object.entries(source)) {
    if (isJsonObject(value) && isJsonObject(result[key])) {
      result[key] = mergeJsonObjects(result[key] as JsonObject, value);
    } else {
      result[key] = toJsonValue(value);
    }
  }

  return result;
}
