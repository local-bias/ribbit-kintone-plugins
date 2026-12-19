import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { PluginCondition } from '@/schema/plugin-config';

type EditMode = PluginCondition['editMode'];

const EDIT_MODES = [
  { value: 'simple', label: t('config.app.form.editMode.simple') },
  { value: 'detail', label: t('config.app.form.editMode.detail') },
] satisfies { value: EditMode; label: string }[];

const state = getConditionPropertyAtom('editMode');

const EditModeForm: FC = () => {
  const [editMode, setEditMode] = useAtom(state);

  return (
    <SelectField
      label={t('config.app.form.editMode.label')}
      value={editMode}
      options={EDIT_MODES}
      width='sm'
      onChange={(e) => setEditMode(e.target.value as EditMode)}
    />
  );
};

export default EditModeForm;
