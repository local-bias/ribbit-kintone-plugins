/**
 * 一括削除の安全確認に使う純粋関数群。
 */

const FULLWIDTH_DIGIT_OFFSET = 0xfee0;

/**
 * 利用者が入力した件数を数値に変換する。
 * 全角数字・桁区切りのカンマ・前後の空白・末尾の「件」を許容する。
 * 数値として読めない場合は null を返す。
 */
export const parseCountInput = (input: string): number | null => {
  const normalized = input
    .trim()
    .replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - FULLWIDTH_DIGIT_OFFSET))
    .replace(/[,，]/g, '')
    .replace(/件$/, '')
    .trim();
  if (!/^\d+$/.test(normalized)) {
    return null;
  }
  return Number(normalized);
};

/**
 * 入力された件数が削除対象の件数と一致するかどうか。
 */
export const isCountConfirmed = (input: string, targetCount: number): boolean => {
  if (targetCount <= 0) {
    return false;
  }
  return parseCountInput(input) === targetCount;
};

/**
 * 設定された上限件数を超えているかどうか（上限 0 は無制限）。
 */
export const exceedsMaxRecords = (count: number, maxRecords: number): boolean => {
  return maxRecords > 0 && count > maxRecords;
};

/**
 * 取得したレコードから削除に使うレコード ID を取り出す。
 * ID が読めないレコードは含めない。
 */
export const extractRecordIds = (records: Array<Record<string, unknown>>): number[] => {
  const ids: number[] = [];
  for (const record of records) {
    const field = record.$id as { value?: unknown } | undefined;
    const id = Number(field?.value);
    if (Number.isInteger(id) && id > 0) {
      ids.push(id);
    }
  }
  return ids;
};

export type DeleteGuardState = {
  targetCount: number;
  maxRecords: number;
  backupRequired: boolean;
  backupSaved: boolean;
  countConfirmationRequired: boolean;
  countInput: string;
};

export type DeleteBlockReason = 'empty' | 'overLimit' | 'backupMissing' | 'countMismatch';

/**
 * 削除ボタンを押せない理由を返す。押せる場合は null。
 */
export const getDeleteBlockReason = (state: DeleteGuardState): DeleteBlockReason | null => {
  if (state.targetCount <= 0) {
    return 'empty';
  }
  if (exceedsMaxRecords(state.targetCount, state.maxRecords)) {
    return 'overLimit';
  }
  if (state.backupRequired && !state.backupSaved) {
    return 'backupMissing';
  }
  if (state.countConfirmationRequired && !isCountConfirmed(state.countInput, state.targetCount)) {
    return 'countMismatch';
  }
  return null;
};
