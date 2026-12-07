import { describe, expect, it } from 'vitest';
import {
  HttpActivityCacheRepository,
  HttpContentRepository,
  HttpGameRepository,
  IndexedDbGameRepository,
  LocalActivityCacheRepository,
  MockContentRepository,
  createDataServices,
} from '@/infrastructure/data';

describe('createDataServices', () => {
  it('uses local mock data by default', () => {
    const services = createDataServices();

    expect(services.content).toBeInstanceOf(MockContentRepository);
    expect(services.game).toBeInstanceOf(IndexedDbGameRepository);
    expect(services.activity).toBeInstanceOf(LocalActivityCacheRepository);
  });

  it('switches every port to http adapters when requested', () => {
    const services = createDataServices({
      contentSource: 'http',
      userDataSource: 'http',
      apiBaseUrl: 'https://example.com/api/',
    });

    expect(services.content).toBeInstanceOf(HttpContentRepository);
    expect(services.game).toBeInstanceOf(HttpGameRepository);
    expect(services.activity).toBeInstanceOf(HttpActivityCacheRepository);
  });

  it('allows mixing a remote content source with local player data', () => {
    const services = createDataServices({
      contentSource: 'http',
      userDataSource: 'local',
    });

    expect(services.content).toBeInstanceOf(HttpContentRepository);
    expect(services.game).toBeInstanceOf(IndexedDbGameRepository);
    expect(services.activity).toBeInstanceOf(LocalActivityCacheRepository);
  });
});
