import { Switch } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { createIfNotExistsAtom, deleteRelatedRecordsAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function FormCreateIfNotExists() {
  const [checked, setChecked] = useAtom(createIfNotExistsAtom);
  const deleteRelatedRecords = useAtomValue(deleteRelatedRecordsAtom);

  return (
    <div className='mt-2'>
      <Switch
        label={t('config.condition.createIfNotExists.label')}
        checked={checked}
        onCheckedChange={setChecked}
        disabled={deleteRelatedRecords}
      />
    </div>
  );
}
