import { Skeleton } from '@mui/material';
import { JotaiFieldSelect } from '@repo/jotai';
import { useAtom } from 'jotai';
import { type FC, Suspense } from 'react';
import { currentAppFileFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const targetFileFieldCodeAtom = getConditionPropertyAtom('targetFileFieldCode');

const FileFieldInner: FC = () => {
  const [fieldCode, setFieldCode] = useAtom(targetFileFieldCodeAtom);

  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={currentAppFileFieldsAtom}
      fieldCode={fieldCode}
      onChange={setFieldCode}
      label={t('config.form.targetFileField.label')}
      sx={{ width: 350, maxWidth: '100%' }}
    />
  );
};

const FileFieldSelectForm: FC = () => (
  <Suspense fallback={<Skeleton variant='rounded' width={350} height={56} />}>
    <FileFieldInner />
  </Suspense>
);

export default FileFieldSelectForm;
