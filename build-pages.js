/* Génère docs/ : version statique (GitHub Pages) de l'application. */
const fs = require('fs');
const path = require('path');

const root = __dirname;
const src = path.join(root, 'public');
const dst = path.join(root, 'docs');

fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
fs.writeFileSync(path.join(dst, '.nojekyll'), '');

console.log('docs/ généré depuis public/ (' + fs.readdirSync(dst).length + ' entrées)');
