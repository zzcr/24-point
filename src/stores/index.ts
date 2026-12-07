import { createPinia } from 'pinia';
import { createDataServices } from '@/infrastructure/data';

export const pinia = createPinia();

/** 全应用共享的数据服务装配结果，测试可替换为内存实现。 */
export const dataServices = createDataServices();
export const sharedGameRepo = dataServices.game;
export const sharedActivityCache = dataServices.activity;
