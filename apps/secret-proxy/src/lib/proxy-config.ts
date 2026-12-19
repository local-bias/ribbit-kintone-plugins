import { nanoid } from 'nanoid';
import type { PluginCondition, PluginConfig, ProxyHttpMethod } from '@/schema/plugin-config';
import {
  doUrlPrefixesOverlap,
  getUrlOrigin,
  isValidHttpHeaderName,
  isValidProfileKey,
  normalizeUrlPrefix,
} from './url-matcher';

export interface ProxyConfigPayload {
  headers: Record<string, string>;
  data: Record<string, string>;
}

/**
 * 設定画面で編集する 1 行分の秘匿ヘッダー／秘匿パラメータのドラフト。
 * `value` が空かつ `persistedKey !== null` の場合は、kintone に保存済みの秘匿値をそのまま引き継ぐ。
 */
export interface SecretEntryDraft {
  id: string;
  key: string;
  value: string;
  persistedKey: string | null;
}

export interface ConditionSecretDraft {
  headers: SecretEntryDraft[];
  data: SecretEntryDraft[];
}

export interface PersistedProxyTarget {
  conditionId: string;
  urlPrefix: string;
  methods: ProxyHttpMethod[];
}

export interface ProxyUpsertOp {
  url: string;
  method: ProxyHttpMethod;
  headers: Record<string, string>;
  data: Record<string, string>;
}

export interface ProxyDeleteOp {
  url: string;
  method: ProxyHttpMethod;
}

export interface ProxySyncPlan {
  normalizedConditions: PluginCondition[];
  upserts: ProxyUpsertOp[];
  deletions: ProxyDeleteOp[];
  nextPersistedTargets: PersistedProxyTarget[];
  /** 既存の保存済みプロキシ設定をすべて削除する保存計画かどうか */
  isFullDeletion: boolean;
}

export type ProxyConfigReadResult =
  | { status: 'found'; payload: ProxyConfigPayload }
  | { status: 'not_found' }
  | { status: 'error'; error: unknown };

export class ProxySaveTimeoutError extends Error {
  readonly targetLabel: string;

  constructor(message: string, targetLabel: string) {
    super(message);
    this.name = 'ProxySaveTimeoutError';
    this.targetLabel = targetLabel;
  }
}

export type ProxyTransactionErrorCode =
  | 'SNAPSHOT_READ_FAILED'
  | 'SAVE_FAILED_ROLLED_BACK'
  | 'SAVE_FAILED_INCONSISTENT';

export class ProxyTransactionError extends Error {
  readonly code: ProxyTransactionErrorCode;
  readonly inconsistent: boolean;
  readonly unknownResultOps: readonly string[];
  readonly rollbackFailures: readonly string[];

  constructor(
    code: ProxyTransactionErrorCode,
    message: string,
    options?: {
      inconsistent?: boolean;
      unknownResultOps?: readonly string[];
      rollbackFailures?: readonly string[];
    }
  ) {
    super(message);
    this.name = 'ProxyTransactionError';
    this.code = code;
    this.inconsistent = options?.inconsistent ?? false;
    this.unknownResultOps = options?.unknownResultOps ?? [];
    this.rollbackFailures = options?.rollbackFailures ?? [];
  }
}

export const DEFAULT_SAVE_PROXY_TIMEOUT_MS = 30_000;

export function createEmptySecretEntry(): SecretEntryDraft {
  return {
    id: nanoid(),
    key: '',
    value: '',
    persistedKey: null,
  };
}

export function createEmptyConditionSecretDraft(): ConditionSecretDraft {
  return {
    headers: [],
    data: [],
  };
}

/**
 * kintone プラグインのプロキシ設定を保存する Promise ラッパー。
 * `kintone.plugin.app.setProxyConfig` には失敗コールバックが存在しないため、
 * タイムアウトを設けて非同期エラー時の永久ハングを防ぐ。
 */
export function saveProxyConfig(
  url: string,
  method: ProxyHttpMethod,
  headers: Record<string, string>,
  data: Record<string, string>,
  timeoutMs: number = DEFAULT_SAVE_PROXY_TIMEOUT_MS
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof kintone === 'undefined' || !kintone.plugin?.app?.setProxyConfig) {
      reject(new Error('kintone.plugin.app.setProxyConfig が利用できません。'));
      return;
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      reject(
        new ProxySaveTimeoutError(
          'kintone.plugin.app.setProxyConfig がタイムアウトしました。',
          `${method} ${url}`
        )
      );
    }, timeoutMs);

    try {
      kintone.plugin.app.setProxyConfig(url, method, headers, data, () => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve();
      });
    } catch (error) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    }
  });
}

/**
 * 任意の非同期保存処理（`storePluginConfig` 等）にタイムアウトを付与するラッパー。
 * コールバック未実行時に保存中のまま永久ハングするのを防ぐ。
 */
export async function runWithSaveTimeout<T>(
  task: () => Promise<T>,
  targetLabel: string,
  timeoutMs: number = DEFAULT_SAVE_PROXY_TIMEOUT_MS
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new ProxySaveTimeoutError(
              `${targetLabel} の保存処理がタイムアウトしました。`,
              targetLabel
            )
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/**
 * kintone プラグインのプロキシ設定を読み取り、「取得成功」「未登録」「読み取り失敗」を明確に区別して返す。
 */
export function readProxyConfigDetailed(
  url: string,
  method: ProxyHttpMethod
): ProxyConfigReadResult {
  if (typeof kintone === 'undefined' || !kintone.plugin?.app?.getProxyConfig) {
    return {
      status: 'error',
      error: new Error('kintone.plugin.app.getProxyConfig が利用できません。'),
    };
  }
  try {
    const saved = kintone.plugin.app.getProxyConfig(url, method) as
      | Partial<ProxyConfigPayload>
      | null
      | undefined;
    if (saved === null || saved === undefined) {
      return { status: 'not_found' };
    }
    if (typeof saved !== 'object') {
      return {
        status: 'error',
        error: new Error('kintone.plugin.app.getProxyConfig の戻り値が不正です。'),
      };
    }
    return {
      status: 'found',
      payload: {
        headers:
          saved.headers && typeof saved.headers === 'object'
            ? { ...(saved.headers as Record<string, string>) }
            : {},
        data:
          saved.data && typeof saved.data === 'object'
            ? { ...(saved.data as Record<string, string>) }
            : {},
      },
    };
  } catch (error) {
    return { status: 'error', error };
  }
}

/**
 * kintone プラグインのプロキシ設定を読み取る。
 */
export function readProxyConfig(url: string, method: ProxyHttpMethod): ProxyConfigPayload | null {
  const result = readProxyConfigDetailed(url, method);
  return result.status === 'found' ? result.payload : null;
}

/**
 * 保存済みの条件一覧から、kintone の `setProxyConfig` に登録されている前回保存ターゲット一覧を抽出する。
 * 無効なプロファイル（`enabled: false`）はシークレットを保持しないため対象外とする。
 */
export function extractPersistedTargets(
  conditions: readonly PluginCondition[]
): PersistedProxyTarget[] {
  const targets: PersistedProxyTarget[] = [];
  for (const condition of conditions) {
    if (!condition.enabled || !condition.urlPrefix || condition.methods.length === 0) {
      continue;
    }
    try {
      // 旧バージョンで登録済みの既知秘密 URL も削除・置換時に確実にクリーンアップ対象へ含める
      const normalizedUrl = normalizeUrlPrefix(condition.urlPrefix, {
        allowKnownSecretUrl: true,
      });
      targets.push({
        conditionId: condition.id,
        urlPrefix: normalizedUrl,
        methods: Array.from(new Set(condition.methods)),
      });
    } catch {
      // 過去設定の破損 URL はスキップ
    }
  }
  return targets;
}

/**
 * 初期ロード時に `getProxyConfig` を参照し、各条件の秘匿項目ドラフト（値は空・キー名のみ）を初期化する。
 * 実際の秘匿値は React state に保持せず、保存時に `getProxyConfig` から読み直してマージする。
 */
export function buildInitialSecretDrafts(
  conditions: readonly PluginCondition[],
  reader: (url: string, method: ProxyHttpMethod) => ProxyConfigPayload | null = readProxyConfig
): Record<string, ConditionSecretDraft> {
  const drafts: Record<string, ConditionSecretDraft> = {};

  for (const condition of conditions) {
    const headerKeySet = new Set<string>();
    const dataKeySet = new Set<string>();
    let foundPersistedInKintone = false;

    if (condition.enabled && condition.urlPrefix && condition.methods.length > 0) {
      try {
        const normalizedUrl = normalizeUrlPrefix(condition.urlPrefix);
        for (const method of condition.methods) {
          const saved = reader(normalizedUrl, method);
          if (saved) {
            for (const key of Object.keys(saved.headers)) {
              headerKeySet.add(key);
              foundPersistedInKintone = true;
            }
            for (const key of Object.keys(saved.data)) {
              dataKeySet.add(key);
              foundPersistedInKintone = true;
            }
          }
        }
      } catch {
        // 無効な URL は無視
      }
    }

    if (foundPersistedInKintone) {
      drafts[condition.id] = {
        headers: Array.from(headerKeySet).map((key) => ({
          id: nanoid(),
          key,
          value: '',
          persistedKey: key,
        })),
        data: Array.from(dataKeySet).map((key) => ({
          id: nanoid(),
          key,
          value: '',
          persistedKey: key,
        })),
      };
    } else {
      // 無効化済みまたは kintone に未保存のキー名は「要入力（persistedKey: null）」として復元する
      drafts[condition.id] = {
        headers: condition.secretHeaderNames.map((key) => ({
          id: nanoid(),
          key,
          value: '',
          persistedKey: null,
        })),
        data: condition.secretDataKeys.map((key) => ({
          id: nanoid(),
          key,
          value: '',
          persistedKey: null,
        })),
      };
    }
  }

  return drafts;
}

/**
 * インポートや貼り付け時に、条件メタデータのキー名から「要入力（persistedKey: null）」ドラフトを生成する。
 */
export function buildUnpersistedDraftFromCondition(
  condition: PluginCondition
): ConditionSecretDraft {
  return {
    headers: condition.secretHeaderNames.map((key) => ({
      id: nanoid(),
      key,
      value: '',
      persistedKey: null,
    })),
    data: condition.secretDataKeys.map((key) => ({
      id: nanoid(),
      key,
      value: '',
      persistedKey: null,
    })),
  };
}

function pairKey(url: string, method: ProxyHttpMethod): string {
  return `${method}\0${url}`;
}

function hasAnyPopulatedSecretEntry(draft: ConditionSecretDraft | undefined): boolean {
  if (!draft) {
    return false;
  }
  return [...draft.headers, ...draft.data].some(
    (entry) => entry.key.trim().length > 0 || entry.value.length > 0
  );
}

function isCompletelyEmptyCondition(
  condition: PluginCondition,
  draft: ConditionSecretDraft | undefined
): boolean {
  return (
    condition.profileKey.trim() === '' &&
    condition.urlPrefix.trim() === '' &&
    condition.memo.trim() === '' &&
    !hasAnyPopulatedSecretEntry(draft)
  );
}

function needsExistingPayload(draft: ConditionSecretDraft | undefined): boolean {
  if (!draft) {
    return false;
  }
  return [...draft.headers, ...draft.data].some(
    (entry) => entry.persistedKey !== null && entry.value === '' && entry.key.trim().length > 0
  );
}

/**
 * 既存シークレットの読み出し。
 * 別ホスト（異なるオリジン）へのシークレット誤移行を防ぐため、
 * 同一 `conditionId` かつ同一オリジンだった前回保存元からのみ読み出す。
 * `getProxyConfig` の読み取り失敗（`status: 'error'`）は未登録（`not_found`）と区別し、
 * `ProxyTransactionError('SNAPSHOT_READ_FAILED')` を送出して安全に中断させる。
 */
function readExistingPayloadForCondition(
  conditionId: string,
  normalizedUrl: string,
  previousTargets: readonly PersistedProxyTarget[],
  readProxy: (url: string, method: ProxyHttpMethod) => ProxyConfigReadResult
): ProxyConfigPayload {
  const headers: Record<string, string> = {};
  const data: Record<string, string> = {};

  const prevTarget = previousTargets.find((target) => target.conditionId === conditionId);
  if (!prevTarget) {
    return { headers, data };
  }

  // オリジンが変わった場合は別ホストへのシークレット誤送信を防ぐため自動引き継ぎを禁止する
  if (getUrlOrigin(prevTarget.urlPrefix) !== getUrlOrigin(normalizedUrl)) {
    return { headers, data };
  }

  for (const method of prevTarget.methods) {
    const result = readProxy(prevTarget.urlPrefix, method);
    if (result.status === 'error') {
      throw new ProxyTransactionError(
        'SNAPSHOT_READ_FAILED',
        '保存前の既存プロキシ設定の読み取りに失敗したため、安全のため保存を中止しました。'
      );
    }
    if (result.status === 'not_found') {
      continue;
    }
    const saved = result.payload;
    for (const [k, v] of Object.entries(saved.headers)) {
      if (!(k in headers)) {
        headers[k] = v;
      }
    }
    for (const [k, v] of Object.entries(saved.data)) {
      if (!(k in data)) {
        data[k] = v;
      }
    }
  }

  return { headers, data };
}

function resolveSecretEntries(params: {
  entries: readonly SecretEntryDraft[];
  existingMap: Record<string, string>;
  kind: 'header' | 'data';
  profileLabel: string;
}): Record<string, string> {
  const { entries, existingMap, kind, profileLabel } = params;
  const resolved: Record<string, string> = {};
  const seenKeys = new Set<string>();
  const kindLabel = kind === 'header' ? '秘匿ヘッダー' : '秘匿パラメータ';

  for (const entry of entries) {
    const key = entry.key.trim();
    const rawValue = entry.value;

    // キーも値も完全に空の未入力行は無視する
    if (!key && !rawValue) {
      continue;
    }
    if (!key) {
      throw new Error(`[${profileLabel}] ${kindLabel}のキー名を入力してください。`);
    }
    if (kind === 'header' && !isValidHttpHeaderName(key)) {
      throw new Error(
        `[${profileLabel}] 秘匿ヘッダー名 "${key}" に使用できない文字が含まれています。`
      );
    }

    const dedupeKey = kind === 'header' ? key.toLowerCase() : key;
    if (seenKeys.has(dedupeKey)) {
      throw new Error(`[${profileLabel}] ${kindLabel}のキー名 "${key}" が重複しています。`);
    }
    seenKeys.add(dedupeKey);

    if (rawValue !== '') {
      resolved[key] = rawValue;
      continue;
    }

    if (entry.persistedKey !== null) {
      const savedValue = existingMap[entry.persistedKey];
      if (savedValue !== undefined) {
        resolved[key] = savedValue;
        continue;
      }
    }

    throw new Error(`[${profileLabel}] ${kindLabel} "${key}" の値を入力してください。`);
  }

  return resolved;
}

function extractDraftKeyNames(
  entries: readonly SecretEntryDraft[],
  kind: 'header' | 'data',
  profileLabel: string
): string[] {
  const keys: string[] = [];
  const seenKeys = new Set<string>();
  const kindLabel = kind === 'header' ? '秘匿ヘッダー' : '秘匿パラメータ';

  for (const entry of entries) {
    const key = entry.key.trim();
    if (!key) {
      continue;
    }
    if (kind === 'header' && !isValidHttpHeaderName(key)) {
      throw new Error(
        `[${profileLabel}] 秘匿ヘッダー名 "${key}" に使用できない文字が含まれています。`
      );
    }
    const dedupeKey = kind === 'header' ? key.toLowerCase() : key;
    if (seenKeys.has(dedupeKey)) {
      throw new Error(`[${profileLabel}] ${kindLabel}のキー名 "${key}" が重複しています。`);
    }
    seenKeys.add(dedupeKey);
    keys.push(key);
  }
  return keys;
}

/**
 * 現在の設定・秘匿ドラフト・前回保存ターゲットを検証し、
 * `setProxyConfig` の更新・削除プランと正規化済み `PluginCondition[]` を生成する純粋関数。
 *
 * - リセット直後のように未入力の初期条件が 1 件のみの場合は「プロファイル 0 件」として保存を許可し、
 *   すべての旧 `setProxyConfig` をクリーンアップする。
 * - `enabled: false` のプロファイルは `upserts` に含めず、kintone サーバー側のシークレットも削除する。
 */
export function buildProxySyncPlan(params: {
  conditions: readonly PluginCondition[];
  secretDrafts: Record<string, ConditionSecretDraft>;
  previousTargets: readonly PersistedProxyTarget[];
  /** 詳細な読み取り結果を返すリーダー（指定時は `reader` より優先） */
  readProxy?: (url: string, method: ProxyHttpMethod) => ProxyConfigReadResult;
  /** 互換用の簡易リーダー（`readProxy` 未指定時のみ使用） */
  reader?: (url: string, method: ProxyHttpMethod) => ProxyConfigPayload | null;
}): ProxySyncPlan {
  const { conditions, secretDrafts, previousTargets, readProxy, reader } = params;
  const resolvedReadProxy: (url: string, method: ProxyHttpMethod) => ProxyConfigReadResult =
    readProxy ??
    (reader
      ? (url, method) => {
          const payload = reader(url, method);
          return payload ? { status: 'found', payload } : { status: 'not_found' };
        }
      : readProxyConfigDetailed);

  if (conditions.length === 0) {
    throw new Error('プロファイル設定が1件も存在しません。');
  }

  // 保存直前の防御的チェック: 空ID・重複IDを拒否（シークレットドラフト共有や分割保存衝突を防止）
  const seenConditionIds = new Set<string>();
  for (let i = 0; i < conditions.length; i += 1) {
    const condition = conditions[i];
    if (!condition) {
      continue;
    }
    const conditionId = condition.id.trim();
    if (!conditionId) {
      throw new Error(`[設定${i + 1}] 設定IDが空のため保存できません。`);
    }
    if (seenConditionIds.has(conditionId)) {
      throw new Error(`[設定${i + 1}] 設定ID "${conditionId}" が重複しているため保存できません。`);
    }
    seenConditionIds.add(conditionId);
  }

  // 条件が 1 件のみで完全に未入力の場合は、全プロファイル削除（リセット後保存）として許可する
  if (
    conditions.length === 1 &&
    conditions[0] &&
    isCompletelyEmptyCondition(conditions[0], secretDrafts[conditions[0].id])
  ) {
    const deletedPairSet = new Set<string>();
    const deletions: ProxyDeleteOp[] = [];
    for (const prev of previousTargets) {
      for (const method of prev.methods) {
        const key = pairKey(prev.urlPrefix, method);
        if (!deletedPairSet.has(key)) {
          deletedPairSet.add(key);
          deletions.push({ url: prev.urlPrefix, method });
        }
      }
    }
    return {
      normalizedConditions: [
        {
          ...conditions[0],
          id: conditions[0].id.trim(),
          profileKey: '',
          memo: '',
          urlPrefix: '',
          secretHeaderNames: [],
          secretDataKeys: [],
        },
      ],
      upserts: [],
      deletions,
      nextPersistedTargets: [],
      isFullDeletion: deletions.length > 0,
    };
  }

  const seenProfileKeys = new Set<string>();
  const activeUrlsByMethod = new Map<
    ProxyHttpMethod,
    Array<{ urlPrefix: string; profileKey: string }>
  >();
  const normalizedConditions: PluginCondition[] = [];
  const upserts: ProxyUpsertOp[] = [];
  const nextPersistedTargets: PersistedProxyTarget[] = [];

  for (let i = 0; i < conditions.length; i += 1) {
    const condition = conditions[i];
    if (!condition) {
      continue;
    }

    const conditionId = condition.id.trim();
    const indexLabel = `設定${i + 1}`;
    const profileKey = condition.profileKey.trim();
    const profileLabel = profileKey || indexLabel;

    if (!profileKey) {
      throw new Error(`[${indexLabel}] プロファイルキーを入力してください。`);
    }
    if (!isValidProfileKey(profileKey)) {
      throw new Error(
        `[${profileLabel}] プロファイルキーは半角英数字と . _ - のみ（64文字以内）で指定してください。`
      );
    }
    if (seenProfileKeys.has(profileKey)) {
      throw new Error(`[${profileLabel}] プロファイルキー "${profileKey}" が重複しています。`);
    }
    seenProfileKeys.add(profileKey);

    let normalizedUrl: string;
    try {
      normalizedUrl = normalizeUrlPrefix(condition.urlPrefix);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '有効なURLを入力してください。';
      throw new Error(`[${profileLabel}] ${msg}`);
    }

    const methods = Array.from(new Set(condition.methods));
    if (methods.length === 0) {
      throw new Error(`[${profileLabel}] 許可するHTTPメソッドを1つ以上選択してください。`);
    }

    const draft = secretDrafts[condition.id];

    // 無効化プロファイルは kintone 側のシークレットを登録しない（前回登録分は deletions で自動消去される）
    if (!condition.enabled) {
      const headerNames = draft ? extractDraftKeyNames(draft.headers, 'header', profileLabel) : [];
      const dataKeys = draft ? extractDraftKeyNames(draft.data, 'data', profileLabel) : [];
      normalizedConditions.push({
        ...condition,
        id: conditionId,
        profileKey,
        urlPrefix: normalizedUrl,
        methods,
        secretHeaderNames: headerNames,
        secretDataKeys: dataKeys,
      });
      continue;
    }

    // 有効ルール間での同一HTTPメソッド・URL文字列前方一致の競合チェック
    // kintone では前方一致する複数設定の異なるキーが併用され得るため、
    // /v1 と /v1/reports、/v1 と /v1/、/v1 と /v10 の共存をすべて禁止する。
    for (const method of methods) {
      const registeredList = activeUrlsByMethod.get(method) ?? [];
      const conflict = registeredList.find((item) =>
        doUrlPrefixesOverlap(normalizedUrl, item.urlPrefix)
      );
      if (conflict) {
        throw new Error(
          `[${profileLabel}] URL "${normalizedUrl}" とメソッド "${method}" は、プロファイル "${conflict.profileKey}"（"${conflict.urlPrefix}"）とURL前方一致で競合するため併用できません。シークレット混在防止のため、前方一致しないパスまたは別メソッドに分けてください。`
        );
      }
      registeredList.push({ urlPrefix: normalizedUrl, profileKey });
      activeUrlsByMethod.set(method, registeredList);
    }

    const existing = needsExistingPayload(draft)
      ? readExistingPayloadForCondition(
          conditionId,
          normalizedUrl,
          previousTargets,
          resolvedReadProxy
        )
      : { headers: {}, data: {} };

    const resolvedHeaders = draft
      ? resolveSecretEntries({
          entries: draft.headers,
          existingMap: existing.headers,
          kind: 'header',
          profileLabel,
        })
      : {};
    const resolvedData = draft
      ? resolveSecretEntries({
          entries: draft.data,
          existingMap: existing.data,
          kind: 'data',
          profileLabel,
        })
      : {};

    for (const method of methods) {
      upserts.push({
        url: normalizedUrl,
        method,
        headers: resolvedHeaders,
        data: resolvedData,
      });
    }

    nextPersistedTargets.push({
      conditionId,
      urlPrefix: normalizedUrl,
      methods,
    });

    normalizedConditions.push({
      ...condition,
      id: conditionId,
      profileKey,
      urlPrefix: normalizedUrl,
      methods,
      secretHeaderNames: Object.keys(resolvedHeaders),
      secretDataKeys: Object.keys(resolvedData),
    });
  }

  // 前回保存していた (url, method) のうち、今回使われなくなったものをクリーンアップ対象にする
  const nextPairSet = new Set(upserts.map((op) => pairKey(op.url, op.method)));
  const deletedPairSet = new Set<string>();
  const deletions: ProxyDeleteOp[] = [];

  for (const prev of previousTargets) {
    for (const method of prev.methods) {
      const key = pairKey(prev.urlPrefix, method);
      if (!nextPairSet.has(key) && !deletedPairSet.has(key)) {
        deletedPairSet.add(key);
        deletions.push({ url: prev.urlPrefix, method });
      }
    }
  }

  return {
    normalizedConditions,
    upserts,
    deletions,
    nextPersistedTargets,
    isFullDeletion: upserts.length === 0 && deletions.length > 0,
  };
}

/**
 * プロキシ設定（`setProxyConfig`）と通常設定（`storePluginConfig`）の保存トランザクションを実行する。
 *
 * 1. 書き込み開始前に全対象ペアの既存値を一括読み取りして復旧用スナップショットを確定する。
 *    読み取り失敗と未登録を区別し、1件でも読み取り失敗があれば何も変更せず安全に中断する。
 * 2. `upserts` → `deletions` → `savePluginConfig` を順次実行する。
 * 3. 途中失敗時は逆順でロールバックを試み、タイムアウトした操作もロールバック対象に含める。
 * 4. タイムアウトによる結果不明操作やロールバック失敗が発生した場合は不整合エラーを投げる。
 */
export async function executeProxySyncTransaction(params: {
  plan: ProxySyncPlan;
  nextConfig: PluginConfig;
  readProxy?: (url: string, method: ProxyHttpMethod) => ProxyConfigReadResult;
  saveProxy?: (
    url: string,
    method: ProxyHttpMethod,
    headers: Record<string, string>,
    data: Record<string, string>
  ) => Promise<void>;
  savePluginConfig: (config: PluginConfig) => Promise<void>;
}): Promise<void> {
  const {
    plan,
    nextConfig,
    readProxy = readProxyConfigDetailed,
    saveProxy = saveProxyConfig,
    savePluginConfig,
  } = params;

  // 1. 書き込み前に全変更対象のスナップショットを確定する
  const snapshots = new Map<string, ProxyConfigPayload | null>();
  const allTargets: Array<{ url: string; method: ProxyHttpMethod }> = [
    ...plan.upserts.map((op) => ({ url: op.url, method: op.method })),
    ...plan.deletions.map((op) => ({ url: op.url, method: op.method })),
  ];

  for (const target of allTargets) {
    const key = pairKey(target.url, target.method);
    if (snapshots.has(key)) {
      continue;
    }
    const readResult = readProxy(target.url, target.method);
    if (readResult.status === 'error') {
      throw new ProxyTransactionError(
        'SNAPSHOT_READ_FAILED',
        '保存前の既存プロキシ設定の読み取りに失敗したため、安全のため保存を中止しました。'
      );
    }
    snapshots.set(key, readResult.status === 'found' ? readResult.payload : null);
  }

  // 2. 書き込み実行
  const rollbackStack: Array<{ url: string; method: ProxyHttpMethod }> = [];
  const unknownResultOps: string[] = [];

  try {
    for (const op of plan.upserts) {
      try {
        await saveProxy(op.url, op.method, op.headers, op.data);
        rollbackStack.push({ url: op.url, method: op.method });
      } catch (error) {
        if (error instanceof ProxySaveTimeoutError) {
          // タイムアウト時はサーバー側へ反映された可能性があるため、ロールバック対象にも含める
          rollbackStack.push({ url: op.url, method: op.method });
          unknownResultOps.push(`${op.method} ${op.url}`);
        }
        throw error;
      }
    }

    for (const op of plan.deletions) {
      try {
        await saveProxy(op.url, op.method, {}, {});
        rollbackStack.push({ url: op.url, method: op.method });
      } catch (error) {
        if (error instanceof ProxySaveTimeoutError) {
          rollbackStack.push({ url: op.url, method: op.method });
          unknownResultOps.push(`${op.method} ${op.url}`);
        }
        throw error;
      }
    }

    try {
      await savePluginConfig(nextConfig);
    } catch (error) {
      if (error instanceof ProxySaveTimeoutError) {
        unknownResultOps.push('pluginConfig');
      }
      throw error;
    }
  } catch {
    // 3. 逆順でロールバックを試み、失敗は握りつぶさず記録する
    const rollbackFailures: string[] = [];
    for (const item of [...rollbackStack].reverse()) {
      const previous = snapshots.get(pairKey(item.url, item.method)) ?? null;
      try {
        await saveProxy(item.url, item.method, previous?.headers ?? {}, previous?.data ?? {});
      } catch {
        rollbackFailures.push(`${item.method} ${item.url}`);
      }
    }

    if (rollbackFailures.length > 0 || unknownResultOps.length > 0) {
      throw new ProxyTransactionError(
        'SAVE_FAILED_INCONSISTENT',
        '設定の保存または復旧処理でタイムアウト・エラーが発生し、通常設定とプロキシ設定に不整合が生じている可能性があります。画面を再読み込みして設定内容とシークレットを再確認・再保存してください。',
        {
          inconsistent: true,
          unknownResultOps,
          rollbackFailures,
        }
      );
    }

    throw new ProxyTransactionError(
      'SAVE_FAILED_ROLLED_BACK',
      'プラグイン設定または Kintone プロキシ設定の保存に失敗したため、変更を元に戻しました。URL・権限・登録上限を確認してください。',
      {
        inconsistent: false,
      }
    );
  }
}
