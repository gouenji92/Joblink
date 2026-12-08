import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

mkdirSync('php/data', { recursive: true });
copyFileSync('server/samples.json', 'php/data/samples.json');
copyFileSync('server/education.json', 'php/education.json');

const stylesCss = [
  readFileSync('web/styles.css', 'utf8'),
  readFileSync('web/banner.css', 'utf8'),
  readFileSync('web/auth.css', 'utf8'),
].join('\n');

writeFileSync('php/styles.css', stylesCss);

const adminJs = readFileSync('web/admin.js', 'utf8')
  .replaceAll("'/api/admin'", "'/api/admin.php'")
  .replaceAll("'/api/state'", "'/api/state.php'");
writeFileSync('php/admin.js', adminJs);

const dossierJs = readFileSync('web/dossier.js', 'utf8')
  .replaceAll("'/api/dossier'", "'/api/dossier.php'");
const freeJs = readFileSync('web/free.js', 'utf8');
const appJs = readFileSync('web/app.js', 'utf8')
  .replaceAll("'/api/state'", "'/api/state.php'")
  .replace(/loadState\(\);\s*$/, '');
const authJs = readFileSync('web/auth.js', 'utf8');

writeFileSync(
  'php/app.js',
  dossierJs + '\n' + freeJs + '\n' + appJs + '\n' + authJs + '\nloadState();\n'
);

console.log('Built PHP frontend assets into php/');
