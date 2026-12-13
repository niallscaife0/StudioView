/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { execFileSync } from 'node:child_process';
import react from '@vitejs/plugin-react';

function basisCsp(){
  return {
    name:'basis-static-bindings',
    enforce:'pre' as const,
    transform(code:string,id:string){
      if(!id.split('?')[0].endsWith('/ktx2-encoder/dist/basis/basis_encoder.js')) return;
      const bindings=execFileSync(process.execPath,['scripts/basis-bindings.mjs'],{encoding:'utf8'});
      return bindings+'\nfunction bindStatic(...args){const fn=bindings.get(args.join("|"));if(!fn)throw Error("Unknown Basis binding");return fn;}\n'+code.replaceAll('new Function(', 'bindStatic(');
    }
  };
}

export default defineConfig({
  optimizeDeps: { exclude: ['ktx2-encoder'], include: ['@gltf-transform/core','@gltf-transform/extensions'] },
  plugins: [react(),basisCsp()],
  worker: {plugins:()=>[basisCsp()]},
  build: { sourcemap: false },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
