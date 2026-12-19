import {
  FormSection,
  MultiFieldCombobox,
  MultiSpaceCombobox,
  SegmentedControl,
  Stack,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import {
  currentAppFieldsAtom,
  currentAppGroupOptionsAtom,
  currentAppHrElementIdsAtom,
  currentAppLabelDisplayMapAtom,
  currentAppLabelKeysAtom,
  currentAppSpacerElementIdsAtom,
  cybozuGroupsAtom,
  cybozuOrganizationsAtom,
  cybozuUsersAtom,
} from '@/config/states/kintone';
import {
  fieldDisplayModeAtom,
  fieldsAtom,
  groupDisplayModeAtom,
  groupsAtom,
  hrDisplayModeAtom,
  hrsAtom,
  isConditionIdUnselectedAtom,
  labelDisplayModeAtom,
  labelsAtom,
  spaceDisplayModeAtom,
  spaceIdsAtom,
  tabNameAtom,
  viewerGroupsAtom,
  viewerOrganizationsAtom,
  viewerUsersAtom,
} from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { DisplayMode } from '@/schema/plugin-config';
import { AsyncFormField } from './async-form-field';
import CommonSettings from './common';
import ConditionDeleteButton from './condition-delete-button';
import { DisplayConditionLogicSelect, DisplayConditionsInput } from './display-conditions';
import { EntityMultiSelect } from './entity-multi-select';
import { ScreensSelect } from './screens-select';
import { StatusSelect } from './status-select';
import { StringMultiSelect } from './string-multi-select';

type DisplayModeOptions = { label: string; value: DisplayMode }[];

const FIELD_MODE_OPTIONS: DisplayModeOptions = [
  { label: t('config.condition.fields.mode.add'), value: 'add' },
  { label: t('config.condition.fields.mode.sub'), value: 'sub' },
];
const GROUP_MODE_OPTIONS: DisplayModeOptions = [
  { label: t('config.condition.groups.mode.add'), value: 'add' },
  { label: t('config.condition.groups.mode.sub'), value: 'sub' },
];
const SPACE_MODE_OPTIONS: DisplayModeOptions = [
  { label: t('config.condition.spaces.mode.add'), value: 'add' },
  { label: t('config.condition.spaces.mode.sub'), value: 'sub' },
];
const LABEL_MODE_OPTIONS: DisplayModeOptions = [
  { label: t('config.condition.labels.mode.add'), value: 'add' },
  { label: t('config.condition.labels.mode.sub'), value: 'sub' },
];
const HR_MODE_OPTIONS: DisplayModeOptions = [
  { label: t('config.condition.hr.mode.add'), value: 'add' },
  { label: t('config.condition.hr.mode.sub'), value: 'sub' },
];

function FieldsSelectContent({ label }: { label: string }) {
  const allFields = useAtomValue(currentAppFieldsAtom);
  const [fields, setFields] = useAtom(fieldsAtom);

  return (
    <MultiFieldCombobox
      label={label}
      fields={allFields}
      values={fields}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      placeholder={t('config.condition.fields.placeholder')}
      width='lg'
      onChange={(nextCodes) => setFields(nextCodes)}
    />
  );
}

function FieldsSelect() {
  const displayMode = useAtomValue(fieldDisplayModeAtom);
  const label = t(`config.condition.fields.label.${displayMode}`);

  return (
    <AsyncFormField label={label}>
      <FieldsSelectContent label={label} />
    </AsyncFormField>
  );
}

function GroupsSelect() {
  const displayMode = useAtomValue(groupDisplayModeAtom);
  const label = t(`config.condition.groups.label.${displayMode}`);

  return (
    <AsyncFormField label={label}>
      <EntityMultiSelect
        valuesAtom={groupsAtom}
        optionsAtom={currentAppGroupOptionsAtom}
        label={label}
        placeholder={t('config.condition.groups.placeholder')}
        noOptionsText={t('config.condition.groups.empty')}
      />
    </AsyncFormField>
  );
}

function SpacesSelectContent({ label }: { label: string }) {
  const rawIds = useAtomValue(currentAppSpacerElementIdsAtom);
  const [spaceIds, setSpaceIds] = useAtom(spaceIdsAtom);

  const mergedIds = (() => {
    const ids = [...rawIds];
    for (const current of spaceIds) {
      if (!ids.includes(current)) {
        ids.push(current);
      }
    }
    return ids;
  })();

  return (
    <MultiSpaceCombobox
      label={label}
      spaceIds={mergedIds}
      values={spaceIds}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      placeholder={t('config.condition.spaces.placeholder')}
      labels={{ noOptions: t('config.condition.spaces.empty') }}
      width='lg'
      onChange={(nextIds) => setSpaceIds(nextIds)}
    />
  );
}

function SpacesSelect() {
  const displayMode = useAtomValue(spaceDisplayModeAtom);
  const label = t(`config.condition.spaces.label.${displayMode}`);

  return (
    <AsyncFormField label={label}>
      <SpacesSelectContent label={label} />
    </AsyncFormField>
  );
}

function LabelsSelectContent({ label }: { label: string }) {
  const labelMap = useAtomValue(currentAppLabelDisplayMapAtom);
  return (
    <StringMultiSelect
      freeSolo
      valuesAtom={labelsAtom}
      optionsAtom={currentAppLabelKeysAtom}
      label={label}
      placeholder={t('config.condition.labels.placeholder')}
      noOptionsText={t('config.condition.labels.empty')}
      labelMap={labelMap}
    />
  );
}

function LabelsSelect() {
  const displayMode = useAtomValue(labelDisplayModeAtom);
  const label = t(`config.condition.labels.label.${displayMode}`);

  return (
    <AsyncFormField label={label}>
      <LabelsSelectContent label={label} />
    </AsyncFormField>
  );
}

function HrsSelect() {
  const displayMode = useAtomValue(hrDisplayModeAtom);
  const label = t(`config.condition.hr.label.${displayMode}`);

  return (
    <AsyncFormField label={label}>
      <StringMultiSelect
        valuesAtom={hrsAtom}
        optionsAtom={currentAppHrElementIdsAtom}
        label={label}
        placeholder={t('config.condition.hr.placeholder')}
        noOptionsText={t('config.condition.hr.empty')}
      />
    </AsyncFormField>
  );
}

function ViewerSelect() {
  return (
    <Stack gap='md'>
      <AsyncFormField label={t('config.condition.viewers.users')}>
        <EntityMultiSelect
          valuesAtom={viewerUsersAtom}
          optionsAtom={cybozuUsersAtom}
          label={t('config.condition.viewers.users')}
          entityType='user'
        />
      </AsyncFormField>
      <AsyncFormField label={t('config.condition.viewers.groups')}>
        <EntityMultiSelect
          valuesAtom={viewerGroupsAtom}
          optionsAtom={cybozuGroupsAtom}
          label={t('config.condition.viewers.groups')}
          entityType='group'
        />
      </AsyncFormField>
      <AsyncFormField label={t('config.condition.viewers.organizations')}>
        <EntityMultiSelect
          valuesAtom={viewerOrganizationsAtom}
          optionsAtom={cybozuOrganizationsAtom}
          label={t('config.condition.viewers.organizations')}
          entityType='organization'
        />
      </AsyncFormField>
    </Stack>
  );
}

function ConditionForm() {
  const [tabName, setTabName] = useAtom(tabNameAtom);
  const [fieldDisplayMode, setFieldDisplayMode] = useAtom(fieldDisplayModeAtom);
  const [groupDisplayMode, setGroupDisplayMode] = useAtom(groupDisplayModeAtom);
  const [spaceDisplayMode, setSpaceDisplayMode] = useAtom(spaceDisplayModeAtom);
  const [labelDisplayMode, setLabelDisplayMode] = useAtom(labelDisplayModeAtom);
  const [hrDisplayMode, setHrDisplayMode] = useAtom(hrDisplayModeAtom);

  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.condition.tab.title')}
        description={t('config.condition.tab.description')}
      >
        <TextField
          label={t('config.condition.tab.label')}
          value={tabName}
          width='md'
          onChange={(event) => setTabName(event.currentTarget.value)}
        />
      </FormSection>

      <FormSection
        title={t('config.condition.fields.title')}
        description={t('config.condition.fields.description')}
      >
        <Stack gap='md'>
          <SegmentedControl
            aria-label={t('config.condition.fields.title')}
            value={fieldDisplayMode}
            options={FIELD_MODE_OPTIONS}
            onValueChange={setFieldDisplayMode}
          />
          <FieldsSelect />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.condition.groups.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.condition.groups.description')}</span>
            <span className='text-destructive-fg-soft'>{t('config.condition.groups.caution')}</span>
          </Stack>
        }
      >
        <Stack gap='md'>
          <SegmentedControl
            aria-label={t('config.condition.groups.title')}
            value={groupDisplayMode}
            options={GROUP_MODE_OPTIONS}
            onValueChange={setGroupDisplayMode}
          />
          <GroupsSelect />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.condition.spaces.title')}
        description={t('config.condition.spaces.description')}
      >
        <Stack gap='md'>
          <SegmentedControl
            aria-label={t('config.condition.spaces.title')}
            value={spaceDisplayMode}
            options={SPACE_MODE_OPTIONS}
            onValueChange={setSpaceDisplayMode}
          />
          <SpacesSelect />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.condition.labels.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.condition.labels.description')}</span>
            <span className='text-destructive-fg-soft'>{t('config.condition.labels.caution')}</span>
          </Stack>
        }
      >
        <Stack gap='md'>
          <SegmentedControl
            aria-label={t('config.condition.labels.title')}
            value={labelDisplayMode}
            options={LABEL_MODE_OPTIONS}
            onValueChange={setLabelDisplayMode}
          />
          <LabelsSelect />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.condition.hr.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.condition.hr.description')}</span>
            <span>{t('config.condition.hr.hint')}</span>
          </Stack>
        }
      >
        <Stack gap='md'>
          <SegmentedControl
            aria-label={t('config.condition.hr.title')}
            value={hrDisplayMode}
            options={HR_MODE_OPTIONS}
            onValueChange={setHrDisplayMode}
          />
          <HrsSelect />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.condition.screens.title')}
        description={t('config.condition.screens.description')}
      >
        <ScreensSelect />
      </FormSection>

      <FormSection
        title={t('config.condition.displayConditions.title')}
        description={t('config.condition.displayConditions.description')}
      >
        <Stack gap='md'>
          <DisplayConditionLogicSelect />
          <AsyncFormField
            label={t('config.condition.displayConditions.title')}
            skeletonWidth='full'
          >
            <DisplayConditionsInput />
          </AsyncFormField>
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.condition.viewers.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.condition.viewers.description')}</span>
            <span className='text-destructive-fg-soft'>
              {t('config.condition.viewers.caution')}
            </span>
          </Stack>
        }
      >
        <ViewerSelect />
      </FormSection>

      <FormSection
        title={t('config.condition.statuses.title')}
        description={t('config.condition.statuses.description')}
      >
        <AsyncFormField label={t('config.condition.statuses.label')}>
          <StatusSelect />
        </AsyncFormField>
      </FormSection>

      <ConditionDeleteButton />
    </Stack>
  );
}

export default function PluginForm() {
  const isCommonSettingsShown = useAtomValue(isConditionIdUnselectedAtom);
  return isCommonSettingsShown ? <CommonSettings /> : <ConditionForm />;
}
