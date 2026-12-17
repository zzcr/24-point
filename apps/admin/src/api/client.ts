import { ApiErrorSchema } from '@starsprout/shared';

/** 统一 API 错误：status + 服务端 code/message，视图层只处理这一类 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let onUnauthorized: (() => void) | null = null;

/** 登录态失效（401）统一回调，由 session store 注册，避免各视图重复处理 */
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      ...init,
    });
  } catch {
    throw new ApiError(0, 'network', '网络连接失败，请确认服务已启动');
  }
  if (res.status === 401) onUnauthorized?.();
  if (!res.ok) {
    let code = 'http_error';
    let message = `请求失败（${res.status}）`;
    try {
      const parsed = ApiErrorSchema.safeParse(await res.json());
      if (parsed.success) {
        code = parsed.data.error.code;
        message = parsed.data.error.message;
      }
    } catch {
      /* 非 JSON 错误体保留默认文案 */
    }
    throw new ApiError(res.status, code, message);
  }
  return (await res.json()) as T;
}
