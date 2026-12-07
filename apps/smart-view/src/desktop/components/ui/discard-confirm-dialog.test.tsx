// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@/lib/i18n';
import { useDiscardGuard } from './discard-confirm-dialog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type HarnessProps = {
  open: boolean;
  onClose: () => void;
  shouldConfirm: () => boolean;
  isBusy?: () => boolean;
};

let requestClose: () => void = () => {};

function Harness(props: HarnessProps) {
  const guard = useDiscardGuard(props);
  requestClose = guard.requestClose;
  return <>{guard.confirmDialog}</>;
}

const findButton = (label: string) =>
  [...document.querySelectorAll('button')].find((button) => button.textContent === label);

const isConfirmShown = () => !!findButton(t('desktop.app.discardConfirm.discard'));

describe('useDiscardGuard', () => {
  let container: HTMLDivElement;
  let root: Root;

  const render = (props: HarnessProps) =>
    act(() => {
      root.render(<Harness {...props} />);
    });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  test('未保存の変更がなければ、確認せずに閉じる', () => {
    const onClose = vi.fn();
    render({ open: true, onClose, shouldConfirm: () => false });

    act(() => requestClose());

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(isConfirmShown()).toBe(false);
  });

  test('未保存の変更があれば確認し、破棄を選んだ場合だけ閉じる', () => {
    const onClose = vi.fn();
    render({ open: true, onClose, shouldConfirm: () => true });

    act(() => requestClose());
    expect(onClose).not.toHaveBeenCalled();
    expect(isConfirmShown()).toBe(true);

    act(() => findButton(t('desktop.app.discardConfirm.discard'))?.click());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('編集の継続を選んだ場合は閉じない', () => {
    const onClose = vi.fn();
    render({ open: true, onClose, shouldConfirm: () => true });

    act(() => requestClose());
    act(() => findButton(t('desktop.app.discardConfirm.continue'))?.click());

    expect(onClose).not.toHaveBeenCalled();
  });

  test('保存中は閉じる操作を受け付けない', () => {
    const onClose = vi.fn();
    render({ open: true, onClose, shouldConfirm: () => false, isBusy: () => true });

    act(() => requestClose());

    expect(onClose).not.toHaveBeenCalled();
    expect(isConfirmShown()).toBe(false);
  });

  test('確認中に別の経路で閉じた場合、次に開いたときに確認を残さない', () => {
    // ダイアログの閉じるアニメーションの完了を待つため、タイマーを進められるようにする
    vi.useFakeTimers();
    try {
      const props = { onClose: vi.fn(), shouldConfirm: () => true };
      render({ ...props, open: true });
      act(() => requestClose());
      expect(isConfirmShown()).toBe(true);

      // 保存完了などで編集画面が閉じられ、その後に再度開かれた
      render({ ...props, open: false });
      act(() => vi.runAllTimers());
      render({ ...props, open: true });
      act(() => vi.runAllTimers());

      expect(isConfirmShown()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
