import type { AppContent, ContentRepository } from '@/core/ports/contentRepository';
import { request, type RequestFn } from './request';

export interface HttpAdapterOptions {
  baseUrl: string;
  requestFn?: RequestFn;
}

/** 远端内容仓库：当前只定义契约，等待后台服务接入。 */
export class HttpContentRepository implements ContentRepository {
  private readonly baseUrl: string;
  private readonly requestFn: RequestFn;

  constructor(options: HttpAdapterOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.requestFn = options.requestFn ?? request;
  }

  async load(): Promise<AppContent> {
    return this.requestFn<AppContent>(`${this.baseUrl}/content`);
  }
}
