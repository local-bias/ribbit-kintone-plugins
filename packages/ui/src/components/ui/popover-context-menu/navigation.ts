/**
 * メニュー内のキー操作で、次に選ぶ項目の位置を返す。端で止まり、先頭と末尾をつなげない（Radix の既定と同じ）。
 *
 * @param current 今選ばれている項目の位置。選ばれていなければ -1
 * @param count 選べる項目の数
 * @returns 次に選ぶ項目の位置。移動のキーでない、または項目がなければ null
 */
export function getNextIndex(current: number, count: number, key: string): number | null {
  if (count === 0) {
    return null;
  }
  const last = count - 1;
  switch (key) {
    case 'ArrowDown':
      return current < 0 ? 0 : Math.min(current + 1, last);
    case 'ArrowUp':
      return current < 0 ? last : Math.max(current - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return null;
  }
}
