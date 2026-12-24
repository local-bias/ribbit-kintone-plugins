import {
  Alert,
  Button,
  FieldCombobox,
  FormSection,
  MultiCombobox,
  Radio,
  RadioGroup,
  Skeleton,
  SpaceCombobox,
  Stack,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { appSpaceIdsAtom, childFieldsAtom, parentFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { findUnmappedParents, sortOptions } from '@/lib/cascade';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { WhenParentEmpty } from '@/schema/plugin-config';
import DeleteButton from './condition-delete-button';

const memoAtom = getConditionPropertyAtom('memo');
const parentFieldCodeAtom = getConditionPropertyAtom('parentFieldCode');
const childFieldCodeAtom = getConditionPropertyAtom('childFieldCode');
const mappingsAtom = getConditionPropertyAtom('mappings');
const whenParentEmptyAtom = getConditionPropertyAtom('whenParentEmpty');
const spaceIdAtom = getConditionPropertyAtom('spaceId');

const lang = LANGUAGE === 'en' ? 'en' : 'ja';

const ENGLISH_COMBOBOX_LABELS = {
  clear: 'Clear selection',
  toggle: 'Open options',
  noOptions: 'No matching options',
  loading: 'Loading...',
  removeItem: (label: string) => `Remove ${label}`,
  moreItemsNotice: (shown: number, total: number) =>
    `Showing first ${shown} of ${total}. Type to filter.`,
};

type OptionsHolder = { options?: Record<string, { label: string; index: string }> };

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

const FieldsContent: FC = () => {
  const parentFields = useAtomValue(parentFieldsAtom);
  const childFields = useAtomValue(childFieldsAtom);
  const [parentFieldCode, setParentFieldCode] = useAtom(parentFieldCodeAtom);
  const [childFieldCode, setChildFieldCode] = useAtom(childFieldCodeAtom);
  return (
    <Stack gap='sm'>
      <FieldCombobox
        fields={parentFields}
        label={t('config.condition.parent.label')}
        value={parentFieldCode}
        lang={lang}
        width='md'
        onChange={setParentFieldCode}
      />
      <FieldCombobox
        fields={childFields}
        label={t('config.condition.child.label')}
        value={childFieldCode}
        lang={lang}
        width='md'
        onChange={setChildFieldCode}
      />
      {parentFieldCode !== '' && parentFieldCode === childFieldCode && (
        <Alert tone='warning'>{t('config.condition.sameField')}</Alert>
      )}
    </Stack>
  );
};

const FieldsSection: FC = () => (
  <FormSection
    title={t('config.form.section.fields')}
    description={t('config.form.description.fields')}
  >
    <Suspense fallback={<Skeleton width='md' height='input' />}>
      <FieldsContent />
    </Suspense>
  </FormSection>
);

const MappingsContent: FC = () => {
  const parentFields = useAtomValue(parentFieldsAtom);
  const childFields = useAtomValue(childFieldsAtom);
  const parentFieldCode = useAtomValue(parentFieldCodeAtom);
  const childFieldCode = useAtomValue(childFieldCodeAtom);
  const [mappings, setMappings] = useAtom(mappingsAtom);

  const parent = parentFields.find((field) => field.code === parentFieldCode) as
    | OptionsHolder
    | undefined;
  const child = childFields.find((field) => field.code === childFieldCode) as
    | OptionsHolder
    | undefined;
  if (!parent || !child || parentFieldCode === childFieldCode) {
    return <p className='m-0 text-sm text-fg-muted'>{t('config.condition.mapping.empty')}</p>;
  }

  const parentOptions = sortOptions(parent.options);
  const childOptions = sortOptions(child.options);
  const childOptionItems = childOptions.map((option) => ({ value: option, label: option }));

  const valuesOf = (parentValue: string): string[] =>
    mappings.find((item) => item.parentValue === parentValue)?.childValues ?? [];

  const update = (parentValue: string, childValues: string[]) => {
    // 今の大分類の選択肢にないものは設定から外す
    const kept = mappings.filter(
      (item) => item.parentValue !== parentValue && parentOptions.includes(item.parentValue)
    );
    setMappings([...kept, { parentValue, childValues }]);
  };

  const unmapped = findUnmappedParents({ parentOptions, childOptions, mappings });

  return (
    <Stack gap='sm'>
      {parentOptions.map((parentValue) => (
        <div key={parentValue} className='flex flex-wrap items-end gap-2'>
          <div className='w-40 shrink-0 break-words pb-2 text-sm font-semibold text-fg'>
            {parentValue}
          </div>
          <div className='min-w-0 flex-1'>
            <MultiCombobox
              label={t('config.condition.mapping.childLabel')}
              placeholder={t('config.condition.mapping.placeholder')}
              options={childOptionItems}
              values={valuesOf(parentValue).filter((value) => childOptions.includes(value))}
              labels={lang === 'en' ? ENGLISH_COMBOBOX_LABELS : undefined}
              width='full'
              onChange={(values) => update(parentValue, values)}
            />
          </div>
          <Button variant='outline' size='sm' onClick={() => update(parentValue, childOptions)}>
            {t('config.condition.mapping.selectAll')}
          </Button>
        </div>
      ))}
      {unmapped.length > 0 && (
        <Alert tone='warning'>
          {t('config.condition.mapping.unmapped', unmapped.join(lang === 'en' ? ', ' : '、'))}
        </Alert>
      )}
    </Stack>
  );
};

const MappingsSection: FC = () => (
  <FormSection
    title={t('config.form.section.mappings')}
    description={t('config.form.description.mappings')}
  >
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <MappingsContent />
    </Suspense>
  </FormSection>
);

const SpaceContent: FC = () => {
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

const BehaviorSection: FC = () => {
  const [whenParentEmpty, setWhenParentEmpty] = useAtom(whenParentEmptyAtom);
  return (
    <FormSection
      title={t('config.form.section.behavior')}
      description={t('config.form.description.behavior')}
    >
      <Stack gap='md'>
        <Suspense fallback={<Skeleton width='md' height='input' />}>
          <SpaceContent />
        </Suspense>
        <div>
          <div className='mb-1 text-sm font-semibold text-fg'>
            {t('config.condition.whenParentEmpty.label')}
          </div>
          <RadioGroup
            aria-label={t('config.condition.whenParentEmpty.label')}
            value={whenParentEmpty}
            onValueChange={(value) => setWhenParentEmpty(value as WhenParentEmpty)}
          >
            <Radio value='none' label={t('config.condition.whenParentEmpty.none')} />
            <Radio value='all' label={t('config.condition.whenParentEmpty.all')} />
          </RadioGroup>
        </div>
      </Stack>
    </FormSection>
  );
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <MemoSection />
      <FieldsSection />
      <MappingsSection />
      <BehaviorSection />
      <DeleteButton />
    </Stack>
  );
}
