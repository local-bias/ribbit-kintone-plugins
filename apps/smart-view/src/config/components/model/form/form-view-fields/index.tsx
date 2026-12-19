import {
  Combobox,
  type ComboboxOption,
  getKintoneFieldTypeIcon,
  IconButton,
  Inline,
  NumberField,
  Skeleton,
  SortableList,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';
import { atomFamily } from 'jotai-family';
import { GripVertical, Plus, Settings, Trash2 } from 'lucide-react';
import { type FC, Suspense, useMemo } from 'react';
import { selectableViewFieldsAtom, type ViewFieldProperty } from '@/config/states/app-fields';
import {
  handleViewFieldChangeAtom,
  handleViewFieldWidthChangeAtom,
  selectedViewFieldDetailSettingIndexAtom,
  viewFieldsAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewViewField } from '@/lib/plugin';
import type { PluginViewField } from '@/schema/plugin-config';
import Dialog from './dialog';

const handleDialogOpenAtom = atomFamily((index: number) =>
  atom(null, (_, set) => {
    set(selectedViewFieldDetailSettingIndexAtom, index);
  })
);

const toCompositeFieldKey = (joinConditionId: string | null, code: string): string =>
  `${joinConditionId ?? ''}::${code}`;

const Placeholder: FC = () => (
  <Inline gap='sm' align='center' wrap={false}>
    <span className='inline-flex shrink-0 p-1.5 text-fg-subtle' aria-hidden='true'>
      <GripVertical className='size-4.5' strokeWidth={1.75} />
    </span>
    <Skeleton width='lg' height='input' />
    <Skeleton width='sm' height='input' />
  </Inline>
);

type FieldCodeSelectProps = {
  index: number;
  value: PluginViewField;
};

function FieldCodeSelect({ index, value }: FieldCodeSelectProps) {
  const fields = useAtomValue(selectableViewFieldsAtom);
  const onFieldChange = useSetAtom(handleViewFieldChangeAtom);

  const fieldMap = useMemo(() => {
    const map = new Map<string, ViewFieldProperty>();
    for (const field of fields) {
      map.set(toCompositeFieldKey(field.joinConditionId, field.code), field);
    }
    return map;
  }, [fields]);

  const options = useMemo<ComboboxOption[]>(
    () =>
      fields.map((field) => {
        const codeMeta = t('common.autocomplete.options.fieldCode', field.code);
        return {
          value: toCompositeFieldKey(field.joinConditionId, field.code),
          label: field.label,
          meta: field.appName
            ? `${t('common.autocomplete.options.appName', field.appName)} · ${codeMeta}`
            : codeMeta,
          icon: getKintoneFieldTypeIcon(field.type, 16),
          keywords: [field.code, field.appName ?? '', field.type],
        };
      }),
    [fields]
  );

  const selectedKey = value.fieldCode
    ? toCompositeFieldKey(value.joinConditionId, value.fieldCode)
    : '';

  return (
    <Combobox
      label={t('config.app.form.view-fields.fieldCode.label')}
      value={selectedKey}
      options={options}
      width='lg'
      onChange={(nextKey) => onFieldChange(index, fieldMap.get(nextKey) ?? null)}
    />
  );
}

function FieldCodeSelectContainer(props: FieldCodeSelectProps) {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <FieldCodeSelect {...props} />
    </Suspense>
  );
}

const FieldRow: FC<{
  value: PluginViewField;
  index: number;
  dragHandle: React.ReactNode;
  addRow: (index: number) => void;
  deleteRow: (index: number) => void;
  deletable: boolean;
}> = ({ value, index, dragHandle, addRow, deleteRow, deletable }) => {
  const onDialogOpen = useSetAtom(handleDialogOpenAtom(index));
  const onWidthChange = useSetAtom(handleViewFieldWidthChangeAtom);

  return (
    <Inline gap='sm' align='center'>
      {dragHandle}
      <FieldCodeSelectContainer index={index} value={value} />
      <NumberField
        label={t('config.app.form.view-fields.width.label')}
        value={value.width}
        min={0}
        width='sm'
        endAdornment='px'
        onValueChange={(nextWidth) => onWidthChange(index, String(nextWidth))}
      />
      <Inline gap='xs' align='center' wrap={false}>
        <Tooltip content={t('config.app.form.view-fields.tooltip.showDetail')}>
          <IconButton
            size='sm'
            aria-label={t('config.app.form.view-fields.tooltip.showDetail')}
            onClick={onDialogOpen}
          >
            <Settings className='size-4' strokeWidth={1.75} aria-hidden='true' />
          </IconButton>
        </Tooltip>
        <Tooltip content={t('config.app.form.view-fields.tooltip.addField')}>
          <IconButton
            size='sm'
            aria-label={t('config.app.form.view-fields.tooltip.addField')}
            onClick={() => addRow(index)}
          >
            <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
          </IconButton>
        </Tooltip>
        {deletable && (
          <Tooltip content={t('config.app.form.view-fields.tooltip.deleteField')}>
            <IconButton
              size='sm'
              aria-label={t('config.app.form.view-fields.tooltip.deleteField')}
              onClick={() => deleteRow(index)}
            >
              <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </Tooltip>
        )}
      </Inline>
    </Inline>
  );
};

const ViewFieldsList: FC = () => {
  const { addItem, deleteItem } = useArray(viewFieldsAtom);
  const [selectedFields, setViewFields] = useAtom(viewFieldsAtom);

  return (
    <SortableList
      items={selectedFields}
      onReorder={setViewFields}
      gap='sm'
      renderItem={({ item, index, dragHandle }) => (
        <Suspense fallback={<Placeholder />}>
          <FieldRow
            value={item}
            index={index}
            dragHandle={dragHandle}
            addRow={(i) => addItem({ index: i + 1, newItem: getNewViewField() })}
            deleteRow={deleteItem}
            deletable={selectedFields.length > 1}
          />
        </Suspense>
      )}
    />
  );
};

const ViewFieldsForm: FC = () => (
  <>
    <Suspense
      fallback={
        <div className='flex flex-col gap-2.5'>
          {Array.from({ length: 3 }, (_, i) => (
            <Placeholder key={i} />
          ))}
        </div>
      }
    >
      <ViewFieldsList />
    </Suspense>
    <Dialog />
  </>
);

export default ViewFieldsForm;
