// src/reimei/*.js をまとめて reimei/index.html（1ファイル）を作る:  npm ci && npm run build
import { build } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = new URL('.', import.meta.url), out = new URL('../../reimei/', here);
const r = await build({ entryPoints: [new URL('main.js', here).pathname], bundle: true, minify: true, format: 'esm', target: 'es2022', charset: 'utf8', legalComments: 'none', write: false });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'), html = readFileSync(new URL('template.html', here), 'utf8').replace('/*GAME*/', () => '/* three.js (MIT) https://threejs.org を含む */' + js);
mkdirSync(out, { recursive: true }); writeFileSync(new URL('index.html', out), html); console.log((html.length / 1024 | 0) + ' KB -> reimei/index.html');
