import { nanoid } from 'nanoid';
import type { PluginCondition, ProxyHttpMethod } from '@/schema/plugin-config';
import {
  getCanonicalUrlPrefixKey,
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
      reject(new Error('kintone.plugin.app.setProxyConfig がタイムアウトしました。'));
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
 * kintone プラグインのプロキシ設定を読み取る。
 */
export function readProxyConfig(url: string, method: ProxyHttpMethod): ProxyConfigPayload | null {
  if (typeof kintone === 'undefined' || !kintone.plugin?.app?.getProxyConfig) {
    return null;
  }
  try {
    const saved = kintone.plugin.app.getProxyConfig(
      url,
      method
    ) as Partial<ProxyConfigPayload> | null;
    if (!saved || typeof saved !== 'object') {
      return null;
    }
    return {
      headers:
        saved.headers && typeof saved.headers === 'object'
          ? { ...(saved.headers as Record<string, string>) }
          : {},
      data:
        saved.data && typeof saved.data === 'object'
          ? { ...(saved.data as Record<string, string>) }
          : {},
    };
  } catch {
    return null;
  }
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
      const normalizedUrl = normalizeUrlPrefix(condition.urlPrefix);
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
 */
function readExistingPayloadForCondition(
  conditionId: string,
  normalizedUrl: string,
  previousTargets: readonly PersistedProxyTarget[],
  reader: (url: string, method: ProxyHttpMethod) => ProxyConfigPayload | null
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
    const saved = reader(prevTarget.urlPrefix, method);
    if (!saved) {
      continue;
    }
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
  reader?: (url: string, method: ProxyHttpMethod) => ProxyConfigPayload | null;
}): ProxySyncPlan {
  const { conditions, secretDrafts, previousTargets, reader = readProxyConfig } = params;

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
    };
  }

  const seenProfileKeys = new Set<string>();
  const seenCanonicalUrlMethodPairs = new Map<string, string>();
  const normalizedConditions: PluginCondition[] = [];
  const upserts: ProxyUpsertOp[] = [];
  const nextPersistedTargets: PersistedProxyTarget[] = [];

  for (let i = 0; i < conditions.length; i += 1) {
    const condition = conditions[i];
    if (!condition) {
      continue;
    }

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
        profileKey,
        urlPrefix: normalizedUrl,
        methods,
        secretHeaderNames: headerNames,
        secretDataKeys: dataKeys,
      });
      continue;
    }

    // 有効ルール間での (正規化URL, メソッド) 重複チェック（末尾スラッシュ差も競合として検知）
    const canonicalUrl = getCanonicalUrlPrefixKey(normalizedUrl);
    for (const method of methods) {
      const key = pairKey(canonicalUrl, method);
      const conflictProfile = seenCanonicalUrlMethodPairs.get(key);
      if (conflictProfile) {
        throw new Error(
          `[${profileLabel}] URL "${normalizedUrl}" とメソッド "${method}" の組み合わせがプロファイル "${conflictProfile}" と重複しています。`
        );
      }
      seenCanonicalUrlMethodPairs.set(key, profileKey);
    }

    const existing = needsExistingPayload(draft)
      ? readExistingPayloadForCondition(condition.id, normalizedUrl, previousTargets, reader)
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
      conditionId: condition.id,
      urlPrefix: normalizedUrl,
      methods,
    });

    normalizedConditions.push({
      ...condition,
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
  };
}
