import { ofetch } from 'ofetch';

export type RequestFn = typeof ofetch;

/** 未来接入后台时统一在此补充鉴权、重试与错误映射。 */
export const request: RequestFn = ofetch;
