// Kopiuje grę z ../owce (wersja ze strony hypers.tech/owce) do www/ (webDir Capacitora).
// Jedno źródło prawdy: zmiany w grze rób w owce/, potem `npm run sync`.
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, '..', 'owce');
const out = join(root, 'www');

if (!existsSync(join(src, 'index.html'))) {
  console.error('Nie znaleziono gry w ' + src);
  process.exit(1);
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true });
console.log('Skopiowano grę: ' + src + ' -> ' + out);
