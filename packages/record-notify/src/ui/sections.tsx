import {
  Alert,
  Button,
  FieldCombobox,
  FormSection,
  IconButton,
  type KintoneFieldLike,
  MultiCombobox,
  SelectField,
  Stack,
  SwitchRow,
  TextareaField,
  TextField,
} from '@repo/design-system';
import { Plus, Trash2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import type { FC } from 'react';
import type {
  NotifyCondition,
  NotifyConditionOperator,
  NotifyRuleBase,
  NotifyTrigger,
} from '../schema';
import { listTemplateFieldCodes } from '../template';
import { getNotifyUiLabels, type NotifyUiLang } from './labels';

const OPERATORS: NotifyConditionOperator[] = [
  'equals',
  'notEquals',
  'contains',
  'notContains',
  'empty',
  'notEmpty',
];

const NO_VALUE_OPERATORS = new Set<NotifyConditionOperator>(['empty', 'notEmpty']);

/** 条件に使えないフィールドの種類 */
const UNSUPPORTED_CONDITION_TYPES = new Set([
  'SUBTABLE',
  'REFERENCE_TABLE',
  'GROUP',
  'LABEL',
  'SPACER',
  'HR',
  'FILE',
]);

export type NotifyTriggerSectionProps = {
  lang?: NotifyUiLang;
  triggers: NotifyTrigger;
  onTriggersChange: (triggers: NotifyTrigger) => void;
  statusTo: string[];
  onStatusToChange: (statusTo: string[]) => void;
  /** プロセス管理の状態。null はプロセス管理が無効 */
  statusNames: string[] | null;
};

export const NotifyTriggerSection: FC<NotifyTriggerSectionProps> = ({
  lang = 'ja',
  triggers,
  onTriggersChange,
  statusTo,
  onStatusToChange,
  statusNames,
}) => {
  const labels = getNotifyUiLabels(lang);
  return (
    <FormSection title={labels.triggersTitle} description={labels.triggersDescription}>
      <Stack gap='sm'>
        <SwitchRow
          checked={triggers.create}
          label={labels.triggerCreate}
          onCheckedChange={(create) => onTriggersChange({ ...triggers, create })}
        />
        <SwitchRow
          checked={triggers.edit}
          label={labels.triggerEdit}
          onCheckedChange={(edit) => onTriggersChange({ ...triggers, edit })}
        />
        <SwitchRow
          checked={triggers.status}
          label={labels.triggerStatus}
          onCheckedChange={(status) => onTriggersChange({ ...triggers, status })}
        />
        {triggers.status && statusNames === null && (
          <Alert tone='warning'>{labels.statusDisabled}</Alert>
        )}
        {triggers.status && statusNames !== null && (
          <div className='max-w-lg'>
            <MultiCombobox
              label={labels.statusTo}
              placeholder={labels.statusToPlaceholder}
              options={statusNames.map((name) => ({ value: name, label: name }))}
              values={statusTo}
              width='full'
              onChange={(values) => onStatusToChange(values)}
            />
          </div>
        )}
      </Stack>
    </FormSection>
  );
};

export type NotifyConditionsSectionProps = {
  lang?: NotifyUiLang;
  fields: readonly KintoneFieldLike[];
  conditions: NotifyCondition[];
  onConditionsChange: (conditions: NotifyCondition[]) => void;
  conditionJoin: NotifyRuleBase['conditionJoin'];
  onConditionJoinChange: (join: NotifyRuleBase['conditionJoin']) => void;
};

export const NotifyConditionsSection: FC<NotifyConditionsSectionProps> = ({
  lang = 'ja',
  fields,
  conditions,
  onConditionsChange,
  conditionJoin,
  onConditionJoinChange,
}) => {
  const labels = getNotifyUiLabels(lang);
  const selectableFields = fields.filter((field) => !UNSUPPORTED_CONDITION_TYPES.has(field.type));

  const update = (index: number, patch: Partial<NotifyCondition>) => {
    onConditionsChange(
      conditions.map((condition, i) => (i === index ? { ...condition, ...patch } : condition))
    );
  };

  const add = () => {
    onConditionsChange([
      ...conditions,
      { id: nanoid(), fieldCode: '', operator: 'equals', value: '' },
    ]);
  };

  const remove = (index: number) => {
    onConditionsChange(conditions.filter((_, i) => i !== index));
  };

  return (
    <FormSection title={labels.conditionsTitle} description={labels.conditionsDescription}>
      <Stack gap='sm'>
        {conditions.length > 1 && (
          <SelectField
            label={labels.join}
            value={conditionJoin}
            width='sm'
            options={[
              { value: 'and', label: labels.joinAnd },
              { value: 'or', label: labels.joinOr },
            ]}
            onChange={(event) => onConditionJoinChange(event.target.value === 'or' ? 'or' : 'and')}
          />
        )}
        {conditions.map((condition, index) => (
          <div key={condition.id} className='flex flex-wrap items-center gap-2'>
            <FieldCombobox
              fields={selectableFields}
              label={labels.field}
              value={condition.fieldCode}
              lang={lang}
              width='md'
              onChange={(fieldCode) => update(index, { fieldCode })}
            />
            <SelectField
              label={labels.operator}
              value={condition.operator}
              width='sm'
              options={OPERATORS.map((operator) => ({
                value: operator,
                label: labels.operators[operator],
              }))}
              onChange={(event) =>
                update(index, { operator: event.target.value as NotifyConditionOperator })
              }
            />
            {!NO_VALUE_OPERATORS.has(condition.operator) && (
              <TextField
                label={labels.value}
                value={condition.value}
                width='sm'
                onChange={(event) => update(index, { value: event.target.value })}
              />
            )}
            <IconButton
              size='sm'
              tone='destructive'
              aria-label={labels.remove}
              onClick={() => remove(index)}
            >
              <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </div>
        ))}
        <div>
          <Button
            variant='outline'
            size='sm'
            startIcon={<Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />}
            onClick={add}
          >
            {labels.add}
          </Button>
        </div>
      </Stack>
    </FormSection>
  );
};

export type NotifyTemplateSectionProps = {
  lang?: NotifyUiLang;
  fields: readonly KintoneFieldLike[];
  template: string;
  onTemplateChange: (template: string) => void;
  includeRecordLink: boolean;
  onIncludeRecordLinkChange: (value: boolean) => void;
};

export const NotifyTemplateSection: FC<NotifyTemplateSectionProps> = ({
  lang = 'ja',
  fields,
  template,
  onTemplateChange,
  includeRecordLink,
  onIncludeRecordLinkChange,
}) => {
  const labels = getNotifyUiLabels(lang);
  const known = new Set(fields.map((field) => field.code));
  const unknown = listTemplateFieldCodes(template).filter((code) => !known.has(code));
  return (
    <FormSection title={labels.templateTitle} description={labels.templateDescription}>
      <Stack gap='sm'>
        <TextareaField
          label={labels.template}
          value={template}
          rows={6}
          width='full'
          onChange={(event) => onTemplateChange(event.target.value)}
        />
        {unknown.length > 0 && (
          <Alert tone='warning'>{labels.unknownFields.replace('{0}', unknown.join(', '))}</Alert>
        )}
        <SwitchRow
          checked={includeRecordLink}
          label={labels.includeRecordLink}
          onCheckedChange={onIncludeRecordLinkChange}
        />
      </Stack>
    </FormSection>
  );
};
