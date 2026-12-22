import { build } from 'esbuild'; import fs from 'fs';
const dev = process.argv.includes('--dev'); fs.mkdirSync('dist', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, format: 'esm', outfile: 'dist/app.js', minify: !dev, sourcemap: false, target: ['es2022'], loader: { '.json': 'json', '.bin': 'binary', '.png': 'dataurl' }, legalComments: 'none' });
for (const f of ['index.html', 'style.css']) if (fs.existsSync('src/' + f)) fs.copyFileSync('src/' + f, 'dist/' + f);
fs.cpSync('static', 'dist', { recursive: true }); console.log('built', (fs.statSync('dist/app.js').size / 1024).toFixed(0) + ' kB');
