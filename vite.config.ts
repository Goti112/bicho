import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// dónde va a estar publicada: Vercel lo dice al compilar; en otro sitio, SITE_URL=https://…
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const site = env.SITE_URL ?? (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`);

export default defineConfig({
  build: { target: ['es2022', 'safari15.4'], cssTarget: 'safari15.4' }, // con lo que trae Vite, los estilos de móvil no valen por debajo de iOS 16.4
  plugins: [{ // WhatsApp y compañía solo enseñan la portada si su dirección está completa
    name: 'portada', apply: 'build',
    transformIndexHtml: html => site ? html.replace('content="/portada.jpg"', `content="${site.replace(/\/$/, '')}/portada.jpg"`) : html,
  }, { // apunta en sw.js los archivos de esta versión, para que funcione sin conexión desde la primera visita
    name: 'sin-conexion', apply: 'build',
    writeBundle(o, bundle) {
      if (!bundle['index.html']) return;
      const list = ['./', ...Object.keys(bundle).filter(f => f !== 'index.html' && !/hebrew/.test(f)).map(f => `./${f}`), './icon-192.png', './manifest.webmanifest'];
      const at = `${o.dir}/sw.js`, id = createHash('sha1').update(list.join() + readFileSync(`${o.dir}/index.html`)).digest('hex').slice(0, 8);
      writeFileSync(at, readFileSync(at, 'utf8').replace("'__ID__'", JSON.stringify(id)).replace("['__LIST__']", JSON.stringify(list)));
    },
  }],
});
