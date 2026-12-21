import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// La redirection d'index.html ne sert qu'au fichier source servi tel quel ;
// elle ne doit jamais se retrouver dans une version compilée.
const sansRedirection = (): Plugin => ({
  name: 'sans-redirection-pages',
  apply: 'build',
  transformIndexHtml: (html) => html.replace(/\s*<script id="redirection-pages">[\s\S]*?<\/script>/, ''),
});

export default defineConfig({
  plugins: [react(), sansRedirection()],
  base: './',
});
