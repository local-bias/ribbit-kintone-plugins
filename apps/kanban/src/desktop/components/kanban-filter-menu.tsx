import styled from '@emotion/styled';
import { useAtom, useAtomValue, useSetAtom } from '@repo/jotai';
import { kanbanEdition } from '#edition';
import { type FC, useMemo } from 'react';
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

const Button = styled.button<{ active?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border: 1px solid ${({ active }) => (active ? '#3b82f6' : '#d1d5db')};
  border-radius: 6px;
  background: ${({ active }) => (active ? '#eff6ff' : '#ffffff')};
  color: ${({ active }) => (active ? '#1d4ed8' : '#334155')};
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
  &:hover {
    border-color: #3b82f6;
    color: #1d4ed8;
  }
`;

const Badge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #3b82f6;
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
`;

const Popover = styled.div`
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: 280px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  box-shadow:
    0 10px 15px -3px rgba(0, 0, 0, 0.1),
    0 4px 6px -4px rgba(0, 0, 0, 0.1);
  padding: 14px;
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const Label = styled.label`
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.03em;
`;

const Select = styled.select`
  padding: 6px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #ffffff;
  color: #1e293b;
  font-size: 13px;
  cursor: pointer;
  &:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.12);
  }
  &:disabled {
    background: #f1f5f9;
    color: #94a3b8;
    cursor: not-allowed;
  }
`;

const Wrapper = styled.div`
  position: relative;
  display: inline-block;
`;

const ClearButton = styled.button`
  align-self: flex-start;
  border: none;
  background: none;
  color: #64748b;
  font-size: 12px;
  cursor: pointer;
  padding: 4px 0;
  &:hover {
    color: #ef4444;
  }
  &:disabled {
    color: #cbd5e1;
    cursor: not-allowed;
  }
`;

interface Props {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export const KanbanFilterMenu: FC<Props> = ({ open, onToggle, onClose }) => {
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
    <Wrapper>
      <Button active={activeCount > 0} onClick={onToggle} type='button'>
        <span>⚲</span>
        {t('desktop.toolbar.filter')}
        {activeCount > 0 && <Badge>{activeCount}</Badge>}
      </Button>
      {open && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 99 }}
            onClick={onClose}
            aria-hidden='true'
          />
          <Popover onClick={(e) => e.stopPropagation()}>
            {hasAssigneeFilter && (
              <Field>
                <Label>{t('desktop.filter.assignee')}</Label>
                <Select
                  value={assignee ?? ''}
                  onChange={(e) => setAssignee(e.target.value || null)}
                  disabled={!kanbanEdition.features.filters}
                >
                  <option value=''>{t('desktop.filter.any')}</option>
                  {assigneeOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {hasPriorityFilter && (
              <Field>
                <Label>{t('desktop.filter.priority')}</Label>
                <Select
                  value={priority ?? ''}
                  onChange={(e) => setPriority(e.target.value || null)}
                  disabled={!kanbanEdition.features.filters}
                >
                  <option value=''>{t('desktop.filter.any')}</option>
                  {priorityOptions.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {hasDeadlineFilter && (
              <Field>
                <Label>{t('desktop.filter.deadline')}</Label>
                <Select
                  value={deadlineBucket ?? ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDeadlineBucket(v ? (v as DeadlineBucket) : null);
                  }}
                  disabled={!kanbanEdition.features.filters}
                >
                  <option value=''>{t('desktop.filter.any')}</option>
                  <option value='overdue'>{t('desktop.filter.deadline.overdue')}</option>
                  <option value='today'>{t('desktop.filter.deadline.today')}</option>
                  <option value='soon'>{t('desktop.filter.deadline.soon')}</option>
                  <option value='future'>{t('desktop.filter.deadline.future')}</option>
                  <option value='none'>{t('desktop.filter.deadline.none')}</option>
                </Select>
              </Field>
            )}
            <ClearButton type='button' onClick={clearAll} disabled={activeCount === 0}>
              × {t('desktop.filter.clear')}
            </ClearButton>
          </Popover>
        </>
      )}
    </Wrapper>
  );
};
