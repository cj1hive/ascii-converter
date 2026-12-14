// Copies the web app into desktop/app so it is packed into the installer
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const target = path.join(__dirname, '..', 'app');

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });

for (const item of ['index.html', 'css', 'js']) {
  fs.cpSync(path.join(root, item), path.join(target, item), { recursive: true });
}
console.log('Copied the web app to', target);
