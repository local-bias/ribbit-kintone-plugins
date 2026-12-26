// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachMaximizedBoard } from './maximize-board';

const pressEscape = (init: KeyboardEventInit = {}) =>
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, ...init })
  );

describe('attachMaximizedBoard', () => {
  let element: HTMLElement;
  const onExit = vi.fn();

  beforeEach(() => {
    onExit.mockClear();
    element = document.createElement('div');
    element.showPopover = vi.fn();
    document.body.append(element);
    document.documentElement.style.scrollbarGutter = '';
  });

  afterEach(() => {
    element.remove();
  });

  it('最前面に表示して背面のスクロールを止め、解除するとすべて元に戻す', () => {
    const detach = attachMaximizedBoard(element, onExit);

    expect(element.getAttribute('popover')).toBe('manual');
    expect(element.showPopover).toHaveBeenCalledOnce();
    expect(document.documentElement.style.overflow).toBe('hidden');

    detach();
    expect(element.hasAttribute('popover')).toBe(false);
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.documentElement.style.scrollbarGutter).toBe('');
  });

  it('Esc で終了を通知し、解除後は反応しない', () => {
    const detach = attachMaximizedBoard(element, onExit);
    pressEscape();
    expect(onExit).toHaveBeenCalledOnce();

    detach();
    pressEscape();
    expect(onExit).toHaveBeenCalledOnce();
  });

  it('ボード内のダイアログが開いている間は、Esc をダイアログに譲る', () => {
    const detach = attachMaximizedBoard(element, onExit);
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    element.append(dialog);

    pressEscape();
    expect(onExit).not.toHaveBeenCalled();
    detach();
  });

  it('印刷中だけ通常の配置に戻す', () => {
    const detach = attachMaximizedBoard(element, onExit);

    window.dispatchEvent(new Event('beforeprint'));
    expect(element.hasAttribute('popover')).toBe(false);
    expect(document.documentElement.style.overflow).toBe('');

    window.dispatchEvent(new Event('afterprint'));
    expect(element.getAttribute('popover')).toBe('manual');
    expect(document.documentElement.style.overflow).toBe('hidden');
    detach();
  });

  it('ダイアログを開いたまま印刷しても、ボードをダイアログの手前に載せ直さない', () => {
    const detach = attachMaximizedBoard(element, onExit);
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    element.append(dialog);

    window.dispatchEvent(new Event('beforeprint'));
    window.dispatchEvent(new Event('afterprint'));

    expect(element.showPopover).toHaveBeenCalledOnce();
    detach();
  });

  it('隠れた背面だけを操作不可にし、もともと操作不可だった要素は解除後も保つ', () => {
    const header = document.createElement('header');
    const alreadyInert = document.createElement('aside');
    alreadyInert.inert = true;
    document.body.prepend(header, alreadyInert);

    const detach = attachMaximizedBoard(element, onExit);
    expect(header.inert).toBe(true);
    expect(element.inert).toBeFalsy();
    expect(document.body.inert).toBeFalsy();

    detach();
    expect(header.inert).toBe(false);
    expect(alreadyInert.inert).toBe(true);
    header.remove();
    alreadyInert.remove();
  });

  it('最前面に載せられなくても、非表示にせず固定配置で広げる', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    element.showPopover = vi.fn(() => {
      throw new Error('InvalidStateError');
    });

    const detach = attachMaximizedBoard(element, onExit);
    expect(element.hasAttribute('popover')).toBe(false);
    detach();
    expect(document.documentElement.style.overflow).toBe('');
  });
});
