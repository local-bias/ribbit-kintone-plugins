import { FieldCombobox, Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { currentAppStringFieldsAtom } from '../../../states/kintone';

const conditionPropertyAtom = getConditionPropertyAtom('fieldCode');

const Component: FC = () => {
  const fields = useAtomValue(currentAppStringFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(conditionPropertyAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      label={t('config.condition.fieldCode.label')}
      placeholder={t('config.condition.fieldCode.placeholder')}
      width='md'
      onChange={setFieldCode}
    />
  );
};

const Placeholder: FC = () => <Skeleton width='lg' height='input' />;

const Container: FC = () => (
  <Suspense fallback={<Placeholder />}>
    <Component />
  </Suspense>
);

export default memo(Container);
