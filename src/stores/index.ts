import { createPinia } from 'pinia';
import { GameRepository } from '@/infrastructure/storage/repository';

export const pinia = createPinia();
export const sharedGameRepo = new GameRepository();
