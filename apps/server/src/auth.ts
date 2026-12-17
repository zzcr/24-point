import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * 管理员单账号鉴权：口令 scrypt 哈希存环境变量（不进仓库），
 * 会话为 HMAC 签名 Cookie（HttpOnly/SameSite=Lax，HTTPS 下 Secure）。
 * 儿童端无账号红线不变——这只是运营者本人登录后台。
 */

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const expected = Buffer.from(parts[2]!, 'hex');
  const actual = scryptSync(password, parts[1]!, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function createSessionToken(secret: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ sub: 'admin', exp: now + SESSION_TTL_MS })).toString('base64url');
  const sig = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined, secret: string, now = Date.now()): boolean {
  if (!token) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub?: string; exp?: number };
    return data.sub === 'admin' && typeof data.exp === 'number' && data.exp > now;
  } catch {
    return false;
  }
}

/** 登录限流：同 IP 15 分钟内失败 5 次锁定 */
export class LoginRateLimiter {
  private readonly failures = new Map<string, { count: number; lockedUntil: number }>();

  constructor(
    private readonly maxFailures = 5,
    private readonly windowMs = 15 * 60 * 1000,
  ) {}

  isLocked(ip: string, now = Date.now()): boolean {
    const entry = this.failures.get(ip);
    return !!entry && entry.lockedUntil > now;
  }

  recordFailure(ip: string, now = Date.now()): void {
    const entry = this.failures.get(ip) ?? { count: 0, lockedUntil: 0 };
    entry.count += 1;
    if (entry.count >= this.maxFailures) {
      entry.lockedUntil = now + this.windowMs;
      entry.count = 0;
    }
    this.failures.set(ip, entry);
  }

  recordSuccess(ip: string): void {
    this.failures.delete(ip);
  }
}
