import {defineConfig} from 'vite';
import netlify from '@netlify/vite-plugin';

// The Netlify plugin runs the backend functions and a local photo store during `pnpm dev`.
export default defineConfig({plugins:[netlify()]});
