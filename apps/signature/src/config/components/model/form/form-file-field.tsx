import { FieldCombobox, Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { currentAppFileFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const targetFileFieldCodeAtom = getConditionPropertyAtom('targetFileFieldCode');

const FileFieldInner: FC = () => {
  const fields = useAtomValue(currentAppFileFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(targetFileFieldCodeAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(code) => setFieldCode(code)}
      label={t('config.form.targetFileField.label')}
      width='lg'
    />
  );
};

const FileFieldSelectForm: FC = () => (
  <Suspense fallback={<Skeleton width='lg' height='input' />}>
    <FileFieldInner />
  </Suspense>
);

export default FileFieldSelectForm;
