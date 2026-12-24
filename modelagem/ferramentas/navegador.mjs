/** Abre o navegador dos testes de imagem: com a placa de vídeo no Mac, por software no Linux (mais lento, mesma imagem). */
import { chromium } from 'playwright';
const SOM = '--autoplay-policy=no-user-gesture-required';
export const abrir = () => process.platform === 'darwin'
  ? chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', SOM] })
  : chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', SOM] });
