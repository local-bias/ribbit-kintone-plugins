import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installPopoverStub } from './test-utils';
import { hideFromTopLayer, raiseInTopLayer, showInTopLayer } from './top-layer';

function popoverEl(): HTMLElement {
  const el = document.createElement('div');
  el.setAttribute('popover', 'manual');
  document.body.appendChild(el);
  return el;
}

afterEach(() => document.body.replaceChildren());

describe('Popover API がある環境', () => {
  let stub: ReturnType<typeof installPopoverStub>;
  beforeEach(() => (stub = installPopoverStub()));
  afterEach(() => stub.restore());

  it('載せる/降ろすは冪等で、新たに載せたときだけ true を返す', () => {
    const el = popoverEl();

    expect(showInTopLayer(el)).toBe(true);
    expect(showInTopLayer(el)).toBe(false);
    hideFromTopLayer(el);
    hideFromTopLayer(el);
    expect(stub.order).toEqual([]);
  });

  it('載せ直すと最前面に移る', () => {
    const a = popoverEl();
    const b = popoverEl();
    showInTopLayer(a);
    showInTopLayer(b);

    raiseInTopLayer(a);
    expect(stub.order).toEqual([b, a]);
  });

  it('未接続・popover 属性なしの要素は載せない', () => {
    const detached = document.createElement('div');
    detached.setAttribute('popover', 'manual');
    const plain = document.createElement('div');
    document.body.appendChild(plain);

    expect(showInTopLayer(detached)).toBe(false);
    expect(showInTopLayer(plain)).toBe(false);
    raiseInTopLayer(plain);
    expect(stub.order).toEqual([]);
  });
});

describe('Popover API が無い環境', () => {
  it('何もせず例外も投げない', () => {
    const el = popoverEl();
    expect(showInTopLayer(el)).toBe(false);
    expect(() => hideFromTopLayer(el)).not.toThrow();
    expect(() => raiseInTopLayer(el)).not.toThrow();
  });
});
