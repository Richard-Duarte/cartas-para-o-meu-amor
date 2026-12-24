import { defineConfig } from 'vite';
// cache próprio: sem isso este servidor e o do site sobrescrevem as dependências um do outro
export default defineConfig({ root: import.meta.dirname, cacheDir: '../node_modules/.vite-modelagem', publicDir: '../public', server: { port: 5199, strictPort: true, fs: { allow: ['..'] } } });
