import { FieldCombobox, FormSection, Skeleton, Stack, SwitchRow } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { dateFieldsAtom, destinationFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';

const srcFieldCodeAtom = getConditionPropertyAtom('srcFieldCode');
const dstFieldCodeAtom = getConditionPropertyAtom('dstFieldCode');
const isUpdateOnSaveAtom = getConditionPropertyAtom('isUpdateOnSave');

const SrcFieldSelect: FC = () => {
  const fields = useAtomValue(dateFieldsAtom);
  const [srcFieldCode, setSrcFieldCode] = useAtom(srcFieldCodeAtom);

  return (
    <FieldCombobox
      label={t('config.form.src.label')}
      fields={fields}
      value={srcFieldCode}
      onChange={setSrcFieldCode}
      width='lg'
    />
  );
};

const DstFieldSelect: FC = () => {
  const fields = useAtomValue(destinationFieldsAtom);
  const [dstFieldCode, setDstFieldCode] = useAtom(dstFieldCodeAtom);

  return (
    <FieldCombobox
      label={t('config.form.dst.label')}
      fields={fields}
      value={dstFieldCode}
      onChange={setDstFieldCode}
      width='lg'
    />
  );
};

const UpdateOnSaveSwitch: FC = () => {
  const [isUpdateOnSave, setIsUpdateOnSave] = useAtom(isUpdateOnSaveAtom);

  return (
    <SwitchRow
      label={t('config.form.updateOnSave.label')}
      checked={isUpdateOnSave}
      onCheckedChange={setIsUpdateOnSave}
    />
  );
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.form.src.title')}
        description={t('config.form.src.description')}
      >
        <Suspense fallback={<Skeleton width='lg' height='input' />}>
          <SrcFieldSelect />
        </Suspense>
      </FormSection>

      <FormSection
        title={t('config.form.dst.title')}
        description={t('config.form.dst.description')}
      >
        <Suspense fallback={<Skeleton width='lg' height='input' />}>
          <DstFieldSelect />
        </Suspense>
      </FormSection>

      <FormSection
        title={t('config.form.updateOnSave.title')}
        description={t('config.form.updateOnSave.description')}
      >
        <UpdateOnSaveSwitch />
      </FormSection>

      <DeleteButton />
    </Stack>
  );
}
