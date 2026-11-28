import { TextField } from '@mui/material';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import { forwardRef } from 'react';
import { isProd } from '@/lib/global';
import { t } from '@/lib/i18n';
import { handleSearchInputChangeAtom, searchInputAtom } from '../../states';
import { handleSearchInputKeyDownAtom } from '../../states/lookup';
import { useAttachmentProps } from '../attachment-context';

const DialogSearchInputContainer = forwardRef<HTMLInputElement>((_, ref) => {
  const attachmentProps = useAttachmentProps();
  const value = useAtomValue(searchInputAtom(attachmentProps));
  const onKeyDown = useSetAtom(handleSearchInputKeyDownAtom(attachmentProps));
  const onChange = useSetAtom(handleSearchInputChangeAtom(attachmentProps));

  !isProd &&
    console.log('🔍 DialogSearchInputContainer', {
      conditionId: attachmentProps.conditionId,
      rowIndex: attachmentProps.rowIndex,
      value: value,
    });

  return (
    <TextField
      inputRef={ref}
      label={t('desktop.lookupDialog.searchInput.label')}
      variant='outlined'
      color='primary'
      size='small'
      onKeyDown={onKeyDown}
      {...{ value, onChange }}
    />
  );
});
DialogSearchInputContainer.displayName = 'DialogSearchInputContainer';

export default DialogSearchInputContainer;
