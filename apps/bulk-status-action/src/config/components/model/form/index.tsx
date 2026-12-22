import {
  Alert,
  FormSection,
  MultiCombobox,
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
import { previewStatusMetaAtom } from '@/config/states/status';
import { GUEST_SPACE_ID, LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';

const memoAtom = getConditionPropertyAtom('memo');
const buttonLabelAtom = getConditionPropertyAtom('buttonLabel');
const targetViewsEnabledAtom = getConditionPropertyAtom('targetViewsEnabled');
const targetViewsAtom = getConditionPropertyAtom('targetViews');
const allowedActionsEnabledAtom = getConditionPropertyAtom('allowedActionsEnabled');
const allowedActionsAtom = getConditionPropertyAtom('allowedActions');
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

const AllowedActionsContent: FC = () => {
  const meta = useAtomValue(previewStatusMetaAtom);
  const [allowedActions, setAllowedActions] = useAtom(allowedActionsAtom);
  if (!meta.enabled) {
    return <Alert tone='warning'>{t('config.actions.disabled')}</Alert>;
  }
  const names = Array.from(new Set(meta.actions.map((action) => action.name)));
  const options = names.map((name) => {
    const routes = meta.actions
      .filter((action) => action.name === name)
      .map((action) => `${action.from} → ${action.to}`);
    return { value: name, label: name, meta: routes.join(' / ') };
  });
  return (
    <div className='max-w-lg'>
      <MultiCombobox
        label={t('config.condition.allowedActions.label')}
        placeholder={t('config.condition.allowedActions.placeholder')}
        options={options}
        values={allowedActions}
        width='full'
        onChange={(values) => setAllowedActions(values)}
      />
    </div>
  );
};

const AllowedActionsSection: FC = () => {
  const [enabled, setEnabled] = useAtom(allowedActionsEnabledAtom);
  return (
    <FormSection
      title={t('config.form.section.actions')}
      description={t('config.form.description.actions')}
    >
      <Stack gap='sm'>
        <SwitchRow
          checked={enabled}
          label={t('config.condition.allowedActionsEnabled.label')}
          onCheckedChange={setEnabled}
        />
        {enabled && (
          <Suspense fallback={<Skeleton width='lg' height='input' />}>
            <AllowedActionsContent />
          </Suspense>
        )}
      </Stack>
    </FormSection>
  );
};

const SafetySection: FC = () => {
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
      <AllowedActionsSection />
      <SafetySection />
      <DeleteButton />
    </Stack>
  );
}
