import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Card,
  FieldConditionInput,
  IconButton,
  SelectField,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { currentAppSubtableFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { getNewRowAction } from '@/lib/plugin';
import type { RowAction, RowActionType, RowCellValue } from '@/schema/plugin-config';

const rowActionsAtom = getConditionPropertyAtom('rowActions');

const ROW_ACTION_TYPE_OPTIONS: { value: RowActionType; label: string }[] = [
  { value: 'add', label: '行を追加する' },
  { value: 'exclude', label: '行を削除する' },
];

/** サブテーブルの内部フィールド一覧を取得します */
const getInnerFields = (
  subtables: kintoneAPI.FieldProperty[],
  subtableCode: string
): kintoneAPI.FieldProperty[] => {
  const subtable = subtables.find((field) => field.code === subtableCode);
  if (!subtable || subtable.type !== 'SUBTABLE') {
    return [];
  }
  return Object.values((subtable as { fields: Record<string, kintoneAPI.FieldProperty> }).fields);
};

type CellValuesEditorProps = {
  action: RowAction;
  innerFields: kintoneAPI.FieldProperty[];
  onChange: (cellValues: RowCellValue[]) => void;
};

function CellValuesEditor({ action, innerFields, onChange }: CellValuesEditorProps) {
  const addCell = () => onChange([...action.cellValues, { fieldCode: '', value: '' }]);
  const updateCell = (index: number, newCell: RowCellValue) =>
    onChange(action.cellValues.map((cell, i) => (i === index ? newCell : cell)));
  const deleteCell = (index: number) => onChange(action.cellValues.filter((_, i) => i !== index));

  const fieldOptions = [
    { value: '', label: '選択してください' },
    ...innerFields.map((field) => ({
      value: field.code,
      label: field.label,
    })),
  ];

  return (
    <Stack gap='xs'>
      <span className='text-sm text-fg-muted'>追加する行のセル値</span>
      {action.cellValues.map((cell, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: セル値の並びは安定しているため index を許容する
        <div key={index} className='flex flex-wrap items-start gap-2'>
          <SelectField
            label='フィールド'
            value={cell.fieldCode}
            options={fieldOptions}
            width='sm'
            size='sm'
            onChange={(event) => updateCell(index, { ...cell, fieldCode: event.target.value })}
          />
          <TextField
            label='値'
            value={cell.value}
            width='sm'
            size='sm'
            onChange={(e) => updateCell(index, { ...cell, value: e.target.value })}
          />
          <Tooltip content='このセル値を削除する'>
            <IconButton
              size='sm'
              tone='destructive'
              aria-label='このセル値を削除'
              onClick={() => deleteCell(index)}
            >
              <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </Tooltip>
        </div>
      ))}
      <div>
        <Tooltip content='セル値を追加する'>
          <IconButton size='sm' aria-label='セル値を追加' onClick={addCell}>
            <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
          </IconButton>
        </Tooltip>
      </div>
    </Stack>
  );
}

function RowActionFormComponent() {
  const subtables = useAtomValue(currentAppSubtableFieldsAtom);
  const rowActions = useAtomValue(rowActionsAtom);
  const { addItem, updateItem, deleteItem } = useArray(rowActionsAtom);

  const subtableOptions = [
    { value: '', label: '選択してください' },
    ...subtables.map((field) => ({
      value: field.code,
      label: field.label,
    })),
  ];

  if (rowActions.length === 0) {
    return (
      <div>
        <Tooltip content='テーブルアクションを追加する'>
          <IconButton
            size='sm'
            aria-label='テーブルアクションを追加'
            onClick={() => addItem({ index: 0, newItem: getNewRowAction() })}
          >
            <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
          </IconButton>
        </Tooltip>
      </div>
    );
  }

  return (
    <Stack gap='md'>
      {rowActions.map((action, i) => {
        const innerFields = getInnerFields(subtables, action.subtableCode);
        return (
          <Card key={action.id} padding='md'>
            <Stack gap='sm'>
              <div className='flex flex-wrap items-center gap-2.5'>
                <SelectField
                  label='アクション'
                  value={action.type}
                  options={ROW_ACTION_TYPE_OPTIONS}
                  width='xs'
                  size='sm'
                  onChange={(event) =>
                    updateItem({
                      index: i,
                      newItem: { ...action, type: event.target.value as RowActionType },
                    })
                  }
                />
                <SelectField
                  label='対象テーブル'
                  value={action.subtableCode}
                  options={subtableOptions}
                  width='sm'
                  size='sm'
                  onChange={(event) =>
                    updateItem({
                      index: i,
                      newItem: { ...action, subtableCode: event.target.value },
                    })
                  }
                />
                <div className='ml-auto'>
                  <Tooltip content='このテーブルアクションを削除する'>
                    <IconButton
                      size='sm'
                      tone='destructive'
                      aria-label='このテーブルアクションを削除'
                      onClick={() => deleteItem(i)}
                    >
                      <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                    </IconButton>
                  </Tooltip>
                </div>
              </div>

              {action.type === 'add' && (
                <>
                  <SwitchRow
                    label='既存の行をすべて置き換える'
                    checked={action.overwrite}
                    onCheckedChange={(overwrite) =>
                      updateItem({
                        index: i,
                        newItem: { ...action, overwrite },
                      })
                    }
                  />
                  <CellValuesEditor
                    action={action}
                    innerFields={innerFields}
                    onChange={(cellValues) =>
                      updateItem({ index: i, newItem: { ...action, cellValues } })
                    }
                  />
                </>
              )}

              {action.type === 'exclude' && (
                <Stack gap='xs'>
                  <span className='text-sm text-fg-muted'>削除対象の行の条件</span>
                  <FieldConditionInput
                    fields={innerFields}
                    value={action.rowCondition}
                    lang='ja'
                    onChange={(rowCondition) =>
                      updateItem({ index: i, newItem: { ...action, rowCondition } })
                    }
                  />
                </Stack>
              )}

              <div>
                <Tooltip content='テーブルアクションを追加する'>
                  <IconButton
                    size='sm'
                    aria-label='テーブルアクションを追加'
                    onClick={() => addItem({ index: i + 1, newItem: getNewRowAction() })}
                  >
                    <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                  </IconButton>
                </Tooltip>
              </div>
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}

function RowActionFormPlaceholder() {
  return <Skeleton width='lg' height='lg' />;
}

export default function RowActionForm() {
  return (
    <Suspense fallback={<RowActionFormPlaceholder />}>
      <RowActionFormComponent />
    </Suspense>
  );
}
