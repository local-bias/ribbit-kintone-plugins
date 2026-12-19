import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { PluginViewType } from '@/schema/plugin-config';

const VIEW_TYPES = [
  { value: 'table', label: t('config.app.form.view-type.table') },
  { value: 'card', label: t('config.app.form.view-type.card') },
] satisfies { value: PluginViewType; label: string }[];

const state = getConditionPropertyAtom('viewType');

const ViewTypeForm: FC = () => {
  const [viewType, setViewType] = useAtom(state);

  return (
    <SelectField
      label={t('config.app.form.view-type.label')}
      value={viewType}
      options={VIEW_TYPES}
      width='sm'
      onChange={(e) => setViewType(e.target.value as PluginViewType)}
    />
  );
};

export default ViewTypeForm;
