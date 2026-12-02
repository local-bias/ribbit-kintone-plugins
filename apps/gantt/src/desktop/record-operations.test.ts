import {
  addRecord,
  deleteAllRecords,
  getAllRecords,
  type kintoneAPI,
  updateRecord,
} from '@konomi-app/kintone-utilities';
import { store } from '@repo/jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ganttRecordsAtom } from './public-state';
import {
  buildCategoryFieldValue,
  createNewTask,
  deleteTask,
  duplicateTask,
  formatDate,
  getRecordsSnapshot,
  optimisticUpdateRecord,
  refreshSingleRecord,
  restoreRecordsSnapshot,
  updateTaskAssignee,
  updateTaskCategory,
  updateTaskDates,
  updateTaskProgress,
} from './record-operations';

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  addRecord: vi.fn(),
  deleteAllRecords: vi.fn(),
  getAllRecords: vi.fn(),
  updateRecord: vi.fn(),
}));

const sampleRecords = (): kintoneAPI.RecordData[] => [
  {
    $id: { type: '__ID__', value: '1' },
    title: { type: 'SINGLE_LINE_TEXT', value: 'タスク1' },
    start: { type: 'DATE', value: '2026-06-01' },
  },
  {
    $id: { type: '__ID__', value: '2' },
    title: { type: 'SINGLE_LINE_TEXT', value: 'タスク2' },
    start: { type: 'DATE', value: '2026-06-05' },
  },
];

describe('gantt record-operations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.set(ganttRecordsAtom, sampleRecords());
  });

  afterEach(() => {
    store.set(ganttRecordsAtom, []);
  });

  it('formatDate と buildCategoryFieldValue がフィールド種別に応じた値を生成する', () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(formatDate(new Date(2026, 11, 25))).toBe('2026-12-25');

    expect(buildCategoryFieldValue('alice', 'USER_SELECT')).toEqual({ value: [{ code: 'alice' }] });
    expect(buildCategoryFieldValue('', 'USER_SELECT')).toEqual({ value: [] });
    expect(buildCategoryFieldValue('dev', 'GROUP_SELECT')).toEqual({ value: [{ code: 'dev' }] });
    expect(buildCategoryFieldValue('A', 'CHECK_BOX')).toEqual({ value: ['A'] });
    expect(buildCategoryFieldValue('', 'MULTI_SELECT')).toEqual({ value: [] });
    expect(buildCategoryFieldValue('通常', 'DROP_DOWN')).toEqual({ value: '通常' });
  });

  it('optimisticUpdateRecord とスナップショット復元が対象レコードのみを更新・ロールバックする', () => {
    const snapshot = getRecordsSnapshot();

    optimisticUpdateRecord('1', { start: { value: '2026-06-10' } });
    const afterUpdate = store.get(ganttRecordsAtom);
    expect(afterUpdate[0]?.start?.value).toBe('2026-06-10');
    expect(afterUpdate[1]).toBe(snapshot[1]);

    restoreRecordsSnapshot(snapshot);
    expect(store.get(ganttRecordsAtom)[0]?.start?.value).toBe('2026-06-01');
  });

  it('日付・カテゴリ・担当者・進捗更新・削除の各 API が正しいペイロードで呼ばれる', async () => {
    await updateTaskDates({
      appId: 5,
      taskId: '12',
      startDateFieldCode: 'start',
      endDateFieldCode: 'end',
      newStartDate: new Date(2026, 5, 1),
      newEndDate: new Date(2026, 5, 10),
    });
    expect(updateRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        app: 5,
        id: 12,
        record: { start: { value: '2026-06-01' }, end: { value: '2026-06-10' } },
      })
    );

    await updateTaskCategory({
      appId: 5,
      taskId: '12',
      categoryFieldCode: 'owner',
      newCategory: 'bob',
      fieldType: 'USER_SELECT',
    });
    expect(updateRecord).toHaveBeenLastCalledWith(
      expect.objectContaining({
        record: { owner: { value: [{ code: 'bob' }] } },
      })
    );

    await updateTaskAssignee({
      appId: 5,
      taskId: '12',
      assigneeFieldCode: 'assignee',
      newAssigneeCode: '',
    });
    expect(updateRecord).toHaveBeenLastCalledWith(
      expect.objectContaining({
        record: { assignee: { value: [] } },
      })
    );

    await updateTaskProgress({
      appId: 5,
      taskId: '12',
      progressFieldCode: 'progress',
      progress: 75,
    });
    expect(updateRecord).toHaveBeenLastCalledWith(
      expect.objectContaining({
        record: { progress: { value: '75' } },
      })
    );

    await deleteTask({ appId: 5, taskId: '12' });
    expect(deleteAllRecords).toHaveBeenCalledWith(expect.objectContaining({ app: 5, ids: [12] }));
  });

  it('duplicateTask はシステムフィールドを除外し、createNewTask はカテゴリ初期値を含めて addRecord を呼ぶ', async () => {
    await duplicateTask({
      appId: 5,
      record: {
        $id: { value: '1' },
        $revision: { value: '3' },
        レコード番号: { value: '1' },
        作成者: { value: { code: 'admin' } },
        title: { value: '元タスク' },
        memo: { value: 'メモ' },
      },
    });
    expect(addRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        app: 5,
        record: { title: { value: '元タスク' }, memo: { value: 'メモ' } },
      })
    );

    await createNewTask({
      appId: 5,
      titleFieldCode: 'title',
      startDateFieldCode: 'start',
      endDateFieldCode: 'end',
      title: '新規タスク',
      startDate: '2026-06-01',
      endDate: '2026-06-05',
      categoryFields: [
        { fieldCode: 'dept', value: '開発', code: 'dev', fieldType: 'DROP_DOWN' },
        { fieldCode: '', value: '', code: '', fieldType: 'DROP_DOWN' },
      ],
    });
    expect(addRecord).toHaveBeenLastCalledWith(
      expect.objectContaining({
        app: 5,
        record: {
          title: { value: '新規タスク' },
          start: { value: '2026-06-01' },
          end: { value: '2026-06-05' },
          dept: { value: 'dev' },
        },
      })
    );
  });

  it('refreshSingleRecord は再取得結果で該当レコードを置換し、0件なら一覧から除外する', async () => {
    const updatedRecord: kintoneAPI.RecordData = {
      $id: { type: '__ID__', value: '1' },
      title: { type: 'SINGLE_LINE_TEXT', value: '更新後タスク1' },
    };
    vi.mocked(getAllRecords).mockResolvedValueOnce([updatedRecord]);

    await refreshSingleRecord({ appId: 5, taskId: '1', fields: ['title'] });
    expect(getAllRecords).toHaveBeenCalledWith(
      expect.objectContaining({
        app: 5,
        fields: ['$id', 'title'],
        query: '$id = "1"',
      })
    );
    expect(store.get(ganttRecordsAtom)[0]?.title?.value).toBe('更新後タスク1');

    vi.mocked(getAllRecords).mockResolvedValueOnce([]);
    await refreshSingleRecord({ appId: 5, taskId: '1', fields: ['title'] });
    expect(store.get(ganttRecordsAtom).map((r) => r.$id?.value)).toEqual(['2']);
  });
});
