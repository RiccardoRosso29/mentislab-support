// node ios/core/build.cjs → ios/core/dist/core.js (il motore in un file solo, da includere nell'app iOS)
const es = require('esbuild');
const fs = require('fs');
const empty = Object.fromEntries(['.jpg', '.png', '.webp', '.svg', '.bin'].map((e) => [e, 'empty']));
es.build({
  entryPoints: [__dirname + '/entry.ts'], bundle: true, format: 'iife', target: 'safari16', minify: true, logLevel: 'error', loader: empty,
  outfile: __dirname + '/dist/core.js',
  plugins: [{
    // le immagini le carica l'app nativa: le scorciatoie di Vite qui non servono
    name: 'vite',
    setup(b) {
      b.onLoad({ filter: /src\/.*\.tsx?$/ }, (a) => ({
        contents: fs.readFileSync(a.path, 'utf8').replace(/import\.meta\.glob(<[^(]*>)?\([^)]*\)/g, '({})').replace(/import\.meta\.env/g, '({})'),
        loader: a.path.endsWith('x') ? 'tsx' : 'ts',
      }));
    },
  }],
}).catch(() => process.exit(1));
