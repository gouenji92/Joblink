import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const html = readFileSync('web/index.html', 'utf8');
const samples = JSON.parse(readFileSync('server/samples.json', 'utf8'));
const stylesCss = [
  readFileSync('web/styles.css', 'utf8'),
  readFileSync('web/banner.css', 'utf8'),
  readFileSync('web/auth.css', 'utf8'),
].join('\n');
const assets = {
  '/admin.js': ['text/javascript',readFileSync('web/admin.js','utf8')],
  '/styles.css': ['text/css', stylesCss],
  '/education.json': ['application/json', readFileSync('server/education.json', 'utf8')],
  '/app.js': ['text/javascript', readFileSync('web/dossier.js','utf8')+'\n'+readFileSync('web/free.js','utf8')+'\n'+readFileSync('web/app.js', 'utf8')],
};
const server = readFileSync('server/worker.mjs', 'utf8');
mkdirSync('dist/server', { recursive: true });
writeFileSync('dist/server/index.js', 'const html = ' + JSON.stringify(html) + ';\nconst samples = ' + JSON.stringify(samples) + ';\n' + 'const assets = ' + JSON.stringify(assets) + ';\n' + server);
