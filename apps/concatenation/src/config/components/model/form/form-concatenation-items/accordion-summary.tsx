import { CONCATENATION_ITEM_TYPES } from '@/lib/plugin';

export function getConcatenationItemLabel(
  item: Plugin.Condition['concatenationItems'][number]
): string {
  const label = CONCATENATION_ITEM_TYPES.find((type) => type.value === item.type)?.label ?? '';

  switch (item.type) {
    case 'string':
      return `${label} ${item.value ? `(${item.value})` : ''}`.trim();
    case 'field':
      return `${label} ${item.value ? `(${item.value})` : ''}`.trim();
    case 'subtable':
      return `${label} ${item.columnField ? `(${item.value} / ${item.columnField})` : ''}`.trim();
    default:
      return label;
  }
}
