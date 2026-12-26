import {
  addRecord,
  deleteAllRecords,
  getAllRecords,
  type kintoneAPI,
  updateRecord,
  updateRecordStatus,
} from '@konomi-app/kintone-utilities';
import { store } from '@repo/jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kanbanRecordsAtom } from './public-state';
import {
  addNewCard,
  deleteCard,
  duplicateCard,
  getRecordsSnapshot,
  optimisticUpdateRecord,
  refreshRecords,
  refreshSingleRecord,
  restoreRecordsSnapshot,
  updateCardFields,
  updateCardProcessStatus,
} from './record-operations';

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  addRecord: vi.fn(),
  deleteAllRecords: vi.fn(),
  getAllRecords: vi.fn(),
  updateRecord: vi.fn(),
  updateRecordStatus: vi.fn(),
}));

const sampleRecords = (): kintoneAPI.RecordData[] => [
  {
    $id: { type: '__ID__', value: '1' },
    title: { type: 'SINGLE_LINE_TEXT', value: 'カード1' },
    status: { type: 'DROP_DOWN', value: '未着手' },
  },
  {
    $id: { type: '__ID__', value: '2' },
    title: { type: 'SINGLE_LINE_TEXT', value: 'カード2' },
    status: { type: 'DROP_DOWN', value: '進行中' },
  },
];

describe('kanban record-operations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.set(kanbanRecordsAtom, sampleRecords());
  });

  afterEach(() => {
    store.set(kanbanRecordsAtom, []);
  });

  it('optimisticUpdateRecord とスナップショット復元、updateCardFields が楽観的更新と API 更新を行う', async () => {
    const snapshot = getRecordsSnapshot();

    await updateCardFields({
      appId: 8,
      taskId: '1',
      updates: { status: { value: '完了' } },
    });

    expect(store.get(kanbanRecordsAtom)[0]?.status?.value).toBe('完了');
    expect(updateRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        app: 8,
        id: 1,
        record: { status: { value: '完了' } },
      })
    );

    restoreRecordsSnapshot(snapshot);
    expect(store.get(kanbanRecordsAtom)[0]?.status?.value).toBe('未着手');

    optimisticUpdateRecord('2', { title: { value: '変更後' } });
    expect(store.get(kanbanRecordsAtom)[1]?.title?.value).toBe('変更後');
  });

  it('addNewCard / updateCardProcessStatus / deleteCard / duplicateCard が正しく API を呼び出す', async () => {
    vi.mocked(addRecord).mockResolvedValueOnce({ id: '99', revision: '1' });
    const created = await addNewCard({ appId: 8, record: { title: { value: '新規' } } });
    expect(created).toEqual({ id: '99' });

    await updateCardProcessStatus({ appId: 8, taskId: '1', action: '承認する' });
    expect(updateRecordStatus).toHaveBeenCalledWith(
      expect.objectContaining({ app: 8, id: 1, action: '承認する' })
    );

    await deleteCard({ appId: 8, taskId: '1' });
    expect(store.get(kanbanRecordsAtom).map((r) => r.$id?.value)).toEqual(['2']);
    expect(deleteAllRecords).toHaveBeenCalledWith(expect.objectContaining({ app: 8, ids: [1] }));

    await duplicateCard({
      appId: 8,
      record: {
        $id: { value: '2' },
        $revision: { value: '1' },
        ステータス: { value: '進行中' },
        title: { value: 'カード2' },
      },
    });
    expect(addRecord).toHaveBeenLastCalledWith(
      expect.objectContaining({ app: 8, record: { title: { value: 'カード2' } } })
    );
  });

  it('refreshRecords と refreshSingleRecord がレコード一覧の更新・単一置換・削除反映を行う', async () => {
    const refreshed: kintoneAPI.RecordData[] = [
      { $id: { type: '__ID__', value: '10' }, title: { type: 'SINGLE_LINE_TEXT', value: '最新' } },
      {
        $id: { type: '__ID__', value: '11' },
        title: { type: 'SINGLE_LINE_TEXT', value: '別カード' },
      },
    ];
    vi.mocked(getAllRecords).mockResolvedValueOnce(refreshed);

    await refreshRecords({ appId: 8, fields: ['title'], query: 'order by $id desc' });
    expect(getAllRecords).toHaveBeenCalledWith(
      expect.objectContaining({
        app: 8,
        fields: ['$id', 'title'],
        query: 'order by $id desc',
      })
    );
    expect(store.get(kanbanRecordsAtom)).toEqual(refreshed);

    // 単一レコードの正常置換
    const replaced: kintoneAPI.RecordData = {
      $id: { type: '__ID__', value: '10' },
      title: { type: 'SINGLE_LINE_TEXT', value: '更新後タイトル' },
    };
    vi.mocked(getAllRecords).mockResolvedValueOnce([replaced]);
    await refreshSingleRecord({ appId: 8, taskId: '10', fields: ['title'] });
    expect(getAllRecords).toHaveBeenLastCalledWith(
      expect.objectContaining({
        app: 8,
        fields: ['$id', 'title'],
        query: '$id = "10"',
      })
    );
    expect(store.get(kanbanRecordsAtom)[0]?.title?.value).toBe('更新後タイトル');
    expect(store.get(kanbanRecordsAtom)[1]?.title?.value).toBe('別カード');

    // 0 件返却時は該当レコードのみ除外
    vi.mocked(getAllRecords).mockResolvedValueOnce([]);
    await refreshSingleRecord({ appId: 8, taskId: '10', fields: ['title'] });
    expect(store.get(kanbanRecordsAtom).map((r) => r.$id?.value)).toEqual(['11']);
  });

  it('更新に失敗したら書き換えたフィールドだけを元に戻し、通信中の他の変更は保つ', async () => {
    vi.mocked(updateRecord).mockImplementationOnce(async () => {
      optimisticUpdateRecord('1', { title: { value: '通信中に変更' } });
      throw new Error('update failed');
    });

    await expect(
      updateCardFields({ appId: 8, taskId: '1', updates: { status: { value: '完了' } } })
    ).rejects.toThrow('update failed');

    const record = store.get(kanbanRecordsAtom)[0];
    expect(record?.status?.value).toBe('未着手');
    expect(record?.title?.value).toBe('通信中に変更');
  });

  it('通信中に同じフィールドが再度変更されていたら、失敗しても新しい値を保つ', async () => {
    vi.mocked(updateRecord).mockImplementationOnce(async () => {
      optimisticUpdateRecord('1', { status: { value: '進行中' } });
      throw new Error('update failed');
    });

    await expect(
      updateCardFields({ appId: 8, taskId: '1', updates: { status: { value: '完了' } } })
    ).rejects.toThrow('update failed');

    expect(store.get(kanbanRecordsAtom)[0]?.status?.value).toBe('進行中');
  });

  it('削除に失敗したらカードを元の位置に戻す', async () => {
    vi.mocked(deleteAllRecords).mockRejectedValueOnce(new Error('delete failed'));

    await expect(deleteCard({ appId: 8, taskId: '1' })).rejects.toThrow('delete failed');

    expect(store.get(kanbanRecordsAtom)).toEqual(sampleRecords());
  });
});
