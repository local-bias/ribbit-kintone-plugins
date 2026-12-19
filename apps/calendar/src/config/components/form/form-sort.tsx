import { SelectField, Stack } from '@repo/design-system';
import { useAtom } from 'jotai';
import { sortableFieldsAtom } from '@/config/states/kintone';
import { calendarSortState, sortOrderState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { type EventSortOrder, EventSortOrderSchema } from '@/schema/plugin-config';
import { ConfigFieldSelect } from './field-select';

const SORT_ORDER_LABEL_KEYS = {
  asc: 'config.form.sortOrder.asc',
  desc: 'config.form.sortOrder.desc',
} as const satisfies Record<EventSortOrder, Parameters<typeof t>[0]>;

/** 同じ時刻の予定の並び順を決めるフィールドと、その並び順 */
export default function FormSort() {
  const [fieldCode, setFieldCode] = useAtom(calendarSortState);
  const [sortOrder, setSortOrder] = useAtom(sortOrderState);

  return (
    <Stack gap='md'>
      <ConfigFieldSelect
        fieldPropertiesAtom={sortableFieldsAtom}
        onChange={setFieldCode}
        fieldCode={fieldCode}
        placeholder={t('config.form.selectField')}
      />
      <SelectField
        label={t('config.form.sortOrder')}
        disabled={!fieldCode}
        value={sortOrder}
        width='sm'
        options={EventSortOrderSchema.options.map((order) => ({
          value: order,
          label: t(SORT_ORDER_LABEL_KEYS[order]),
        }))}
        onChange={(event) => setSortOrder(EventSortOrderSchema.parse(event.currentTarget.value))}
      />
    </Stack>
  );
}
