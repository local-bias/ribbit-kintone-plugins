import {
  Button,
  FieldConditionInput,
  type FieldConditionValue,
  IconButton,
  Skeleton,
  Stack,
} from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense, useCallback } from 'react';
import { currentAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';

const applyConditionsAtom = getConditionPropertyAtom('applyConditions');

const defaultCondition = (): FieldConditionValue => ({
  fieldCode: '',
  conditionType: 'always',
});

const FormApplyConditionsContent: FC = () => {
  const conditions = useAtomValue(applyConditionsAtom) as FieldConditionValue[];
  const fields = useAtomValue(currentAppFieldsAtom);

  const handleAdd = useAtomCallback(
    useCallback((_, set) => {
      set(applyConditionsAtom, (prev) => [...prev, defaultCondition()]);
    }, [])
  );

  const handleChange = useAtomCallback(
    useCallback((_, set, index: number, value: FieldConditionValue) => {
      set(applyConditionsAtom, (prev) => prev.map((c, i) => (i === index ? value : c)));
    }, [])
  );

  const handleDelete = useAtomCallback(
    useCallback((_, set, index: number) => {
      set(applyConditionsAtom, (prev) => prev.filter((_c, i) => i !== index));
    }, [])
  );

  return (
    <Stack gap='sm'>
      {conditions.length === 0 && (
        <p className='m-0 text-sm text-fg-muted'>{t('config.condition.applyConditions.empty')}</p>
      )}
      {conditions.map((condition, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 条件の並びはインデックスで安定している
        <div key={index} className='flex flex-wrap items-start gap-2'>
          <div className='min-w-0 flex-1'>
            <FieldConditionInput
              fields={fields}
              value={condition}
              onChange={(v) => handleChange(index, v)}
              lang={LANGUAGE}
            />
          </div>
          <IconButton
            size='sm'
            tone='destructive'
            aria-label={t('config.condition.applyConditions.delete')}
            onClick={() => handleDelete(index)}
          >
            <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
          </IconButton>
        </div>
      ))}
      <div>
        <Button
          size='sm'
          variant='outline'
          startIcon={<Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />}
          onClick={() => handleAdd()}
        >
          {t('config.condition.applyConditions.add')}
        </Button>
      </div>
    </Stack>
  );
};

const FormApplyConditions: FC = () => {
  return (
    <Suspense fallback={<Skeleton width='md' height='input' />}>
      <FormApplyConditionsContent />
    </Suspense>
  );
};

export default FormApplyConditions;
