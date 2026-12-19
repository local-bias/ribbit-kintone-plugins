import { FieldConditionInput, IconButton, SelectField, Stack, Tooltip } from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import {
  currentAppFieldsAtom,
  cybozuGroupsAtom,
  cybozuOrganizationsAtom,
  cybozuUsersAtom,
} from '@/config/states/kintone';
import { displayConditionLogicAtom, displayConditionsAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { getNewDisplayCondition } from '@/lib/plugin';
import type { ConditionLogic } from '@/schema/plugin-config';

const LOGIC_OPTIONS: { value: ConditionLogic; label: string }[] = [
  { value: 'and', label: t('config.condition.displayConditions.logic.and') },
  { value: 'or', label: t('config.condition.displayConditions.logic.or') },
];

/** 複数条件の結合方法を選択します */
export function DisplayConditionLogicSelect() {
  const [logic, setLogic] = useAtom(displayConditionLogicAtom);

  return (
    <SelectField
      label={t('config.condition.displayConditions.logic')}
      value={logic}
      options={LOGIC_OPTIONS}
      width='md'
      onChange={(event) => setLogic(event.currentTarget.value as ConditionLogic)}
    />
  );
}

/** レコードの値による表示条件を編集します */
export function DisplayConditionsInput() {
  const fields = useAtomValue(currentAppFieldsAtom);
  const users = useAtomValue(cybozuUsersAtom);
  const groups = useAtomValue(cybozuGroupsAtom);
  const organizations = useAtomValue(cybozuOrganizationsAtom);
  const conditions = useAtomValue(displayConditionsAtom);
  const { addItem, updateItem, deleteItem } = useArray(displayConditionsAtom);

  if (conditions.length === 0) {
    return (
      <Tooltip content={t('config.condition.displayConditions.add')}>
        <IconButton
          size='sm'
          aria-label={t('config.condition.displayConditions.add')}
          onClick={() => addItem({ index: 0, newItem: getNewDisplayCondition() })}
        >
          <Plus className='size-4' />
        </IconButton>
      </Tooltip>
    );
  }

  return (
    <Stack gap='sm'>
      {conditions.map((condition, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 条件は並び替えを行わず、インデックスで更新・削除するため
        <div key={i} className='flex flex-wrap items-start gap-3'>
          <div className='min-w-0 flex-1'>
            <FieldConditionInput
              fields={fields}
              value={condition}
              lang={LANGUAGE}
              users={users}
              groups={groups}
              organizations={organizations}
              onChange={(newCondition) => updateItem({ index: i, newItem: newCondition })}
            />
          </div>
          <div className='flex items-center gap-1 pt-0.5'>
            <Tooltip content={t('config.condition.displayConditions.add')}>
              <IconButton
                size='sm'
                aria-label={t('config.condition.displayConditions.add')}
                onClick={() => addItem({ index: i + 1, newItem: getNewDisplayCondition() })}
              >
                <Plus className='size-4' />
              </IconButton>
            </Tooltip>
            <Tooltip content={t('config.condition.displayConditions.delete')}>
              <IconButton
                size='sm'
                aria-label={t('config.condition.displayConditions.delete')}
                onClick={() => deleteItem(i)}
              >
                <Trash2 className='size-4' />
              </IconButton>
            </Tooltip>
          </div>
        </div>
      ))}
    </Stack>
  );
}
