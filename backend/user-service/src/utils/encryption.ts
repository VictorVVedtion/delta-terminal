import crypto from 'crypto';
import { config } from '../config';

const ALGORITHM = config.encryption.algorithm as crypto.CipherGCMTypes;
const KEY = Buffer.from(config.encryption.key, 'utf-8');

/**
 * 加密数据
 */
export function encrypt(text: string): string {
  try {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);

    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    const ivHex = iv.toString('hex');
    const authTagHex = authTag.toString('hex');
    return `${ivHex}:${authTagHex}:${encrypted}`;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`加密失败: ${message}`);
  }
}

/**
 * 解密数据
 */
export function decrypt(encryptedData: string): string {
  try {
    const parts = encryptedData.split(':');
    if (parts.length !== 3) {
      throw new Error('无效的加密数据格式');
    }

    const [ivHex, authTagHex, encrypted] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`解密失败: ${message}`);
  }
}

/**
 * 哈希密码 (使用 bcrypt)
 */
export async function hashPassword(password: string): Promise<string> {
  const bcrypt = await import('bcryptjs');
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
 * 验证密码
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const bcrypt = await import('bcryptjs');
  return bcrypt.compare(password, hash);
}

/**
 * 掩码敏感字符串（如 API Key）
 * 显示前4位和后4位，中间用 **** 代替
 */
export function maskSensitiveString(text: string): string {
  if (!text || text.length <= 8) {
    return '***masked***';
  }
  return `${text.slice(0, 4)}****${text.slice(-4)}`;
}

/**
 * 审计事件类型
 */
export interface AuditEvent {
  timestamp: Date;
  userId: string;
  action: string;
  resource: string;
  resourceId: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

/**
 * 记录审计日志
 * TODO: 集成真实的审计日志系统（如 Supabase, ELK）
 */
export function logAuditEvent(event: AuditEvent): void {
  console.log(
    '[AUDIT]',
    JSON.stringify({
      ...event,
      timestamp: event.timestamp.toISOString(),
    })
  );
}
