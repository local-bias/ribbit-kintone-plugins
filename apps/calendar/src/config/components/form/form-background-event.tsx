import { SelectField, Skeleton, Stack } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { backgroundEventOptionsAtom, checkboxFieldsAtom } from '@/config/states/kintone';
import {
  backgroundEventOptionState,
  calendarBackgroundEventState,
  enablesBackgroundEventState,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { ConfigFieldSelect } from './field-select';

function BackgroundEventOptionForm() {
  const [option, setOption] = useAtom(backgroundEventOptionState);
  const options = useAtomValue(backgroundEventOptionsAtom);
  const valid = options.includes(option);

  return (
    <SelectField
      label={t('config.form.backgroundEventValue')}
      value={valid ? option : ''}
      width='lg'
      options={[
        { value: '', label: t('config.form.selectField') },
        ...options.map((code) => ({ value: code, label: code })),
      ]}
      error={!valid ? t('config.form.backgroundEventValueRequired') : undefined}
      onChange={(event) => setOption(event.currentTarget.value)}
    />
  );
}

/** 背景イベントとして表示するレコードを判定するフィールドと値 */
export default function FormBackgroundEvent() {
  const enables = useAtomValue(enablesBackgroundEventState);
  const [fieldCode, setFieldCode] = useAtom(calendarBackgroundEventState);
  const [, setOption] = useAtom(backgroundEventOptionState);

  // 選択肢はフィールドごとに異なるため、フィールドを変更したら値の選択もやり直してもらう
  const onFieldChange = (code: string) => {
    setFieldCode(code);
    setOption('');
  };

  if (!enables) {
    return null;
  }

  return (
    <Stack gap='md'>
      <ConfigFieldSelect
        fieldPropertiesAtom={checkboxFieldsAtom}
        onChange={onFieldChange}
        fieldCode={fieldCode}
        placeholder={t('config.form.selectField')}
      />
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <BackgroundEventOptionForm />
      </Suspense>
    </Stack>
  );
}
