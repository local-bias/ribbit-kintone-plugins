import { useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import { stringFieldsAtom } from '@/config/states/kintone';
import { calendarNoteState, enablesNoteState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { ConfigFieldSelect } from './field-select';

const Component: FC = () => {
  const enablesNote = useAtomValue(enablesNoteState);
  const [noteField, setNoteField] = useAtom(calendarNoteState);

  if (!enablesNote) {
    return null;
  }

  return (
    <ConfigFieldSelect
      fieldPropertiesAtom={stringFieldsAtom}
      onChange={setNoteField}
      fieldCode={noteField}
      placeholder={t('config.form.selectField')}
    />
  );
};

export default Component;
