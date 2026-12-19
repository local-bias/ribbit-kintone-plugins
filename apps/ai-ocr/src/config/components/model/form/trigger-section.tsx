import {
  Alert,
  FieldCombobox,
  FormSection,
  SelectField,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { fileFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { Placement } from '@/schema/plugin-config';

const enableOnCreateEditAtom = getConditionPropertyAtom('enableOnCreateEdit');
const createEditPlacementAtom = getConditionPropertyAtom('createEditPlacement');
const createEditSpaceIdAtom = getConditionPropertyAtom('createEditSpaceId');
const autoAttachFieldCodeAtom = getConditionPropertyAtom('autoAttachFieldCode');
const enableOnDetailAtom = getConditionPropertyAtom('enableOnDetail');
const detailSourceFieldCodeAtom = getConditionPropertyAtom('detailSourceFieldCode');
const detailPlacementAtom = getConditionPropertyAtom('detailPlacement');
const detailSpaceIdAtom = getConditionPropertyAtom('detailSpaceId');
const enableOnMobileAtom = getConditionPropertyAtom('enableOnMobile');

const FIELD_LANG = LANGUAGE === 'en' ? 'en' : 'ja';

function AutoAttachFieldSelect() {
  const [value, setValue] = useAtom(autoAttachFieldCodeAtom);
  const fileFields = useAtomValue(fileFieldsAtom);

  return (
    <FieldCombobox
      label={t('config.condition.autoAttachField')}
      placeholder={t('config.condition.autoAttachField.placeholder')}
      helperText={t('config.condition.autoAttachField.help')}
      fields={fileFields}
      value={value}
      onChange={(code) => setValue(code)}
      lang={FIELD_LANG}
      width='lg'
    />
  );
}

function DetailSourceFieldSelect() {
  const [value, setValue] = useAtom(detailSourceFieldCodeAtom);
  const fileFields = useAtomValue(fileFieldsAtom);

  return (
    <FieldCombobox
      label={t('config.condition.detailSourceField')}
      placeholder={t('config.condition.detailSourceField.placeholder')}
      fields={fileFields}
      value={value}
      onChange={(code) => setValue(code)}
      lang={FIELD_LANG}
      width='lg'
    />
  );
}

export default function TriggerSection() {
  const [enableCreateEdit, setEnableCreateEdit] = useAtom(enableOnCreateEditAtom);
  const [createEditPlacement, setCreateEditPlacement] = useAtom(createEditPlacementAtom);
  const [createEditSpaceId, setCreateEditSpaceId] = useAtom(createEditSpaceIdAtom);

  const [enableDetail, setEnableDetail] = useAtom(enableOnDetailAtom);
  const [detailPlacement, setDetailPlacement] = useAtom(detailPlacementAtom);
  const [detailSpaceId, setDetailSpaceId] = useAtom(detailSpaceIdAtom);

  const [enableMobile, setEnableMobile] = useAtom(enableOnMobileAtom);

  const placementOptions: { value: Placement; label: string }[] = [
    { value: 'header', label: t('config.condition.placement.header') },
    { value: 'space', label: t('config.condition.placement.space') },
  ];

  return (
    <FormSection
      title={t('config.form.section.trigger')}
      description={t('config.form.description.trigger')}
    >
      <Stack gap='md'>
        {!enableCreateEdit && !enableDetail && (
          <Alert tone='warning'>{t('config.condition.noTriggerWarning')}</Alert>
        )}

        <SwitchRow
          checked={enableCreateEdit}
          onCheckedChange={setEnableCreateEdit}
          label={t('config.condition.enableOnCreateEdit')}
        />
        {enableCreateEdit && (
          <div className='border-l-2 border-border pl-4'>
            <Stack gap='md'>
              <SelectField
                label={t('config.condition.createEditPlacement')}
                value={createEditPlacement}
                onChange={(event) => setCreateEditPlacement(event.target.value as Placement)}
                options={placementOptions}
                width='md'
              />
              {createEditPlacement === 'space' && (
                <TextField
                  label={t('config.condition.spaceId')}
                  placeholder={t('config.condition.spaceId.placeholder')}
                  value={createEditSpaceId}
                  onChange={(event) => setCreateEditSpaceId(event.target.value)}
                  spellCheck={false}
                  width='md'
                />
              )}
              <Suspense fallback={<Skeleton width='lg' height='input' />}>
                <AutoAttachFieldSelect />
              </Suspense>
            </Stack>
          </div>
        )}

        <SwitchRow
          checked={enableDetail}
          onCheckedChange={setEnableDetail}
          label={t('config.condition.enableOnDetail')}
        />
        {enableDetail && (
          <div className='border-l-2 border-border pl-4'>
            <Stack gap='md'>
              <Suspense fallback={<Skeleton width='lg' height='input' />}>
                <DetailSourceFieldSelect />
              </Suspense>
              <SelectField
                label={t('config.condition.detailPlacement')}
                value={detailPlacement}
                onChange={(event) => setDetailPlacement(event.target.value as Placement)}
                options={placementOptions}
                width='md'
              />
              {detailPlacement === 'space' && (
                <TextField
                  label={t('config.condition.spaceId')}
                  placeholder={t('config.condition.spaceId.placeholder')}
                  value={detailSpaceId}
                  onChange={(event) => setDetailSpaceId(event.target.value)}
                  spellCheck={false}
                  width='md'
                />
              )}
            </Stack>
          </div>
        )}

        <SwitchRow
          checked={enableMobile}
          onCheckedChange={setEnableMobile}
          label={t('config.condition.enableOnMobile')}
        />
      </Stack>
    </FormSection>
  );
}
