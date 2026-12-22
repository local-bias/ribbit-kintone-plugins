import {
  Card,
  Checkbox,
  FormSection,
  IconButton,
  Inline,
  SelectField,
  Stack,
  SwitchRow,
  TextareaField,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { useAtom } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import type { ChangeEventHandler, FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { ConditionTrigger, TransitionType } from '@/schema/plugin-config';
import DeleteButton from './condition-delete-button';

const triggerAtom = getConditionPropertyAtom('trigger');
const transitionsAtom = getConditionPropertyAtom('transitions');
const isDialogHiddenAtom = getConditionPropertyAtom('isDialogHidden');
const dialogTitleAtom = getConditionPropertyAtom('dialogTitle');
const dialogDescriptionAtom = getConditionPropertyAtom('dialogDescription');

const TRIGGER_OPTIONS: readonly {
  key: ConditionTrigger;
  labelKey: 'config.condition.trigger.label.create' | 'config.condition.trigger.label.edit';
}[] = [
  { key: 'create', labelKey: 'config.condition.trigger.label.create' },
  { key: 'edit', labelKey: 'config.condition.trigger.label.edit' },
];

const CORE_TRANSITION_TYPES: readonly TransitionType[] = ['custom', 'create', 'portal', 'default'];

const TriggerForm: FC = () => {
  const [triggers, setTriggers] = useAtom(triggerAtom);

  const handleToggle = (key: ConditionTrigger, checked: boolean) => {
    setTriggers((prev) => {
      if (checked) {
        return prev.includes(key) ? prev : [...prev, key];
      }
      return prev.filter((item) => item !== key);
    });
  };

  return (
    <Inline gap='lg' wrap>
      {TRIGGER_OPTIONS.map(({ key, labelKey }) => (
        <Checkbox
          key={key}
          checked={triggers.includes(key)}
          onCheckedChange={(checked) => handleToggle(key, checked)}
          label={t(labelKey)}
        />
      ))}
    </Inline>
  );
};

const TransitionsForm: FC = () => {
  const [transitions, setTransitions] = useAtom(transitionsAtom);

  const getTypeOptions = (currentType: TransitionType) => {
    const types = CORE_TRANSITION_TYPES.includes(currentType)
      ? CORE_TRANSITION_TYPES
      : [...CORE_TRANSITION_TYPES, currentType];

    return types.map((type) => ({
      value: type,
      label: t(`condition.transitions.type.option.label.${type}`),
    }));
  };

  const handleAddRow = (index: number) => {
    setTransitions((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, { type: 'custom', value: '', label: '' });
      return next;
    });
  };

  const handleDeleteRow = (index: number) => {
    setTransitions((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdate = (
    index: number,
    patch: Partial<{ label: string; type: TransitionType; value: string }>
  ) => {
    setTransitions((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  return (
    <Stack gap='sm'>
      {transitions.map((row, index) => {
        const needsValueInput = row.type === 'custom' || row.type === 'app' || row.type === 'space';
        const valueLabel =
          row.type === 'app'
            ? t('config.condition.transitions.appId.label')
            : row.type === 'space'
              ? t('config.condition.transitions.spaceId.label')
              : t('config.condition.transitions.href.label');

        return (
          <Card key={index} padding='sm'>
            <Inline gap='sm' align='center' wrap>
              <TextField
                label={t('config.condition.transitions.label.label')}
                placeholder={t('config.condition.transitions.label.placeholder')}
                value={row.label}
                onChange={(e) => handleUpdate(index, { label: e.target.value })}
                width='md'
              />
              <SelectField
                label={t('config.condition.transitions.type.label')}
                value={row.type}
                options={getTypeOptions(row.type)}
                onChange={(e) => handleUpdate(index, { type: e.target.value as TransitionType })}
                width='md'
              />
              {needsValueInput && (
                <TextField
                  label={valueLabel}
                  placeholder={
                    row.type === 'custom'
                      ? t('config.condition.transitions.href.placeholder')
                      : undefined
                  }
                  value={row.value}
                  onChange={(e) => handleUpdate(index, { value: e.target.value })}
                  width='md'
                />
              )}
              <Inline gap='xs'>
                <Tooltip content={t('config.condition.transitions.rows.add')}>
                  <IconButton
                    aria-label={t('config.condition.transitions.rows.add')}
                    tone='neutral'
                    size='sm'
                    onClick={() => handleAddRow(index)}
                  >
                    <Plus className='size-4' />
                  </IconButton>
                </Tooltip>
                {transitions.length > 1 && (
                  <Tooltip content={t('config.condition.transitions.rows.delete')}>
                    <IconButton
                      aria-label={t('config.condition.transitions.rows.delete')}
                      tone='destructive'
                      size='sm'
                      onClick={() => handleDeleteRow(index)}
                    >
                      <Trash2 className='size-4' />
                    </IconButton>
                  </Tooltip>
                )}
              </Inline>
            </Inline>
          </Card>
        );
      })}
    </Stack>
  );
};

const DialogSettingsForm: FC = () => {
  const [isDialogHidden, setIsDialogHidden] = useAtom(isDialogHiddenAtom);
  const [dialogTitle, setDialogTitle] = useAtom(dialogTitleAtom);
  const [dialogDescription, setDialogDescription] = useAtom(dialogDescriptionAtom);

  const onTitleChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    setDialogTitle(event.target.value);
  };

  const onDescriptionChange: ChangeEventHandler<HTMLTextAreaElement> = (event) => {
    setDialogDescription(event.target.value);
  };

  return (
    <>
      <FormSection
        title={t('config.condition.isDialogHidden.title')}
        description={t('config.condition.isDialogHidden.description')}
      >
        <SwitchRow
          label={t('config.condition.isDialogHidden.label')}
          checked={isDialogHidden}
          onCheckedChange={setIsDialogHidden}
        />
      </FormSection>

      <FormSection
        title={t('config.condition.dialogTitle.title')}
        description={t('config.condition.dialogTitle.description')}
      >
        <TextField
          label={t('config.condition.dialogTitle.label')}
          value={dialogTitle}
          onChange={onTitleChange}
          width='full'
        />
      </FormSection>

      <FormSection
        title={t('config.condition.dialogDescription.title')}
        description={t('config.condition.dialogDescription.description')}
      >
        <TextareaField
          label={t('config.condition.dialogDescription.label')}
          value={dialogDescription}
          onChange={onDescriptionChange}
          rows={4}
          width='full'
        />
      </FormSection>
    </>
  );
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.condition.trigger.title')}
        description={t('config.condition.trigger.description')}
      >
        <TriggerForm />
      </FormSection>

      <FormSection
        title={t('config.condition.transitions.title')}
        description={t('config.condition.transitions.description')}
      >
        <TransitionsForm />
      </FormSection>

      <DialogSettingsForm />

      <DeleteButton />
    </Stack>
  );
}
