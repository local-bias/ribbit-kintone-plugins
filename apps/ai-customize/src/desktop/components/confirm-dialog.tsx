import { ConfirmDialog } from '@repo/design-system';
import { type ReactNode, useCallback, useRef, useState } from 'react';
import { t } from '@/lib/i18n';
import { isTrustedEvent } from './use-edit-action';

export type ConfirmRequest = {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  /** 取り消せない・広く影響する操作。確定ボタンを警告色にする */
  danger?: boolean;
};

/**
 * 確認ダイアログを開き、確定したかを`Promise`で返すフック
 *
 * 権限の付与・公開・削除のように、取り消しにくい操作の前に使う。
 * HTML 標準 `<dialog>` の Top Layer で描画されるため、`Escape`はダイアログが先に受け取りドロワーまで閉じない
 */
export const useConfirm = (): [(request: ConfirmRequest) => Promise<boolean>, ReactNode] => {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

  const confirm = useCallback(
    (next: ConfirmRequest) =>
      new Promise<boolean>((resolve) => {
        resolveRef.current?.(false);
        resolveRef.current = resolve;
        setRequest(next);
      }),
    []
  );

  const close = (confirmed: boolean) => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
    setRequest(null);
  };

  const dialog = (
    <ConfirmDialog
      open={request !== null}
      title={request?.title ?? ''}
      confirmLabel={request?.confirmLabel}
      cancelLabel={t('desktop.common.cancel')}
      closeLabel={t('desktop.panel.close')}
      tone={request?.danger ? 'destructive' : 'primary'}
      onClose={() => close(false)}
      onConfirm={(event) => {
        // アセットのコードが`.click()`で自分の権限付与を承認できないようにする
        if (isTrustedEvent(event)) close(true);
      }}
    >
      {request?.body}
    </ConfirmDialog>
  );
  return [confirm, dialog];
};
