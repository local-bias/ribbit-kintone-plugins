import { describe, expect, test } from 'vitest';
import { withLeaveGuard } from './leave-guard';

/** ページを離れようとしたときのイベントを発生させ、離脱が止められたかを返します */
const tryToLeave = (): boolean => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

describe('withLeaveGuard', () => {
  test('処理の実行中は、ページを離れる操作を確認させる', async () => {
    let preventedDuringTask = false;

    await withLeaveGuard(async () => {
      preventedDuringTask = tryToLeave();
    });

    expect(preventedDuringTask).toBe(true);
  });

  test('処理が終わったら、ページを離れる操作を妨げない', async () => {
    await withLeaveGuard(async () => undefined);

    expect(tryToLeave()).toBe(false);
  });

  test('処理が失敗しても、ガードを解除してエラーをそのまま投げる', async () => {
    const error = new Error('失敗');

    await expect(
      withLeaveGuard(async () => {
        throw error;
      })
    ).rejects.toBe(error);
    expect(tryToLeave()).toBe(false);
  });

  test('重なって実行された場合、先に終わった処理が他の処理のガードを外さない', async () => {
    let finishLong: () => void = () => undefined;
    const long = withLeaveGuard(
      () =>
        new Promise<void>((resolve) => {
          finishLong = resolve;
        })
    );

    await withLeaveGuard(async () => undefined);
    expect(tryToLeave()).toBe(true);

    finishLong();
    await long;
    expect(tryToLeave()).toBe(false);
  });

  test('処理の戻り値をそのまま返す', async () => {
    await expect(withLeaveGuard(async () => 42)).resolves.toBe(42);
  });
});
