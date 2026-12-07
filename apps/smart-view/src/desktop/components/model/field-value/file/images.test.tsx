// @vitest-environment happy-dom
import { downloadFile, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { createStore, Provider } from 'jotai';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import ViewCardImage from '../../view-card/image';
import Images from './images';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  downloadFile: vi.fn(async () => new Blob(['image'])),
}));

/** 監視中の要素ごとに、画面に入ったことを通知できる IntersectionObserver のスタブ */
const observed = new Map<Element, IntersectionObserverCallback>();
class IntersectionObserverStub {
  constructor(private readonly callback: IntersectionObserverCallback) {}
  observe(element: Element) {
    observed.set(element, this.callback);
  }
  disconnect() {
    for (const [element, callback] of observed) {
      if (callback === this.callback) {
        observed.delete(element);
      }
    }
  }
}

const enterViewport = () =>
  act(async () => {
    for (const [element, callback] of [...observed]) {
      callback(
        [{ isIntersecting: true, target: element } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
    }
  });

const file = (fileKey: string): kintoneAPI.field.File['value'][number] => ({
  contentType: 'image/png',
  fileKey,
  name: `${fileKey}.png`,
  size: '1',
});

describe('画像の遅延取得', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    observed.clear();
    vi.stubGlobal('IntersectionObserver', IntersectionObserverStub);
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:image');
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.mocked(downloadFile).mockClear();
  });

  const render = (element: React.ReactNode) =>
    act(async () => {
      root.render(<Provider store={createStore()}>{element}</Provider>);
    });

  test('印刷の直前に、画面に入っていない画像も取得し始める', async () => {
    await render(<Images files={[file('a'), file('b')]} />);

    await act(async () => {
      window.dispatchEvent(new Event('beforeprint'));
    });

    expect(downloadFile).toHaveBeenCalledTimes(2);
    expect(container.querySelectorAll('img')).toHaveLength(2);
  });

  test('一覧の画像は、画面に入るまで取得しない', async () => {
    await render(<Images files={[file('a'), file('b')]} />);

    expect(downloadFile).not.toHaveBeenCalled();
    expect(container.querySelector('img')).toBeNull();
    expect(observed.size).toBe(2);

    await enterViewport();

    expect(downloadFile).toHaveBeenCalledTimes(2);
    expect(container.querySelectorAll('img')).toHaveLength(2);
    // 一度画面に入った画像は監視をやめる
    expect(observed.size).toBe(0);
  });

  test('カード表示の画像も、画面に入るまで取得しない', async () => {
    await render(<ViewCardImage file={file('card')} />);

    expect(downloadFile).not.toHaveBeenCalled();

    await enterViewport();

    expect(downloadFile).toHaveBeenCalledTimes(1);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('blob:image');
  });

  test('IntersectionObserver が無い環境では、すぐに取得する', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);

    await render(<Images files={[file('c')]} />);

    expect(downloadFile).toHaveBeenCalledTimes(1);
  });
});
