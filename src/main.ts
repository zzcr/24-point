import '@/styles/tokens.css';
import '@/styles/base.css';
import '@/styles/layout.css';
import '@/styles/components.css';
import '@/styles/puzzles.css';

import { createApp } from 'vue';
import App from '@/App.vue';
import { vImgFade } from '@/directives/imgFade';
import { router } from '@/router';
import { pinia } from '@/stores';

const app = createApp(App);
app.use(pinia);
app.use(router);
app.directive('img-fade', vImgFade);
app.mount('#app');
