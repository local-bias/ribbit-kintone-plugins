import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { type ReactNode, useState } from 'react';
import { t } from '@/lib/i18n';

type DiscardConfirmDialogProps = {
  open: boolean;
  onDiscard: () => void;
  onContinue: () => void;
};

function DiscardConfirmDialog({ open, onDiscard, onContinue }: DiscardConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={onContinue} maxWidth='xs' fullWidth>
      <DialogTitle>{t('desktop.app.discardConfirm.title')}</DialogTitle>
      <DialogContent>
        <DialogContentText>{t('desktop.app.discardConfirm.description')}</DialogContentText>
      </DialogContent>
      <DialogActions>
        {/* 誤操作で入力内容を失わないよう、編集の継続を既定の操作にする */}
        <Button onClick={onContinue} autoFocus>
          {t('desktop.app.discardConfirm.continue')}
        </Button>
        <Button onClick={onDiscard} color='error'>
          {t('desktop.app.discardConfirm.discard')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

type DiscardGuardParams = {
  /** 編集画面が開いているか */
  open: boolean;
  /** 編集画面を閉じる処理 */
  onClose: () => void;
  /** 閉じる前に破棄の確認が必要か(未保存の変更があるか) */
  shouldConfirm: () => boolean;
  /** 保存中など、閉じる操作を受け付けない状態か */
  isBusy?: () => boolean;
};

/**
 * 背景のクリックや Esc キーなど、意図せず行われやすい操作で編集画面が閉じられる前に、
 * 未保存の内容を破棄してよいか確認する
 *
 * キャンセルボタン等の明示的な操作は確認せずに閉じてよいため、`requestClose` は Drawer 等の
 * `onClose` にのみ渡す
 */
export const useDiscardGuard = (
  params: DiscardGuardParams
): { requestClose: () => void; confirmDialog: ReactNode } => {
  const { open, onClose, shouldConfirm, isBusy } = params;
  const [confirming, setConfirming] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);

  // 確認中に保存完了などの別の経路で編集画面が閉じた場合、次に開いたときに確認が残らないようにする
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open && confirming) {
      setConfirming(false);
    }
  }

  const requestClose = () => {
    if (isBusy?.()) {
      return;
    }
    if (shouldConfirm()) {
      setConfirming(true);
      return;
    }
    onClose();
  };

  const confirmDialog = (
    <DiscardConfirmDialog
      open={open && confirming}
      onDiscard={() => {
        setConfirming(false);
        onClose();
      }}
      onContinue={() => setConfirming(false)}
    />
  );

  return { requestClose, confirmDialog };
};
