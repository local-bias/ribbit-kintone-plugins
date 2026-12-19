import {
  Card,
  ColorField,
  Combobox,
  type ComboboxOption,
  type FieldCondition,
  FieldConditionInput,
  type FieldConditionValue,
  getKintoneFieldTypeIcon,
  IconButton,
  Inline,
  type KintoneEntityOption,
  SelectField,
  Skeleton,
  Stack,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { produce } from 'immer';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense, useCallback, useMemo } from 'react';
import { smartViewEdition } from '#edition';
import { appFieldsAtom } from '@/config/states/app-fields';
import {
  cybozuGroupsAtom,
  cybozuOrganizationsState,
  cybozuUsersAtom,
} from '@/config/states/cybozu';
import { formatRulesAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { getNewFormatRule, TARGET_EDIT_DELETE_ICON, TARGET_FILE_ICON } from '@/lib/plugin';
import type { PluginFormatRule } from '@/schema/plugin-config';

const FIXED_TARGET_OPTIONS: ComboboxOption[] = [
  {
    value: TARGET_FILE_ICON,
    label: t('config.app.form.formatRules.targetFieldCode.fileIcon'),
  },
  {
    value: TARGET_EDIT_DELETE_ICON,
    label: t('config.app.form.formatRules.targetFieldCode.editDeleteIcon'),
  },
];

const TARGET_TYPE_OPTIONS = [
  { value: 'row', label: t('config.app.form.formatRules.targetType.row') },
  { value: 'cell', label: t('config.app.form.formatRules.targetType.cell') },
];

function TargetFieldSelect({
  fieldCode,
  index,
  label,
  onChange,
}: {
  fieldCode: string;
  index: number;
  label: string;
  onChange: (index: number, value: string) => void;
}) {
  const fields = useAtomValue(appFieldsAtom);

  const options = useMemo<ComboboxOption[]>(
    () => [
      ...FIXED_TARGET_OPTIONS,
      ...fields.map((field) => ({
        value: field.code,
        label: field.label,
        meta: t('common.autocomplete.options.fieldCode', field.code),
        icon: getKintoneFieldTypeIcon(field.type, 16),
        keywords: [field.code, field.type],
      })),
    ],
    [fields]
  );

  return (
    <Combobox
      label={label}
      value={fieldCode}
      options={options}
      width='md'
      size='sm'
      onChange={(nextValue) => onChange(index, nextValue)}
    />
  );
}

function TargetFieldSelectContainer(props: {
  fieldCode: string;
  index: number;
  label: string;
  onChange: (index: number, value: string) => void;
}) {
  return (
    <Suspense fallback={<Skeleton width='md' height='input' />}>
      <TargetFieldSelect {...props} />
    </Suspense>
  );
}

const FormatRuleRow: FC<{
  rule: PluginFormatRule;
  index: number;
  deletable: boolean;
  addable: boolean;
}> = ({ rule, index, deletable, addable }) => {
  const { addItem, deleteItem } = useArray<PluginFormatRule>(formatRulesAtom);
  const fields = useAtomValue(appFieldsAtom);
  const cybozuUsers = useAtomValue(cybozuUsersAtom);
  const cybozuOrganizations = useAtomValue(cybozuOrganizationsState);
  const cybozuGroups = useAtomValue(cybozuGroupsAtom);

  const users = useMemo<KintoneEntityOption[]>(
    () => cybozuUsers.map((u) => ({ code: u.code, name: u.name })),
    [cybozuUsers]
  );
  const organizations = useMemo<KintoneEntityOption[]>(
    () => cybozuOrganizations.map((o) => ({ code: o.code, name: o.name })),
    [cybozuOrganizations]
  );
  const groups = useMemo<KintoneEntityOption[]>(
    () => cybozuGroups.map((g) => ({ code: g.code, name: g.name })),
    [cybozuGroups]
  );

  const conditionValue = {
    fieldCode: rule.fieldCode,
    ...rule.condition,
  } as FieldConditionValue;

  const onConditionChange = useAtomCallback(
    useCallback((_, set, i: number, updated: FieldConditionValue) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          const { fieldCode, ...condition } = updated;
          draftItem.fieldCode = fieldCode;
          draftItem.condition = condition as FieldCondition;
        })
      );
    }, [])
  );

  const onTargetTypeChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.targetType = value as 'row' | 'cell';
        })
      );
    }, [])
  );

  const onTargetFieldCodeChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.targetFieldCode = value;
        })
      );
    }, [])
  );

  const onBackgroundColorChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.backgroundColor = value;
        })
      );
    }, [])
  );

  const onFontColorChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.fontColor = value;
        })
      );
    }, [])
  );

  return (
    <Card elevation={0} padding='sm'>
      <Inline gap='sm' align='center'>
        <FieldConditionInput
          fields={fields}
          value={conditionValue}
          onChange={(updated) => onConditionChange(index, updated)}
          lang={LANGUAGE}
          size='sm'
          users={users}
          organizations={organizations}
          groups={groups}
        />
        <SelectField
          label={t('config.app.form.formatRules.targetType.label')}
          value={rule.targetType}
          options={TARGET_TYPE_OPTIONS}
          width='sm'
          size='sm'
          onChange={(e) => onTargetTypeChange(index, e.target.value)}
        />
        {rule.targetType === 'cell' && (
          <TargetFieldSelectContainer
            fieldCode={rule.targetFieldCode}
            index={index}
            label={t('config.app.form.formatRules.targetFieldCode.label')}
            onChange={onTargetFieldCodeChange}
          />
        )}
        <ColorField
          label={t('config.app.form.formatRules.backgroundColor.label')}
          value={rule.backgroundColor || '#ffffff'}
          width='sm'
          size='sm'
          onValueChange={(value) => onBackgroundColorChange(index, value)}
        />
        <ColorField
          label={t('config.app.form.formatRules.fontColor.label')}
          value={rule.fontColor || '#000000'}
          width='sm'
          size='sm'
          onValueChange={(value) => onFontColorChange(index, value)}
        />
        <Inline gap='xs' align='center' wrap={false}>
          {addable ? (
            <Tooltip content={t('config.app.form.formatRules.add')}>
              <IconButton
                size='sm'
                aria-label={t('config.app.form.formatRules.add')}
                onClick={() => addItem({ index: index + 1, newItem: getNewFormatRule() })}
              >
                <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip content={t('common.config.freeEdition.singleRuleOnly')}>
              <span>
                <IconButton size='sm' aria-label={t('config.app.form.formatRules.add')} disabled>
                  <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                </IconButton>
              </span>
            </Tooltip>
          )}
          {deletable && (
            <Tooltip content={t('common.tooltip.delete')}>
              <IconButton
                size='sm'
                aria-label={t('common.tooltip.delete')}
                onClick={() => deleteItem(index)}
              >
                <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
          )}
        </Inline>
      </Inline>
    </Card>
  );
};

const FormatRuleRowContainer: FC<{
  rule: PluginFormatRule;
  index: number;
  deletable: boolean;
  addable: boolean;
}> = (props) => (
  <Suspense
    fallback={
      <Card elevation={0} padding='sm'>
        <Inline gap='sm' align='center'>
          <Skeleton width='md' height='input' />
          <Skeleton width='md' height='input' />
          <Skeleton width='sm' height='input' />
        </Inline>
      </Card>
    }
  >
    <FormatRuleRow {...props} />
  </Suspense>
);

const FormatRulesFormInner: FC = () => {
  const formatRules = useAtomValue(formatRulesAtom);
  const { addItem } = useArray<PluginFormatRule>(formatRulesAtom);

  if (formatRules.length === 0) {
    return (
      <div>
        <Tooltip content={t('config.app.form.formatRules.add')}>
          <IconButton
            size='sm'
            aria-label={t('config.app.form.formatRules.add')}
            onClick={() => addItem({ index: 0, newItem: getNewFormatRule() })}
          >
            <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
          </IconButton>
        </Tooltip>
      </div>
    );
  }

  const maxFormatRules = smartViewEdition.limits.maxFormatRules;
  const addable = maxFormatRules === null || formatRules.length < maxFormatRules;

  return (
    <Stack gap='sm'>
      {formatRules.map((rule, i) => (
        <FormatRuleRowContainer
          key={rule.id}
          rule={rule}
          index={i}
          deletable={formatRules.length > 0}
          addable={addable}
        />
      ))}
    </Stack>
  );
};

const FormatRulesForm: FC = () => (
  <Suspense
    fallback={
      <Stack gap='sm'>
        {Array.from({ length: 2 }, (_, i) => (
          <Card key={i} elevation={0} padding='sm'>
            <Inline gap='sm' align='center'>
              <Skeleton width='md' height='input' />
              <Skeleton width='md' height='input' />
              <Skeleton width='sm' height='input' />
            </Inline>
          </Card>
        ))}
      </Stack>
    }
  >
    <FormatRulesFormInner />
  </Suspense>
);

export default FormatRulesForm;
