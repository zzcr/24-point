import '@/styles/tokens.css';
import '@/styles/theme.css';
import '@/styles/base.css';
import '@/styles/layout.css';
import '@/styles/components.css';
import '@/styles/puzzles.css';
import '@/styles/games.css';
import '@/styles/mobile-explore-sheet.css';

import { createApp } from 'vue';
import App from '@/App.vue';
import { vImageViewer } from '@/directives/imageViewer';
import { vImgFade } from '@/directives/imgFade';
import { registerServiceWorker } from '@/infrastructure/pwa/registerServiceWorker';
import { router } from '@/router';
import { dataServices, pinia } from '@/stores';
import { loadContentCatalog } from '@/application/contentCatalog';

async function bootstrap(): Promise<void> {
  try {
    await loadContentCatalog(dataServices.content);
  } catch (error) {
    console.error('内容加载失败', error);
    const root = document.querySelector('#app');
    if (root) {
      root.innerHTML =
        '<div class="boot-error" role="alert"><strong>内容加载失败</strong><span>请检查网络后刷新页面重试。</span></div>';
    }
    return;
  }

  const app = createApp(App);
  app.use(pinia);
  app.use(router);
  app.directive('img-fade', vImgFade);
  app.directive('image-viewer', vImageViewer);
  app.mount('#app');
  registerServiceWorker();
}

void bootstrap();
