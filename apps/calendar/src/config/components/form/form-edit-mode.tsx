import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { t } from '@/lib/i18n-plugin';
import type { EditMode } from '@/schema/plugin-config';
import { editModeState } from '../../states/plugin';

const EDIT_MODE_LIST: { labelKey: Parameters<typeof t>[0]; value: EditMode }[] = [
  { labelKey: 'config.form.editMode.simple', value: 'simple' },
  { labelKey: 'config.form.editMode.detailed', value: 'detailed' },
  { labelKey: 'config.form.editMode.detailView', value: 'detailView' },
];

const FormEditMode: FC = () => {
  const [editMode, setEditMode] = useAtom(editModeState);

  return (
    <SelectField
      label={t('config.form.editMode')}
      value={editMode}
      width='lg'
      options={EDIT_MODE_LIST.map(({ labelKey, value }) => ({ value, label: t(labelKey) }))}
      onChange={(event) => setEditMode(event.currentTarget.value as EditMode)}
    />
  );
};

export default FormEditMode;
