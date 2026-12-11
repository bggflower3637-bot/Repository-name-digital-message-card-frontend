import {defineConfig,loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
import devProxy from './tools/dev-proxy.cjs';

export default defineConfig(({mode})=>{
 const env=loadEnv(mode,process.cwd(),'REACT_APP_');
 // Preserve existing public deployment variables. Never expose the whole environment.
 const define=Object.fromEntries(['REACT_APP_API_BASE','REACT_APP_API_URL','REACT_APP_ENABLE_LIVE_CHECKOUT'].map(key=>['process.env.'+key,JSON.stringify(env[key]||'')]));
 return {
  plugins:[react(),{name:'dmc-local-api',configureServer(server){devProxy(server.middlewares);}}],
  define,
  build:{outDir:'build',target:['es2020','safari14'],sourcemap:false},
  server:{host:'127.0.0.1'},
  preview:{host:'127.0.0.1'},
  test:{globals:true,environment:'jsdom',setupFiles:['./src/setupTests.js'],include:['src/**/*.test.jsx'],environmentOptions:{jsdom:{url:'http://localhost:3000'}}}
 };
});
