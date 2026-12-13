import { Badge, Button, Popover, SelectField, Stack } from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { type FC, useMemo } from 'react';
import { kanbanEdition } from '#edition';
import { t } from '@/lib/i18n';
import type { DeadlineBucket } from '../hooks/use-kanban-layout';
import {
  activeFilterCountAtom,
  clearAllFiltersAtom,
  currentConditionAtom,
  filterAssigneeAtom,
  filterDeadlineBucketAtom,
  filterPriorityAtom,
  kanbanFormFieldsAtom,
  kanbanRecordsAtom,
} from '../public-state';

export const KanbanFilterMenu: FC = () => {
  const activeCount = useAtomValue(activeFilterCountAtom);
  const clearAll = useSetAtom(clearAllFiltersAtom);
  const condition = useAtomValue(currentConditionAtom);
  const records = useAtomValue(kanbanRecordsAtom);
  const formFields = useAtomValue(kanbanFormFieldsAtom);
  const [assignee, setAssignee] = useAtom(filterAssigneeAtom);
  const [priority, setPriority] = useAtom(filterPriorityAtom);
  const [deadlineBucket, setDeadlineBucket] = useAtom(filterDeadlineBucketAtom);

  // ─── 担当者候補（レコードから抽出、ユニーク） ──────────
  const assigneeOptions = useMemo(() => {
    if (!condition?.assigneeFieldCode) return [];
    const set = new Set<string>();
    for (const record of records) {
      const field = record[condition.assigneeFieldCode];
      if (field && Array.isArray((field as { value: unknown[] }).value)) {
        for (const u of (field as { value: { name: string }[] }).value) {
          if (u?.name) set.add(u.name);
        }
      }
    }
    return [...set].sort();
  }, [records, condition?.assigneeFieldCode]);

  // ─── 優先度候補（フォームメタ or レコードから抽出） ──────────
  const priorityOptions = useMemo(() => {
    if (!condition?.priorityFieldCode) return [];
    const field = formFields.find((f) => f.code === condition.priorityFieldCode);
    if (field && (field.type === 'DROP_DOWN' || field.type === 'RADIO_BUTTON')) {
      const opts = (field as { options: Record<string, { label: string; index: string }> }).options;
      return Object.values(opts)
        .sort((a, b) => Number(a.index) - Number(b.index))
        .map((o) => o.label);
    }
    const set = new Set<string>();
    for (const record of records) {
      const v = (record[condition.priorityFieldCode] as { value: string })?.value;
      if (v) set.add(v);
    }
    return [...set];
  }, [records, formFields, condition?.priorityFieldCode]);

  const hasAssigneeFilter = !!condition?.assigneeFieldCode;
  const hasPriorityFilter = !!condition?.priorityFieldCode;
  const hasDeadlineFilter = !!condition?.deadlineFieldCode;

  if (!hasAssigneeFilter && !hasPriorityFilter && !hasDeadlineFilter) {
    return null;
  }

  return (
    <Popover
      active={activeCount > 0}
      align='start'
      width='md'
      triggerSize='sm'
      triggerStartIcon={<SlidersHorizontal className='size-3.5' strokeWidth={1.75} />}
      triggerLabel={
        <span className='inline-flex items-center gap-1.5'>
          <span>{t('desktop.toolbar.filter')}</span>
          {activeCount > 0 && <Badge tone='primary'>{activeCount}</Badge>}
        </span>
      }
      panelAriaLabel={t('desktop.filter.title')}
    >
      <Stack gap='sm'>
        {hasAssigneeFilter && (
          <SelectField
            size='sm'
            label={t('desktop.filter.assignee')}
            value={assignee ?? ''}
            disabled={!kanbanEdition.features.filters}
            onChange={(event) => setAssignee(event.currentTarget.value || null)}
            options={[
              { value: '', label: t('desktop.filter.any') },
              ...assigneeOptions.map((name) => ({ value: name, label: name })),
            ]}
          />
        )}
        {hasPriorityFilter && (
          <SelectField
            size='sm'
            label={t('desktop.filter.priority')}
            value={priority ?? ''}
            disabled={!kanbanEdition.features.filters}
            onChange={(event) => setPriority(event.currentTarget.value || null)}
            options={[
              { value: '', label: t('desktop.filter.any') },
              ...priorityOptions.map((value) => ({ value, label: value })),
            ]}
          />
        )}
        {hasDeadlineFilter && (
          <SelectField
            size='sm'
            label={t('desktop.filter.deadline')}
            value={deadlineBucket ?? ''}
            disabled={!kanbanEdition.features.filters}
            onChange={(event) => {
              const v = event.currentTarget.value;
              setDeadlineBucket(v ? (v as DeadlineBucket) : null);
            }}
            options={[
              { value: '', label: t('desktop.filter.any') },
              { value: 'overdue', label: t('desktop.filter.deadline.overdue') },
              { value: 'today', label: t('desktop.filter.deadline.today') },
              { value: 'soon', label: t('desktop.filter.deadline.soon') },
              { value: 'future', label: t('desktop.filter.deadline.future') },
              { value: 'none', label: t('desktop.filter.deadline.none') },
            ]}
          />
        )}
        <div className='flex justify-end border-t border-hairline pt-2'>
          <Button
            variant='ghost'
            size='sm'
            disabled={activeCount === 0}
            startIcon={<RotateCcw className='size-3.5' strokeWidth={1.75} />}
            onClick={clearAll}
          >
            {t('desktop.filter.clear')}
          </Button>
        </div>
      </Stack>
    </Popover>
  );
};
