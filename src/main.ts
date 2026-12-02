import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/styles/layout.css';
import './ui/styles/components.css';

import { Star24App } from './ui/app';

const appRoot = document.getElementById('app');
if (!appRoot) {
  throw new Error('Missing #app root container');
}

const app = new Star24App(appRoot);
void app.mount();
