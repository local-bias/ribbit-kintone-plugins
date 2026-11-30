import RestartAltIcon from '@mui/icons-material/RestartAlt';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Tooltip,
} from '@mui/material';
import { toast } from '@repo/ui/web-components';
import { useAtomCallback } from 'jotai/utils';
import { type FC, useCallback, useState } from 'react';
import { t } from '@/lib/i18n';
import { createConfig } from '@/lib/plugin';
import { pluginConfigAtom } from '../../../states/plugin';

const Component: FC = () => {
  const [open, setOpen] = useState<boolean>(false);

  const onIconButtonClick = useCallback(() => {
    setOpen(true);
  }, []);

  const onDecisionButtonClick = useAtomCallback(
    useCallback((_get, set) => {
      set(pluginConfigAtom, createConfig());
      setOpen(false);
      toast.success(t('common.config.resetSuccess'));
    }, [])
  );

  const onClose = useCallback(() => {
    setOpen(false);
  }, []);

  return (
    <>
      <Dialog open={open} onClose={onClose}>
        <DialogTitle>{t('common.config.resetDialog.title')}</DialogTitle>
        <DialogContent>
          <DialogContentText>{t('common.config.resetDialog.message')}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button color='primary' variant='contained' onClick={onDecisionButtonClick}>
            {t('common.config.resetDialog.execute')}
          </Button>
          <Button color='inherit' variant='contained' onClick={onClose}>
            {t('common.config.resetDialog.cancel')}
          </Button>
        </DialogActions>
      </Dialog>
      <Tooltip title={t('common.config.resetButton.tooltip')}>
        <IconButton onClick={onIconButtonClick}>
          <RestartAltIcon />
        </IconButton>
      </Tooltip>
    </>
  );
};

export default Component;
