/**
 * Notas de una versión: la sección `## <versión>` de CHANGELOG.md, sin el
 * título, hasta la siguiente `## `. La usa el workflow de release.
 *
 *   node scripts/release-notes.mjs 3.11.0 > notas.md
 *
 * Sale con código 1 si la versión no tiene sección o está vacía: así una
 * release nunca se publica sin notas.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function releaseNotes(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const esc = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const head = new RegExp(`^##\\s+v?${esc}\\s*(?:[-–—(].*)?$`);
  const start = lines.findIndex(l => head.test(l));
  if (start === -1) return null;
  let end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  if (end === -1) end = lines.length;
  const body = lines.slice(start + 1, end).join('\n').trim();
  return body || null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = process.argv[2];
  if (!version) {
    console.error('Uso: node scripts/release-notes.mjs <versión> [CHANGELOG.md]');
    process.exit(2);
  }
  const notes = releaseNotes(readFileSync(process.argv[3] ?? 'CHANGELOG.md', 'utf8'), version);
  if (!notes) {
    console.error(`CHANGELOG.md no tiene notas para la versión ${version}.`);
    process.exit(1);
  }
  process.stdout.write(notes + '\n');
}
