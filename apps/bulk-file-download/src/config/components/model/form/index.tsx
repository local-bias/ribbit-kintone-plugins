import {
  FormSection,
  SelectField,
  Skeleton,
  SpaceCombobox,
  Stack,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { appSpacesAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { ButtonLocation } from '@/schema/plugin-config';

import DeleteButton from './condition-delete-button';
import FieldCodesForm from './form-fields';

const buttonLabelAtom = getConditionPropertyAtom('buttonLabel');
const buttonLocationAtom = getConditionPropertyAtom('buttonLocation');
const spaceFieldIdAtom = getConditionPropertyAtom('spaceFieldId');
const zipFileNameAtom = getConditionPropertyAtom('zipFileName');

function ButtonLabelField() {
  const [value, setValue] = useAtom(buttonLabelAtom);
  return (
    <TextField
      label={t('config.buttonLabel.label')}
      placeholder={t('config.buttonLabel.placeholder')}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      width='md'
    />
  );
}

function ButtonLocationSelect() {
  const [location, setLocation] = useAtom(buttonLocationAtom);
  return (
    <SelectField
      label={t('config.buttonLocation.label')}
      value={location}
      onChange={(e) => setLocation(e.target.value as ButtonLocation)}
      options={[
        { value: 'list-header', label: t('config.buttonLocation.listHeader') },
        { value: 'detail-header', label: t('config.buttonLocation.detailHeader') },
        { value: 'space', label: t('config.buttonLocation.space') },
      ]}
      width='md'
    />
  );
}

function SpaceFieldSelect() {
  const location = useAtomValue(buttonLocationAtom);
  const spaces = useAtomValue(appSpacesAtom);
  const [spaceFieldId, setSpaceFieldId] = useAtom(spaceFieldIdAtom);

  if (location !== 'space') {
    return null;
  }

  return (
    <FormSection
      title={t('config.spaceField.title')}
      description={t('config.spaceField.description')}
    >
      <SpaceCombobox
        label={t('config.spaceField.label')}
        spaceIds={spaces.map((space) => space.elementId)}
        value={spaceFieldId}
        onChange={setSpaceFieldId}
        width='md'
      />
    </FormSection>
  );
}

function ZipFileNameField() {
  const [value, setValue] = useAtom(zipFileNameAtom);
  return (
    <TextField
      label={t('config.zipFileName.label')}
      placeholder='{{appName}}_{{date:yyyy-MM-dd}}'
      value={value}
      onChange={(e) => setValue(e.target.value)}
      width='md'
    />
  );
}

function FormContent() {
  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.buttonLabel.title')}
        description={t('config.buttonLabel.description')}
      >
        <ButtonLabelField />
      </FormSection>
      <FormSection
        title={t('config.fieldCodes.title')}
        description={t('config.fieldCodes.description')}
      >
        <FieldCodesForm />
      </FormSection>
      <FormSection
        title={t('config.buttonLocation.title')}
        description={t('config.buttonLocation.description')}
      >
        <ButtonLocationSelect />
      </FormSection>
      <Suspense fallback={<Skeleton width='md' height='input' />}>
        <SpaceFieldSelect />
      </Suspense>
      <FormSection
        title={t('config.zipFileName.title')}
        description={
          <>
            {t('config.zipFileName.description')}
            <br />
            {`{{date:yyyy-MM-dd}}`} … {t('config.zipFileName.templateDateDesc')}、
            <br />
            {`{{appName}}`} … {t('config.zipFileName.templateAppNameDesc')}、
            <br />
            {`{{appId}}`} … {t('config.zipFileName.templateAppIdDesc')}
          </>
        }
      >
        <ZipFileNameField />
      </FormSection>
      <DeleteButton />
    </Stack>
  );
}

export default function PluginForm() {
  return <FormContent />;
}
