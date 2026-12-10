import type { AppContent, ContentModuleContent, ContentModuleKey, ContentRepository } from '@/core/ports/contentRepository';
import { request, type RequestFn } from './request';

export interface HttpAdapterOptions {
  baseUrl: string;
  requestFn?: RequestFn;
}

/** 远端内容仓库：当前只定义契约，等待后台服务接入。 */
export class HttpContentRepository implements ContentRepository {
  private readonly baseUrl: string;
  private readonly requestFn: RequestFn;
  private fullContentPromise: Promise<AppContent> | null = null;

  constructor(options: HttpAdapterOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.requestFn = options.requestFn ?? request;
  }

  async load(): Promise<AppContent> {
    return this.requestFn<AppContent>(`${this.baseUrl}/content`);
  }

  /**
   * 远端暂无按模块拆分的接口：首次按模块取数时拉一次全量目录并缓存，
   * 之后各模块直接取缓存分片；待后台提供分模块接口后再改为按模块请求。
   */
  async loadModule<K extends ContentModuleKey>(key: K): Promise<ContentModuleContent[K]> {
    if (!this.fullContentPromise) {
      this.fullContentPromise = this.load();
    }
    const content = await this.fullContentPromise;
    return content[key];
  }
}
