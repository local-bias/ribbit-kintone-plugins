import {
  FormSection,
  MultiViewCombobox,
  NumberField,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { appViewsAtom, currentAppIdAtom } from '@repo/jotai';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { GUEST_SPACE_ID, LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';

const memoAtom = getConditionPropertyAtom('memo');
const buttonLabelAtom = getConditionPropertyAtom('buttonLabel');
const targetViewsEnabledAtom = getConditionPropertyAtom('targetViewsEnabled');
const targetViewsAtom = getConditionPropertyAtom('targetViews');
const backupRequiredAtom = getConditionPropertyAtom('backupRequired');
const countConfirmationRequiredAtom = getConditionPropertyAtom('countConfirmationRequired');
const maxRecordsAtom = getConditionPropertyAtom('maxRecords');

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

const ButtonSection: FC = () => {
  const [buttonLabel, setButtonLabel] = useAtom(buttonLabelAtom);
  return (
    <FormSection
      title={t('config.form.section.button')}
      description={t('config.form.description.button')}
    >
      <TextField
        label={t('config.condition.buttonLabel.label')}
        placeholder={t('config.condition.buttonLabel.placeholder')}
        value={buttonLabel}
        onChange={(event) => setButtonLabel(event.target.value)}
        width='md'
      />
    </FormSection>
  );
};

const TargetViewsContent: FC = () => {
  const currentAppId = useAtomValue(currentAppIdAtom);
  const views = useAtomValue(appViewsAtom({ app: currentAppId, guestSpaceId: GUEST_SPACE_ID }));
  const [targetViews, setTargetViews] = useAtom(targetViewsAtom);
  return (
    <div className='max-w-lg'>
      <MultiViewCombobox
        views={views}
        values={targetViews}
        lang={LANGUAGE === 'en' ? 'en' : 'ja'}
        label={t('config.condition.targetViews.label')}
        placeholder={t('config.condition.targetViews.placeholder')}
        width='full'
        onChange={(viewIds) => setTargetViews(viewIds)}
      />
    </div>
  );
};

const TargetViewsSection: FC = () => {
  const [enabled, setEnabled] = useAtom(targetViewsEnabledAtom);
  return (
    <FormSection
      title={t('config.form.section.views')}
      description={t('config.form.description.views')}
    >
      <Stack gap='sm'>
        <SwitchRow
          checked={enabled}
          label={t('config.condition.targetViewsEnabled.label')}
          onCheckedChange={setEnabled}
        />
        {enabled && (
          <Suspense fallback={<Skeleton width='lg' height='input' />}>
            <TargetViewsContent />
          </Suspense>
        )}
      </Stack>
    </FormSection>
  );
};

const SafetySection: FC = () => {
  const [backupRequired, setBackupRequired] = useAtom(backupRequiredAtom);
  const [countConfirmationRequired, setCountConfirmationRequired] = useAtom(
    countConfirmationRequiredAtom
  );
  const [maxRecords, setMaxRecords] = useAtom(maxRecordsAtom);
  return (
    <FormSection
      title={t('config.form.section.safety')}
      description={t('config.form.description.safety')}
    >
      <Stack gap='sm'>
        <SwitchRow
          checked={backupRequired}
          label={t('config.condition.backupRequired.label')}
          onCheckedChange={setBackupRequired}
        />
        <SwitchRow
          checked={countConfirmationRequired}
          label={t('config.condition.countConfirmationRequired.label')}
          onCheckedChange={setCountConfirmationRequired}
        />
        <NumberField
          label={t('config.condition.maxRecords.label')}
          value={maxRecords}
          min={0}
          step={100}
          emptyFallback={0}
          helperText={t('config.condition.maxRecords.helper')}
          width='sm'
          onValueChange={(value) => setMaxRecords(Math.max(0, Math.floor(value)))}
        />
      </Stack>
    </FormSection>
  );
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <MemoSection />
      <ButtonSection />
      <TargetViewsSection />
      <SafetySection />
      <DeleteButton />
    </Stack>
  );
}
