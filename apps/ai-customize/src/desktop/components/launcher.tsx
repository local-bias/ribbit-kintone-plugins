import { useAtom } from 'jotai';
import { useCallback, useRef } from 'react';
import { panelStateAtom } from '../states/launcher';
import { LauncherButton } from './launcher-button';
import { Panel } from './panel';
import { useUnsavedGuard } from './use-unsaved-guard';

/**
 * 画面右下の起動ボタンと管理ドロワー
 *
 * アイコンクリックで直接ドロワー（60svw × 100svh）を開閉する。
 * ドロワーを閉じた直後に起動ボタンが再マウントされたらフォーカスを戻す。
 */
export function Launcher() {
  const shouldFocusButtonRef = useRef(false);
  const [panel, setPanel] = useAtom(panelStateAtom);
  const guardUnsaved = useUnsavedGuard();

  const attachButtonRef = useCallback((node: HTMLButtonElement | null) => {
    if (node && shouldFocusButtonRef.current) {
      shouldFocusButtonRef.current = false;
      node.focus();
    }
  }, []);

  const handleToggle = () => {
    if (panel.open) {
      if (guardUnsaved()) {
        shouldFocusButtonRef.current = true;
        setPanel({ open: false });
      }
      return;
    }
    setPanel({ open: true });
  };

  return (
    <>
      {!panel.open && (
        <LauncherButton ref={attachButtonRef} expanded={panel.open} onClick={handleToggle} />
      )}
      {panel.open && (
        <Panel
          onClosed={() => {
            shouldFocusButtonRef.current = true;
          }}
        />
      )}
    </>
  );
}
