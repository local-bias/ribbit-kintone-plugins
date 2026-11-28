import styled from '@emotion/styled';
import { type FC, useCallback } from 'react';
import type { ColumnOption } from '@/lib/column-field';
import { t } from '@/lib/i18n';

/**
 * showModal() で最上位レイヤー（top layer）に描画するため、
 * kintone 側の要素の overflow や z-index の影響を受けない。
 */
const Dialog = styled.dialog`
  /* ブラウザ既定の余白・枠線・背景・最大サイズを打ち消し、見た目は Panel で作る */
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  max-width: none;
  max-height: none;
  overflow: visible;

  &::backdrop {
    background: rgba(15, 23, 42, 0.45);
    backdrop-filter: blur(2px);
  }
`;

const Panel = styled.div`
  background: #ffffff;
  border-radius: 14px;
  padding: 28px;
  width: 420px;
  max-width: 90vw;
  box-shadow:
    0 20px 60px rgba(0, 0, 0, 0.15),
    0 4px 16px rgba(0, 0, 0, 0.08);
`;

const Title = styled.h3`
  margin: 0 0 20px;
  font-size: 16px;
  font-weight: 700;
  color: #1e293b;
`;

const FieldGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 14px;
`;

const Label = styled.label`
  font-size: 12px;
  font-weight: 600;
  color: #475569;
`;

const Input = styled.input`
  padding: 9px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 14px;
  outline: none;
  color: #1e293b;
  background: #f8f9fb;
  transition: all 0.2s;

  &::placeholder {
    color: #94a3b8;
  }

  &:focus {
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    background: #ffffff;
  }
`;

const Select = styled.select`
  padding: 9px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 14px;
  outline: none;
  background: #f8f9fb;
  color: #1e293b;
  transition: all 0.2s;

  &:focus {
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    background: #ffffff;
  }
`;

const ErrorMessage = styled.p`
  margin: 0 0 4px;
  padding: 8px 12px;
  border: 1px solid #fecaca;
  border-radius: 8px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 13px;
`;

const ButtonRow = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
`;

const CancelButton = styled.button`
  padding: 8px 18px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  color: #64748b;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: #f1f5f9;
    color: #475569;
  }
`;

const SaveButton = styled.button<{ disabled?: boolean }>`
  padding: 8px 18px;
  border: none;
  border-radius: 8px;
  background: ${({ disabled }) => (disabled ? '#94a3b8' : '#3b82f6')};
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  cursor: ${({ disabled }) => (disabled ? 'default' : 'pointer')};
  transition: all 0.2s;

  &:hover {
    background: ${({ disabled }) => (disabled ? '#94a3b8' : '#2563eb')};
    box-shadow: ${({ disabled }) => (disabled ? 'none' : '0 2px 4px rgba(37, 99, 235, 0.25)')};
  }
`;

/** ダイアログの見出しの ID。aria の ID 参照は Shadow Root を越えられないため、同じ Shadow Root の中に置く */
const TITLE_ID = 'kanban-add-card-dialog-title';

interface AddCardDialogProps {
  open: boolean;
  /** 初期選択するカラムの内部キー */
  initialStatus: string;
  /** 初期選択するカラムの表示ラベル */
  initialStatusLabel: string;
  statusOptions: ColumnOption[];
  saving: boolean;
  /**
   * ダイアログ内に表示するエラー。
   * ダイアログは最上位レイヤーに描画されトーストより前面に来るため、開いている間のエラーはここで伝える。
   */
  errorMessage?: string | null;
  onClose: () => void;
  onSave: (title: string, status: string) => void;
}

export const AddCardDialog: FC<AddCardDialogProps> = ({
  open,
  initialStatus,
  initialStatusLabel,
  statusOptions,
  saving,
  errorMessage,
  onClose,
  onSave,
}) => {
  // 描画されたときに開く。閉じるときは親が open を false にしてこの要素ごと取り除く
  const openAsModal = useCallback((dialog: HTMLDialogElement | null) => {
    if (!dialog) {
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
    // 取り除く前に close() する。DOM から取り除くだけでは、開く前にフォーカスしていた要素にフォーカスが戻らない
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  if (!open) {
    return null;
  }

  // Esc キー: ブラウザに閉じさせず、親の状態を通して閉じる
  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    onClose();
  };

  // 背景（::backdrop）のクリックは dialog 要素自身を target にして届く
  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const titleInput = form.elements.namedItem('cardTitle') as HTMLInputElement;
    const statusSelect = form.elements.namedItem('cardStatus') as HTMLSelectElement;
    onSave(titleInput.value, statusSelect.value);
  };

  const dialogTitle = initialStatusLabel
    ? t('desktop.addCard.titleWithColumn', initialStatusLabel)
    : t('desktop.addCard.title');

  return (
    <Dialog
      ref={openAsModal}
      aria-labelledby={TITLE_ID}
      onCancel={handleCancel}
      // Esc を続けて押すなど、ブラウザが preventDefault を無視して閉じた場合も状態を揃える
      onClose={onClose}
      onClick={handleBackdropClick}
    >
      <Panel>
        <Title id={TITLE_ID}>{dialogTitle}</Title>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Label>{t('desktop.addCard.fieldTitle')}</Label>
            <Input name='cardTitle' autoFocus required />
          </FieldGroup>
          <FieldGroup>
            <Label>{t('desktop.addCard.fieldStatus')}</Label>
            <Select name='cardStatus' defaultValue={initialStatus}>
              {statusOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label || t('desktop.noStatus')}
                </option>
              ))}
            </Select>
          </FieldGroup>
          {errorMessage && <ErrorMessage role='alert'>{errorMessage}</ErrorMessage>}
          <ButtonRow>
            <CancelButton type='button' onClick={onClose}>
              {t('desktop.addCard.cancel')}
            </CancelButton>
            <SaveButton type='submit' disabled={saving}>
              {saving ? t('desktop.addCard.saving') : t('desktop.addCard.save')}
            </SaveButton>
          </ButtonRow>
        </form>
      </Panel>
    </Dialog>
  );
};
