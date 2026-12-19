import {
  FieldCombobox,
  IconButton,
  SelectField,
  Stack,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import { type FC, Suspense } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { PluginCondition } from '@/lib/plugin';
import { appFieldsAtom } from '../../../states/kintone';

const conditionPropertyAtom = getConditionPropertyAtom('customIDRules');
const conditionModeAtom = getConditionPropertyAtom('mode');

type CustomRule = PluginCondition['customIDRules'][number];

const RULE_TYPE_OPTIONS = [
  { label: 'nanoid', value: 'nanoid' },
  { label: 'uuid', value: 'uuid' },
  { label: 'ランダム', value: 'random' },
  { label: '固定値', value: 'constant' },
];

const FieldSelectComponent: FC<{ value: string; onChange: (value: string) => void }> = ({
  value,
  onChange,
}) => {
  const appProperties = useAtomValue(appFieldsAtom);

  return (
    <FieldCombobox
      fields={appProperties}
      value={value}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      label={t('config.condition.fieldCode.label')}
      placeholder={t('config.condition.fieldCode.placeholder')}
      width='md'
      onChange={onChange}
    />
  );
};

const RulesEditor: FC = () => {
  const rules = useAtomValue(conditionPropertyAtom);
  const { addItem, deleteItem, updateItem } = useArray(conditionPropertyAtom);

  const handleTypeChange = (index: number, rule: CustomRule, nextType: CustomRule['type']) => {
    switch (nextType) {
      case 'constant':
        updateItem({
          index,
          newItem: {
            id: rule.id,
            prefix: rule.prefix,
            type: 'constant',
            value: rule.type === 'constant' ? rule.value : '',
          },
        });
        break;
      case 'field_value':
        updateItem({
          index,
          newItem: {
            id: rule.id,
            prefix: rule.prefix,
            type: 'field_value',
            fieldCode: rule.type === 'field_value' ? rule.fieldCode : '',
            format: rule.type === 'field_value' ? rule.format : '',
          },
        });
        break;
      case 'nanoid':
      case 'uuid':
      case 'random':
        updateItem({
          index,
          newItem: {
            id: rule.id,
            prefix: rule.prefix,
            type: nextType,
          },
        });
        break;
    }
  };

  return (
    <Stack gap='sm'>
      {rules.map((rule, index) => (
        <div key={rule.id} className='flex flex-wrap items-center gap-2'>
          <span className='w-6 text-sm text-fg-muted tabular-nums'>{index + 1}.</span>
          <SelectField
            label='ルール種類'
            options={RULE_TYPE_OPTIONS}
            value={rule.type}
            width='xs'
            onChange={(e) => handleTypeChange(index, rule, e.target.value as CustomRule['type'])}
          />
          {rule.type === 'field_value' && (
            <Suspense fallback={null}>
              <FieldSelectComponent
                value={rule.fieldCode}
                onChange={(value) => updateItem({ index, newItem: { ...rule, fieldCode: value } })}
              />
            </Suspense>
          )}
          {rule.type === 'constant' && (
            <TextField
              label={t('config.condition.customIDRules.constant.label')}
              placeholder={t('config.condition.customIDRules.constant.placeholder')}
              value={rule.value}
              width='sm'
              onChange={(e) => updateItem({ index, newItem: { ...rule, value: e.target.value } })}
            />
          )}
          <Tooltip content={t('config.condition.customIDRules.rules.add')}>
            <IconButton
              size='sm'
              aria-label={t('config.condition.customIDRules.rules.add')}
              onClick={() =>
                addItem({
                  newItem: { id: nanoid(), type: 'nanoid', prefix: '' },
                  index: index + 1,
                })
              }
            >
              <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </Tooltip>
          {rules.length > 1 && (
            <Tooltip content={t('config.condition.customIDRules.rules.delete')}>
              <IconButton
                size='sm'
                tone='destructive'
                aria-label={t('config.condition.customIDRules.rules.delete')}
                onClick={() => deleteItem(index)}
              >
                <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ))}
    </Stack>
  );
};

const CustomIDRulesForm: FC = () => {
  const mode = useAtomValue(conditionModeAtom);

  if (mode !== 'custom') {
    return null;
  }

  return (
    <div className='ml-4 border-l border-border py-2 pl-4'>
      <Stack gap='sm'>
        <h3 className='m-0 text-md font-semibold text-fg'>
          {t('config.condition.customIDRules.title')}
        </h3>
        <p className='m-0 text-sm text-fg-muted'>
          {t('config.condition.customIDRules.description')}
        </p>
        <RulesEditor />
      </Stack>
    </div>
  );
};

export default CustomIDRulesForm;
