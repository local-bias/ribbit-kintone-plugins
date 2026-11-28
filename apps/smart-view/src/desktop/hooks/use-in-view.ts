import { useCallback, useState } from 'react';

/** 画面に入る少し前から取得を始め、スクロールしたときに空白が見えにくくする */
const ROOT_MARGIN = '200px';

/**
 * 要素が一度でも画面に入ったかを返す
 *
 * 画像の取得を画面に入ってから始めるために使う。`<img loading='lazy'>` は、画像を Blob として
 * 取得してから URL を渡す場合には効かないため、取得自体を遅らせる。
 * 一度画面に入った後は監視をやめる。IntersectionObserver を使えない環境では、すぐに true になる
 *
 * 印刷では画面に入っていない行も出力するため、印刷の直前にも true にする
 * (取得は非同期のため、取得が間に合わなかった画像は印刷し直したときに出力される)
 */
export const useInView = <T extends Element>(): [ref: (element: T | null) => void, boolean] => {
  const [inView, setInView] = useState(false);

  const ref = useCallback(
    (element: T | null) => {
      if (!element || inView) {
        return;
      }
      if (typeof IntersectionObserver === 'undefined') {
        setInView(true);
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer.disconnect();
            setInView(true);
          }
        },
        { rootMargin: ROOT_MARGIN }
      );
      const onBeforePrint = () => setInView(true);
      observer.observe(element);
      window.addEventListener('beforeprint', onBeforePrint);
      return () => {
        observer.disconnect();
        window.removeEventListener('beforeprint', onBeforePrint);
      };
    },
    [inView]
  );

  return [ref, inView];
};
