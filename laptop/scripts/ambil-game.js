const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), beside = path.join(root, '..', 'solace game'), from = fs.existsSync(beside) ? beside : path.join(root, '..'), to = path.join(root, 'game', 'index.html');
const src = path.join(from, 'Solace.html');
if (fs.existsSync(src)) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(src, to);
  const v = JSON.parse(fs.readFileSync(path.join(from, 'package.json'), 'utf8')).version, f = path.join(root, 'package.json'), p = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (p.version !== v) { p.version = v; fs.writeFileSync(f, JSON.stringify(p, null, 2) + '\n'); }
  console.log('Game diambil dari solace game, versi ' + v);
} else if (fs.existsSync(to)) console.log('Folder solace game tidak ada, memakai game yang sudah tersimpan di sini.');
else { console.error('Tidak ketemu: ' + src); process.exit(1); }
