import { describe, expect, it } from 'bun:test';
import { releaseNotes } from './release-notes.mjs';

const CHANGELOG = `# Changelog

## 3.11.0

### Nuevo

Texto de la 3.11.

## 3.10.8

### Arreglo

Texto de la 3.10.8.
`;

describe('releaseNotes', () => {
  it('la sección de la versión, sin el título y hasta la siguiente', () => {
    expect(releaseNotes(CHANGELOG, '3.11.0')).toBe('### Nuevo\n\nTexto de la 3.11.');
  });

  it('la última sección llega hasta el final', () => {
    expect(releaseNotes(CHANGELOG, '3.10.8')).toBe('### Arreglo\n\nTexto de la 3.10.8.');
  });

  it('no confunde versiones parecidas ni acepta una ausente', () => {
    expect(releaseNotes(CHANGELOG, '3.11')).toBeNull();
    expect(releaseNotes(CHANGELOG, '3.1.0')).toBeNull();
  });

  it('admite «v» y fecha en el título', () => {
    expect(releaseNotes('## v2.0.0 - 2026-12-09\n\nHola\n', '2.0.0')).toBe('Hola');
  });

  it('sección vacía = sin notas', () => {
    expect(releaseNotes('## 1.0.0\n\n## 0.9.0\nx', '1.0.0')).toBeNull();
  });
});
