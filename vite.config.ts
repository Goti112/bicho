import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{ // apunta en sw.js los archivos de esta versión, para que funcione sin conexión desde la primera visita
    name: 'sin-conexion', apply: 'build',
    writeBundle(o, bundle) {
      if (!bundle['index.html']) return;
      const list = ['./', ...Object.keys(bundle).filter(f => f !== 'index.html' && !/hebrew/.test(f)).map(f => `./${f}`), './icon-192.png', './manifest.webmanifest'];
      const at = `${o.dir}/sw.js`, id = createHash('sha1').update(list.join() + readFileSync(`${o.dir}/index.html`)).digest('hex').slice(0, 8);
      writeFileSync(at, readFileSync(at, 'utf8').replace("'__ID__'", JSON.stringify(id)).replace("['__LIST__']", JSON.stringify(list)));
    },
  }],
});
