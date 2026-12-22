import {
  FieldCombobox,
  FormSection,
  Inline,
  NumberField,
  Skeleton,
  SliderField,
  Stack,
  SwitchRow,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense, useState } from 'react';
import { currentAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { resolveSliderBounds } from '@/lib/slider';
import DeleteButton from './condition-delete-button';

const fieldAtom = getConditionPropertyAtom('field');
const minAtom = getConditionPropertyAtom('min');
const maxAtom = getConditionPropertyAtom('max');
const usesStepAtom = getConditionPropertyAtom('usesStep');
const stepAtom = getConditionPropertyAtom('step');

const TargetFieldSelect: FC = () => {
  const fields = useAtomValue(currentAppFieldsAtom);
  const [field, setField] = useAtom(fieldAtom);

  return (
    <FieldCombobox
      label={t('config.form.field.label')}
      fields={fields}
      value={field}
      onChange={setField}
      width='lg'
    />
  );
};

const RangeInputs: FC = () => {
  const [min, setMin] = useAtom(minAtom);
  const [max, setMax] = useAtom(maxAtom);

  return (
    <Inline gap='md' wrap>
      <NumberField
        label={t('config.form.range.min')}
        value={min}
        onValueChange={setMin}
        width='sm'
        showStepper
      />
      <NumberField
        label={t('config.form.range.max')}
        value={max}
        onValueChange={setMax}
        width='sm'
        showStepper
      />
    </Inline>
  );
};

const StepControls: FC = () => {
  const [usesStep, setUsesStep] = useAtom(usesStepAtom);
  const [step, setStep] = useAtom(stepAtom);

  return (
    <Stack gap='md'>
      <SwitchRow
        label={t('config.form.step.switch')}
        checked={usesStep}
        onCheckedChange={setUsesStep}
      />
      {usesStep && (
        <NumberField
          label={t('config.form.step.label')}
          value={step}
          onValueChange={setStep}
          min={0.01}
          width='sm'
          showStepper
        />
      )}
    </Stack>
  );
};

const SliderDemo: FC = () => {
  const min = useAtomValue(minAtom);
  const max = useAtomValue(maxAtom);
  const usesStep = useAtomValue(usesStepAtom);
  const step = useAtomValue(stepAtom);
  const bounds = resolveSliderBounds({ min, max, usesStep, step });
  const [demoValue, setDemoValue] = useState(() => Math.round((bounds.min + bounds.max) / 2));

  const clampedValue = Math.min(bounds.max, Math.max(bounds.min, demoValue));

  return (
    <SliderField
      label={t('config.form.demo.label')}
      value={clampedValue}
      onValueChange={setDemoValue}
      min={bounds.min}
      max={bounds.max}
      step={bounds.step}
      marks={bounds.marks}
      width='md'
    />
  );
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.form.field.title')}
        description={t('config.form.field.description')}
      >
        <Suspense fallback={<Skeleton width='lg' height='input' />}>
          <TargetFieldSelect />
        </Suspense>
      </FormSection>

      <FormSection
        title={t('config.form.range.title')}
        description={t('config.form.range.description')}
      >
        <RangeInputs />
      </FormSection>

      <FormSection
        title={t('config.form.step.title')}
        description={t('config.form.step.description')}
      >
        <StepControls />
      </FormSection>

      <FormSection
        title={t('config.form.demo.title')}
        description={t('config.form.demo.description')}
      >
        <SliderDemo />
      </FormSection>

      <DeleteButton />
    </Stack>
  );
}
