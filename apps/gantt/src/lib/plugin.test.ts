import { describe, expect, it } from 'vitest';
import { ganttEdition } from '#edition';
import {
  getCategoryFieldCodes,
  getGanttRecordFieldCodes,
  getNewCondition,
  isPluginConditionMet,
} from './plugin';

describe('gantt lib/plugin helpers', () => {
  it('isPluginConditionMet は必須 4 項目がすべて揃っている場合のみ true を返す', () => {
    const base = getNewCondition();
    expect(isPluginConditionMet(base)).toBe(false);

    const valid = {
      ...base,
      viewId: '10',
      titleFieldCode: 'title',
      startDateFieldCode: 'start',
      endDateFieldCode: 'end',
    };
    expect(isPluginConditionMet(valid)).toBe(true);
    expect(isPluginConditionMet({ ...valid, endDateFieldCode: '' })).toBe(false);
  });

  it('getGanttRecordFieldCodes は重複排除し、エディションの dependencies 機能に応じて依存フィールドを制御する', () => {
    const condition = {
      ...getNewCondition(),
      titleFieldCode: 'title',
      startDateFieldCode: 'start',
      endDateFieldCode: 'end',
      assigneeFieldCode: 'assignee',
      categories: [
        { fieldCode: 'cat1', colors: [] },
        { fieldCode: '', colors: [] },
        { fieldCode: 'cat2', colors: [] },
      ],
      progressFieldCode: 'progress',
      categorySortFieldCode: 'sort',
      dependencyFieldCode: 'predecessors',
      tooltipFieldCodes: ['memo', 'title'],
    };

    expect(getCategoryFieldCodes(condition)).toEqual(['cat1', 'cat2']);

    const fields = getGanttRecordFieldCodes(condition);
    expect(fields).toContain('title');
    expect(fields).toContain('cat1');
    expect(fields).toContain('memo');
    // 重複排除確認
    expect(fields.filter((f) => f === 'title')).toHaveLength(1);
    // エディションの dependencies 機能フラグに応じた切替検証
    expect(fields.includes('predecessors')).toBe(ganttEdition.features.dependencies);
  });
});
