import {
  Button,
  FieldCombobox,
  FormSection,
  IconButton,
  Radio,
  RadioGroup,
  SelectField,
  Skeleton,
  SpaceCombobox,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense } from 'react';
import { appSpaceIdsAtom, inputFieldsAtom, searchFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { type CodeKind, getNewInputTarget, type ScanMode } from '@/schema/plugin-config';
import DeleteButton from './condition-delete-button';

const memoAtom = getConditionPropertyAtom('memo');
const modeAtom = getConditionPropertyAtom('mode');
const buttonLabelAtom = getConditionPropertyAtom('buttonLabel');
const codeKindAtom = getConditionPropertyAtom('codeKind');
const allowManualInputAtom = getConditionPropertyAtom('allowManualInput');
const spaceIdAtom = getConditionPropertyAtom('spaceId');
const targetsAtom = getConditionPropertyAtom('targets');
const separatorAtom = getConditionPropertyAtom('separator');
const searchFieldCodeAtom = getConditionPropertyAtom('searchFieldCode');
const createWhenNotFoundAtom = getConditionPropertyAtom('createWhenNotFound');

const lang = LANGUAGE === 'en' ? 'en' : 'ja';

const MemoSection: FC = () => {
  const [memo, setMemo] = useAtom(memoAtom);
  return (
    <FormSection
      title={t('config.form.section.basic')}
      description={t('config.form.description.memo')}
    >
      <TextField
        label={t('config.condition.memo.label')}
        value={memo}
        onChange={(event) => setMemo(event.target.value)}
        width='md'
      />
    </FormSection>
  );
};

const ModeSection: FC = () => {
  const [mode, setMode] = useAtom(modeAtom);
  return (
    <FormSection
      title={t('config.form.section.mode')}
      description={t('config.form.description.mode')}
    >
      <RadioGroup value={mode} onValueChange={(value) => setMode(value as ScanMode)}>
        <Radio value='input' label={t('config.condition.mode.input')} />
        <Radio value='search' label={t('config.condition.mode.search')} />
      </RadioGroup>
    </FormSection>
  );
};

const ButtonSection: FC = () => {
  const [buttonLabel, setButtonLabel] = useAtom(buttonLabelAtom);
  const [codeKind, setCodeKind] = useAtom(codeKindAtom);
  const [allowManualInput, setAllowManualInput] = useAtom(allowManualInputAtom);
  return (
    <FormSection
      title={t('config.form.section.button')}
      description={t('config.form.description.button')}
    >
      <Stack gap='sm'>
        <TextField
          label={t('config.condition.buttonLabel.label')}
          placeholder={t('config.condition.buttonLabel.placeholder')}
          value={buttonLabel}
          onChange={(event) => setButtonLabel(event.target.value)}
          width='md'
        />
        <SelectField
          label={t('config.condition.codeKind.label')}
          value={codeKind}
          width='md'
          options={[
            { value: 'all', label: t('config.condition.codeKind.all') },
            { value: 'qr', label: t('config.condition.codeKind.qr') },
            { value: 'barcode', label: t('config.condition.codeKind.barcode') },
          ]}
          onChange={(event) => setCodeKind(event.target.value as CodeKind)}
        />
        <SwitchRow
          checked={allowManualInput}
          label={t('config.condition.allowManualInput.label')}
          onCheckedChange={setAllowManualInput}
        />
      </Stack>
    </FormSection>
  );
};

const PlacementContent: FC = () => {
  const spaceIds = useAtomValue(appSpaceIdsAtom);
  const [spaceId, setSpaceId] = useAtom(spaceIdAtom);
  return (
    <SpaceCombobox
      label={t('config.condition.spaceId.label')}
      spaceIds={spaceIds}
      value={spaceId}
      lang={lang}
      onChange={setSpaceId}
      width='md'
    />
  );
};

const PlacementSection: FC = () => (
  <FormSection
    title={t('config.form.section.placement')}
    description={t('config.form.description.placement')}
  >
    <Suspense fallback={<Skeleton width='md' height='input' />}>
      <PlacementContent />
    </Suspense>
  </FormSection>
);

const TargetsContent: FC = () => {
  const fields = useAtomValue(inputFieldsAtom);
  const [targets, setTargets] = useAtom(targetsAtom);
  const [separator, setSeparator] = useAtom(separatorAtom);

  const updateTarget = (index: number, fieldCode: string) => {
    setTargets(targets.map((target, i) => (i === index ? { ...target, fieldCode } : target)));
  };

  return (
    <Stack gap='sm'>
      {targets.map((target, index) => (
        <div key={target.id} className='flex flex-wrap items-end gap-2'>
          <FieldCombobox
            fields={fields}
            label={`${t('config.condition.target.label')} ${index + 1}`}
            value={target.fieldCode}
            lang={lang}
            width='md'
            onChange={(fieldCode) => updateTarget(index, fieldCode)}
          />
          {targets.length > 1 && (
            <IconButton
              size='sm'
              tone='destructive'
              aria-label={t('config.condition.target.remove')}
              onClick={() => setTargets(targets.filter((_, i) => i !== index))}
            >
              <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          )}
        </div>
      ))}
      <div>
        <Button
          variant='outline'
          size='sm'
          startIcon={<Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />}
          onClick={() => setTargets([...targets, getNewInputTarget()])}
        >
          {t('config.condition.target.add')}
        </Button>
      </div>
      <TextField
        label={t('config.condition.separator.label')}
        helperText={t('config.condition.separator.helper')}
        value={separator}
        onChange={(event) => setSeparator(event.target.value)}
        width='sm'
      />
    </Stack>
  );
};

const TargetsSection: FC = () => (
  <FormSection
    title={t('config.form.section.targets')}
    description={t('config.form.description.targets')}
  >
    <Suspense fallback={<Skeleton width='md' height='input' />}>
      <TargetsContent />
    </Suspense>
  </FormSection>
);

const SearchContent: FC = () => {
  const fields = useAtomValue(searchFieldsAtom);
  const [searchFieldCode, setSearchFieldCode] = useAtom(searchFieldCodeAtom);
  const [createWhenNotFound, setCreateWhenNotFound] = useAtom(createWhenNotFoundAtom);
  return (
    <Stack gap='sm'>
      <FieldCombobox
        fields={fields}
        label={t('config.condition.searchField.label')}
        value={searchFieldCode}
        lang={lang}
        width='md'
        onChange={setSearchFieldCode}
      />
      <SwitchRow
        checked={createWhenNotFound}
        label={t('config.condition.createWhenNotFound.label')}
        onCheckedChange={setCreateWhenNotFound}
      />
    </Stack>
  );
};

const SearchSection: FC = () => (
  <FormSection
    title={t('config.form.section.search')}
    description={t('config.form.description.search')}
  >
    <Suspense fallback={<Skeleton width='md' height='input' />}>
      <SearchContent />
    </Suspense>
  </FormSection>
);

export default function Form() {
  const mode = useAtomValue(modeAtom);
  return (
    <Stack gap='lg'>
      <MemoSection />
      <ModeSection />
      <ButtonSection />
      {mode === 'input' ? (
        <>
          <TargetsSection />
          <PlacementSection />
        </>
      ) : (
        <SearchSection />
      )}
      <DeleteButton />
    </Stack>
  );
}
