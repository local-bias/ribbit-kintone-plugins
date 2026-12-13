import type { MouseEvent, ReactNode } from 'react';
import { Button } from '../button';
import { Dialog } from './dialog';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (event: MouseEvent<HTMLButtonElement>) => void | Promise<void>;
  title: ReactNode;
  description?: ReactNode;
  /** リストや複数段落など構造化された本文を描画したい場合に使用する */
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  closeLabel?: string;
  tone?: 'primary' | 'destructive';
  loading?: boolean;
}

/**
 * 削除・初期化・実行前確認に使う共通確認ダイアログ。
 * ブラウザ標準の `window.confirm` の代替として、Shadow Root 内の Top Layer で描画する。
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  children,
  confirmLabel = '実行する',
  cancelLabel = 'キャンセル',
  closeLabel = '閉じる',
  tone = 'primary',
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Dialog.Root open={open} onClose={onClose} dismissible={!loading} size='sm'>
      <Dialog.Header closeLabel={closeLabel}>
        <Dialog.Title>{title}</Dialog.Title>
      </Dialog.Header>
      {(description || children) && (
        <Dialog.Body>
          {description && (
            <p className='m-0 whitespace-pre-line text-sm leading-[1.7] text-fg-body'>
              {description}
            </p>
          )}
          {children && (
            <div className='flex flex-col gap-2 text-sm leading-[1.7] text-fg-body'>{children}</div>
          )}
        </Dialog.Body>
      )}
      <Dialog.Footer>
        <Button variant='outline' disabled={loading} onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          variant={tone === 'destructive' ? 'destructive' : 'primary'}
          loading={loading}
          onClick={(event) => {
            void Promise.resolve(onConfirm(event)).catch(() => {
              // 呼び出し側でエラーハンドリングを行う
            });
          }}
        >
          {confirmLabel}
        </Button>
      </Dialog.Footer>
    </Dialog.Root>
  );
}
