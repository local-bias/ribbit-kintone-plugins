/**
 * プロセス管理のアクションを一括実行するための純粋関数群。
 */

export type StatusAssigneeType = 'ONE' | 'ALL' | 'ANY';

export type StatusStateLike = {
  name: string;
  assignee: { type: StatusAssigneeType; entities: unknown[] };
};

export type StatusActionLike = {
  name: string;
  from: string;
  to: string;
  filterCond: string;
};

/** プロセス管理のアクションを識別するキー（同名アクションが複数の状態にあり得るため from と組で扱う） */
export const getActionKey = (action: Pick<StatusActionLike, 'name' | 'from'>): string =>
  `${action.from}\u0000${action.name}`;

/**
 * kintone のクエリ文字列リテラルとして使えるようにエスケープする。
 */
export const escapeQueryString = (value: string): string =>
  `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/**
 * 設定で許可されたアクションだけに絞る。制限なしの場合はすべて。
 */
export const filterAllowedActions = <T extends StatusActionLike>(
  actions: T[],
  config: { allowedActionsEnabled: boolean; allowedActions: string[] }
): T[] => {
  if (!config.allowedActionsEnabled) {
    return actions;
  }
  return actions.filter((action) => config.allowedActions.includes(action.name));
};

/**
 * アクションの実行対象になるレコードを取り出すクエリを組み立てる。
 *
 * - 表示中の一覧の絞り込み条件
 * - アクションの実行元ステータスにあるレコード
 * - アクションに設定された実行条件（filterCond）
 * - 実行元ステータスに作業者が設定されている場合は、ログインユーザーが作業者のレコード
 *
 * をすべて満たすものだけを対象にする（kintone 側で必ず失敗するレコードを最初から除く）。
 */
export const buildTargetQuery = (params: {
  viewCondition: string;
  statusFieldCode: string;
  assigneeFieldCode: string | null;
  action: StatusActionLike;
  fromStateHasAssignee: boolean;
}): string => {
  const parts: string[] = [];
  const view = params.viewCondition.trim();
  if (view) {
    parts.push(`(${view})`);
  }
  parts.push(`${params.statusFieldCode} in (${escapeQueryString(params.action.from)})`);
  const filter = params.action.filterCond.trim();
  if (filter) {
    parts.push(`(${filter})`);
  }
  if (params.fromStateHasAssignee && params.assigneeFieldCode) {
    parts.push(`${params.assigneeFieldCode} in (LOGINUSER())`);
  }
  return parts.join(' and ');
};

/**
 * 実行元ステータスに作業者が設定されているかどうか。
 * 作業者がいる場合、kintone では現在の作業者しかアクションを実行できない。
 */
export const stateHasAssignee = (state: StatusStateLike | undefined): boolean =>
  Boolean(state && state.assignee.entities.length > 0);

/**
 * 移行先ステータスで作業者を 1 人選ぶ必要があるかどうか。
 * 作業者の候補が複数になり得る「次のユーザーから作業者を選択」の場合、API に作業者の指定が要る。
 */
export const needsAssigneeSelection = (state: StatusStateLike | undefined): boolean =>
  Boolean(state && state.assignee.type === 'ONE' && state.assignee.entities.length > 0);

const FULLWIDTH_DIGIT_OFFSET = 0xfee0;

/**
 * 利用者が入力した件数を数値に変換する。全角数字・カンマ・末尾の「件」を許容する。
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

export type ExecuteGuardState = {
  targetCount: number;
  maxRecords: number;
  countConfirmationRequired: boolean;
  countInput: string;
  assigneeRequired: boolean;
  assigneeInput: string;
};

export type ExecuteBlockReason = 'empty' | 'overLimit' | 'assigneeMissing' | 'countMismatch';

/**
 * 実行ボタンを押せない理由を返す。押せる場合は null。
 */
export const getExecuteBlockReason = (state: ExecuteGuardState): ExecuteBlockReason | null => {
  if (state.targetCount <= 0) {
    return 'empty';
  }
  if (state.maxRecords > 0 && state.targetCount > state.maxRecords) {
    return 'overLimit';
  }
  if (state.assigneeRequired && state.assigneeInput.trim() === '') {
    return 'assigneeMissing';
  }
  if (state.countConfirmationRequired && parseCountInput(state.countInput) !== state.targetCount) {
    return 'countMismatch';
  }
  return null;
};

/**
 * 取得したレコードから、アクション実行に使う ID の配列を作る。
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
