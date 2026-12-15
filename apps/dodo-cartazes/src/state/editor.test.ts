import { describe, expect, it } from 'vitest';
import { editorReducer, initialState } from './editor';

describe('editor', () => {
  it('modo "mesmo produto" replica em todos os espaços', () => {
    let s = initialState();
    s = editorReducer(s, { type: 'format', format: 'quarters' });
    s = editorReducer(s, { type: 'sameForAll', on: true });
    s = editorReducer(s, { type: 'edit', patch: { name: 'tomate', price: 499 } });
    expect(s.sheet.slots.map((p) => p?.name)).toEqual(['TOMATE', 'TOMATE', 'TOMATE', 'TOMATE']);
  });
  it('produtos diferentes por espaço e troca de posição pela pré-visualização', () => {
    let s = initialState();
    s = editorReducer(s, { type: 'format', format: 'quarters' });
    s = editorReducer(s, { type: 'edit', patch: { name: 'tomate', price: 499 } });
    s = editorReducer(s, { type: 'select', index: 1 });
    s = editorReducer(s, { type: 'edit', patch: { name: 'cebola', price: 599 } });
    s = editorReducer(s, { type: 'startSwap' });
    expect(s.swapFrom).toBe(1);
    s = editorReducer(s, { type: 'select', index: 3 });
    expect(s.sheet.slots.map((p) => p?.name ?? null)).toEqual(['TOMATE', null, null, 'CEBOLA']);
    expect(s.selected).toBe(3);
  });
  it('troca direta em formatos de dois espaços', () => {
    let s = initialState();
    s = editorReducer(s, { type: 'format', format: 'half-top-bottom' });
    s = editorReducer(s, { type: 'edit', patch: { name: 'ovo' } });
    s = editorReducer(s, { type: 'startSwap' });
    expect(s.sheet.slots[1]?.name).toBe('OVO');
    expect(s.selected).toBe(1);
  });
});
