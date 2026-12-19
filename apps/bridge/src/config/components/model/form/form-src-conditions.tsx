import {
  Button,
  FieldConditionInput,
  type FieldConditionValue,
  IconButton,
  Skeleton,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { currentAppFieldsAtom } from '@/config/states/kintone';
import { srcConditionsAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';

const defaultCondition = (): FieldConditionValue => ({
  fieldCode: '',
  conditionType: 'always',
});

function FormSrcConditionsComponent() {
  const [srcConditions, setSrcConditions] = useAtom(srcConditionsAtom);
  const fields = useAtomValue(currentAppFieldsAtom);

  const handleAdd = () => {
    setSrcConditions([...srcConditions, defaultCondition()]);
  };

  const handleChange = (index: number, value: FieldConditionValue) => {
    const updated = [...srcConditions];
    updated[index] = value;
    setSrcConditions(updated);
  };

  const handleDelete = (index: number) => {
    setSrcConditions(srcConditions.filter((_, i) => i !== index));
  };

  return (
    <div className='flex flex-col gap-3'>
      {srcConditions.length === 0 && (
        <p className='m-0 text-sm text-fg-muted'>
          {t('config.condition.queryBuilder.noConditions')}
        </p>
      )}
      {srcConditions.map((condition, index) => (
        <div key={index} className='flex items-start gap-2'>
          <div className='min-w-0 flex-1'>
            <FieldConditionInput
              fields={fields}
              value={condition as FieldConditionValue}
              onChange={(v) => handleChange(index, v)}
              lang={LANGUAGE}
            />
          </div>
          <div className='pt-1.5'>
            <IconButton
              size='sm'
              tone='destructive'
              onClick={() => handleDelete(index)}
              aria-label={t('config.condition.srcConditions.delete')}
            >
              <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </div>
        </div>
      ))}
      <div>
        <Button
          size='sm'
          variant='outline'
          startIcon={<Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />}
          onClick={handleAdd}
        >
          {t('config.condition.srcConditions.add')}
        </Button>
      </div>
    </div>
  );
}

function FormSrcConditions() {
  return (
    <Suspense fallback={<Skeleton width='full' height='input' />}>
      <FormSrcConditionsComponent />
    </Suspense>
  );
}

export default FormSrcConditions;
