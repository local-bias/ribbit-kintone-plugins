import { type RefObject, useEffect, useRef } from 'react';

/**
 * ResizeObserverで固定列の左オフセットを計測し、
 * CSS custom propertiesとしてテーブル要素に設定するhook。
 *
 * スクロールイベントは使用せず、サイズ変更時のみ発火するためパフォーマンスへの影響を抑える
 */
export function useFrozenColumnOffsets(
  tableRef: RefObject<HTMLTableElement | null>,
  frozenFieldCount: number
): void {
  const observerRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    const table = tableRef.current;
    if (!table || frozenFieldCount <= 0) {
      return;
    }

    const headerRow = table.querySelector('thead tr');
    if (!headerRow) {
      return;
    }

    const totalFrozenCells = frozenFieldCount + 1; // +1 for detail cell

    const measure = () => {
      const ths = headerRow.querySelectorAll('th');
      let cumulativeLeft = 0;

      for (let i = 0; i < totalFrozenCells && i < ths.length; i++) {
        const th = ths[i];
        if (!th) {
          break;
        }
        table.style.setProperty(`--frozen-left-${i}`, `${cumulativeLeft}px`);
        cumulativeLeft += th.getBoundingClientRect().width;
      }
    };

    measure();

    observerRef.current = new ResizeObserver(measure);
    const ths = headerRow.querySelectorAll('th');
    for (let i = 0; i < totalFrozenCells && i < ths.length; i++) {
      const th = ths[i];
      if (!th) {
        break;
      }
      observerRef.current.observe(th);
    }

    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, [tableRef, frozenFieldCount]);
}
