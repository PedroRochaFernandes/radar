/** Ponto de entrada do app no navegador. */
import { init } from './app/index.js';

init();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* sem instalação offline: o app segue funcionando */ });
  });
}
