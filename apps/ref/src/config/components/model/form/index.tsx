import {
  AppCombobox,
  FieldCombobox,
  FormSection,
  Inline,
  Skeleton,
  SpaceCombobox,
  Stack,
} from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Link2 } from 'lucide-react';
import { type FC, Suspense } from 'react';
import {
  allAppsAtom,
  currentAppFieldsAtom,
  currentAppLayoutAtom,
  referenceAppFieldsAtom,
} from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';

const spaceIdAtom = getConditionPropertyAtom('spaceId');
const referenceAppIdAtom = getConditionPropertyAtom('referenceAppId');
const referenceFieldAtom = getConditionPropertyAtom('referenceField');
const referenceKeyFieldAtom = getConditionPropertyAtom('referenceKeyField');
const keyFieldAtom = getConditionPropertyAtom('keyField');

const SpaceSelect: FC = () => {
  const layout = useAtomValue(currentAppLayoutAtom);
  const [spaceId, setSpaceId] = useAtom(spaceIdAtom);

  return (
    <SpaceCombobox
      label={t('config.form.spaceId.label')}
      layout={layout}
      value={spaceId}
      onChange={setSpaceId}
      width='lg'
    />
  );
};

const ReferenceAppSelect: FC = () => {
  const apps = useAtomValue(allAppsAtom);
  const [referenceAppId, setReferenceAppId] = useAtom(referenceAppIdAtom);
  const setReferenceField = useSetAtom(referenceFieldAtom);
  const setReferenceKeyField = useSetAtom(referenceKeyFieldAtom);

  const handleChange = (nextAppId: string) => {
    if (nextAppId !== referenceAppId) {
      setReferenceAppId(nextAppId);
      setReferenceField('');
      setReferenceKeyField('');
    }
  };

  return (
    <AppCombobox
      label={t('config.form.referenceApp.label')}
      apps={apps}
      value={referenceAppId}
      onChange={handleChange}
      width='lg'
    />
  );
};

const ReferenceFieldSelect: FC = () => {
  const fields = useAtomValue(referenceAppFieldsAtom);
  const [referenceField, setReferenceField] = useAtom(referenceFieldAtom);

  return (
    <FieldCombobox
      label={t('config.form.referenceField.label')}
      fields={fields}
      value={referenceField}
      onChange={setReferenceField}
      width='lg'
    />
  );
};

const ReferenceKeyFieldSelect: FC = () => {
  const fields = useAtomValue(referenceAppFieldsAtom);
  const [referenceKeyField, setReferenceKeyField] = useAtom(referenceKeyFieldAtom);

  return (
    <FieldCombobox
      label={t('config.form.relation.referenceKeyField')}
      fields={fields}
      value={referenceKeyField}
      onChange={setReferenceKeyField}
      width='md'
    />
  );
};

const CurrentKeyFieldSelect: FC = () => {
  const fields = useAtomValue(currentAppFieldsAtom);
  const [keyField, setKeyField] = useAtom(keyFieldAtom);

  return (
    <FieldCombobox
      label={t('config.form.relation.keyField')}
      fields={fields}
      value={keyField}
      onChange={setKeyField}
      width='md'
    />
  );
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.form.spaceId.title')}
        description={t('config.form.spaceId.description')}
      >
        <Suspense fallback={<Skeleton width='lg' height='input' />}>
          <SpaceSelect />
        </Suspense>
      </FormSection>

      <FormSection
        title={t('config.form.referenceApp.title')}
        description={t('config.form.referenceApp.description')}
      >
        <Suspense fallback={<Skeleton width='lg' height='input' />}>
          <ReferenceAppSelect />
        </Suspense>
      </FormSection>

      <FormSection
        title={t('config.form.referenceField.title')}
        description={t('config.form.referenceField.description')}
      >
        <Suspense fallback={<Skeleton width='lg' height='input' />}>
          <ReferenceFieldSelect />
        </Suspense>
      </FormSection>

      <FormSection
        title={t('config.form.relation.title')}
        description={t('config.form.relation.description')}
      >
        <Inline gap='md' align='center' wrap>
          <Suspense fallback={<Skeleton width='md' height='input' />}>
            <ReferenceKeyFieldSelect />
          </Suspense>
          <Link2 className='size-5 shrink-0 text-fg-muted' aria-hidden='true' />
          <Suspense fallback={<Skeleton width='md' height='input' />}>
            <CurrentKeyFieldSelect />
          </Suspense>
        </Inline>
      </FormSection>

      <DeleteButton />
    </Stack>
  );
}
