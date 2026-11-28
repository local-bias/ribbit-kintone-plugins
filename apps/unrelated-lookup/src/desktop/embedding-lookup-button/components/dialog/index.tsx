import styled from '@emotion/styled';
import { Button, Dialog, DialogActions, DialogContent } from '@mui/material';
import { useAtom, useSetAtom } from '@repo/jotai';
import { RESET } from '@repo/jotai/utils';
import { type FC, type FCX, useEffect, useRef } from 'react';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { t } from '@/lib/i18n';
import FailSoftAlert from '../../fail-soft-alert';
import StaleCacheAlert from '../../stale-cache-alert';
import { focusedRowIndexAtom, isDialogShownAtom } from '../../states/dialog';
import { useAttachmentProps } from '../attachment-context';
import Header from './header';
import DialogLoading from './loading';
import Table from './table';
import Title from './title';

const DialogComponent: FCX = ({ className }) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const attachmentProps = useAttachmentProps();
  const setFocusedRowIndex = useSetAtom(focusedRowIndexAtom(attachmentProps));
  const [open, setOpen] = useAtom(isDialogShownAtom(attachmentProps));

  const onClose = () => setOpen(false);

  useEffect(() => {
    // ダイアログを開いたときに検索入力欄にフォーカスを当てる
    if (!open) {
      return undefined;
    }
    setFocusedRowIndex(RESET);
    const focusInput = () => {
      searchInputRef.current?.focus();
    };

    const timeoutId = setTimeout(focusInput, 100);
    return () => clearTimeout(timeoutId);
  }, [open, setFocusedRowIndex]);

  return (
    <Dialog {...{ open, onClose, className }} maxWidth='xl' fullWidth>
      <FailSoftAlert />
      <StaleCacheAlert />
      <Title />
      <DialogContent dividers>
        <Header searchInputRef={searchInputRef} />
        <PluginErrorBoundary>
          <Table />
        </PluginErrorBoundary>
      </DialogContent>
      <DialogActions>
        <Button color='secondary' onClick={onClose}>
          {t('common.cancel')}
        </Button>
      </DialogActions>
      <DialogLoading />
    </Dialog>
  );
};

const StyledDialogComponent = styled(DialogComponent)`
  & > div {
    & > div {
      height: 90vh;

      @media (max-width: 600px) {
        margin: 0;
        width: 100vw;
      }

      .MuiDialogContent-root {
        position: relative;
        padding: 0;
      }
    }
  }
`;

const DialogContainer: FC = () => {
  return <StyledDialogComponent />;
};

export default DialogContainer;
