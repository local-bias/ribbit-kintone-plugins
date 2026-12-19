import { FormSection, NumberField, Stack } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';
import SrcAppIdForm from './form-src-app';
import SrcFieldCodeForm from './form-src-field';
import FieldsForm from './form-target-field';

const limitAtom = getConditionPropertyAtom('limit');

const LimitField: FC = () => {
  const [limit, setLimit] = useAtom(limitAtom);
  return (
    <NumberField
      label={t('config.condition.limit.title')}
      value={limit}
      onValueChange={setLimit}
      min={1}
      width='sm'
      showStepper
    />
  );
};

const Component: FC = () => (
  <Stack gap='lg'>
    <FormSection
      title={t('config.condition.targetFieldCode.title')}
      description={t('config.condition.targetFieldCode.description')}
    >
      <FieldsForm />
    </FormSection>
    <FormSection
      title={t('config.condition.srcAppId.title')}
      description={t('config.condition.srcAppId.description')}
    >
      <SrcAppIdForm />
    </FormSection>
    <FormSection
      title={t('config.condition.srcFieldCode.title')}
      description={t('config.condition.srcFieldCode.description')}
    >
      <SrcFieldCodeForm />
    </FormSection>
    <FormSection
      title={t('config.condition.limit.title')}
      description={t('config.condition.limit.description')}
    >
      <LimitField />
    </FormSection>
    <DeleteButton />
  </Stack>
);

export default Component;
