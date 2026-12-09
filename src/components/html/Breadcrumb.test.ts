import { describe, expect, it } from 'bun:test';
import { collapseBreadcrumb } from './Breadcrumb';

const items = ['Inicio', 'A', 'B', 'C', 'Actual'];

describe('collapseBreadcrumb', () => {
  it('sin colapsar si cabe o con maxItems 0', () => {
    expect(collapseBreadcrumb(items, 5)).toEqual(items);
    expect(collapseBreadcrumb(items, 0)).toEqual(items);
  });

  it('colapsa el centro y conserva origen y destino', () => {
    expect(collapseBreadcrumb(items, 4)).toEqual(['Inicio', 'ellipsis', 'C', 'Actual']);
    expect(collapseBreadcrumb(items, 3)).toEqual(['Inicio', 'ellipsis', 'Actual']);
  });

  it('con 1 o 2 huecos la página actual no desaparece', () => {
    expect(collapseBreadcrumb(items, 2)).toEqual(['ellipsis', 'Actual']);
    expect(collapseBreadcrumb(items, 1)).toEqual(['Actual']);
  });
});
