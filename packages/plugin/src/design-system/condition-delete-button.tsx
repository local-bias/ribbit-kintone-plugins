import { Button, ConfirmDialog } from '@repo/design-system';
import { type Atom, useAtomValue, useSetAtom, type WritableAtom } from 'jotai';
import { useState } from 'react';

const TrashIcon = () => (
  <svg
    className='h-4 w-4'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth={1.75}
    strokeLinecap='round'
    strokeLinejoin='round'
    aria-hidden='true'
  >
    <path d='M3 6h18' />
    <path d='M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6' />
    <path d='M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2' />
    <line x1='10' x2='10' y1='11' y2='17' />
    <line x1='14' x2='14' y1='11' y2='17' />
  </svg>
);

export interface DesignSystemConditionDeleteButtonLabels {
  button: string;
  dialogTitle: string;
  dialogMessage: string;
  confirm: string;
  cancel: string;
  close?: string;
}

const DEFAULT_DELETE_LABELS: DesignSystemConditionDeleteButtonLabels = {
  button: 'この設定を削除',
  dialogTitle: 'この設定を削除しますか？',
  dialogMessage:
    '選択中の設定を削除します。この操作はフッターの「設定を保存」を押すまで確定されません。',
  confirm: '削除する',
  cancel: 'キャンセル',
};

export interface DesignSystemConditionDeleteButtonProps {
  hasMultipleConditionsAtom: Atom<boolean>;
  deleteConditionAtom: WritableAtom<null, [], void>;
  labels?: Partial<DesignSystemConditionDeleteButtonLabels>;
  /** 常に表示するかどうか（既定: `false`。複数条件がある場合のみ表示） */
  alwaysShow?: boolean;
}

/**
 * 選択中のプラグイン条件を確認ダイアログ（`ConfirmDialog`）付きで削除するボタンです。
 */
export function DesignSystemConditionDeleteButton({
  hasMultipleConditionsAtom,
  deleteConditionAtom,
  labels: labelsProp,
  alwaysShow = false,
}: DesignSystemConditionDeleteButtonProps) {
  const hasMultipleConditions = useAtomValue(hasMultipleConditionsAtom);
  const deleteCondition = useSetAtom(deleteConditionAtom);
  const [open, setOpen] = useState(false);

  if (!alwaysShow && !hasMultipleConditions) {
    return null;
  }

  const labels: DesignSystemConditionDeleteButtonLabels = {
    ...DEFAULT_DELETE_LABELS,
    ...labelsProp,
  };

  return (
    <div className='flex justify-end pt-2'>
      <Button
        variant='destructive-outline'
        size='sm'
        startIcon={<TrashIcon />}
        onClick={() => setOpen(true)}
      >
        {labels.button}
      </Button>

      <ConfirmDialog
        open={open}
        title={labels.dialogTitle}
        description={labels.dialogMessage}
        confirmLabel={labels.confirm}
        cancelLabel={labels.cancel}
        closeLabel={labels.close}
        tone='destructive'
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          deleteCondition();
        }}
      />
    </div>
  );
}
