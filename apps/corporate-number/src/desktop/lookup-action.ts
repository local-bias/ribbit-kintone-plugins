import {
  getAppId,
  getCurrentRecord,
  getFormFields,
  setCurrentRecord,
} from '@konomi-app/kintone-utilities';
import { toast } from '@repo/ui/web-components';
import { getDesktopKetch } from '@/lib/browser';
import { GUEST_SPACE_ID } from '@/lib/global';
import {
  applyMappedValuesToRecord,
  buildMappedValues,
  clearMappedFields,
  type FetchLike,
  type FieldOptionMap,
  type KintoneRecordLike,
  type LookupSourceKind,
  type ParsedIdentifierResult,
  parseIdentifier,
  type ResolvedLookupResult,
  resolveCloseCauseLabel,
  resolveNtaLookup,
} from '@/lib/nta';
import type { PluginCommonConfig, PluginCondition } from '@/schema/plugin-config';

/**
 * プラグイン自身の値書き換えが change イベントを再発火させるのを防ぐための記録。
 * 複数条件が同一フィールドを監視していても衝突しないよう `${conditionId}:${fieldCode}` 単位で管理する。
 */
const suppressedChangeValues = new Map<string, string>();

/**
 * 条件ごとの並行リクエスト順序逆転ガード（単調増加シーケンス番号）
 */
const requestSeqByCondition = new Map<string, number>();

/**
 * 条件ごとに最後に変更された入力フィールドコード（手動ボタン押下時の優先判定に使用）
 */
const lastTouchedFieldByCondition = new Map<string, string>();

let cachedFieldOptionsPromise: Promise<FieldOptionMap> | null = null;

/** テスト用・状態初期化用リセット */
export function resetDesktopRuntimeState(): void {
  suppressedChangeValues.clear();
  requestSeqByCondition.clear();
  lastTouchedFieldByCondition.clear();
  cachedFieldOptionsPromise = null;
}

/**
 * ドロップダウン・ラジオボタンの有効な選択肢マップを遅延取得・キャッシュする。
 */
async function loadFieldOptions(): Promise<FieldOptionMap> {
  if (cachedFieldOptionsPromise) {
    return cachedFieldOptionsPromise;
  }
  cachedFieldOptionsPromise = (async () => {
    try {
      const app = getAppId();
      if (!app) {
        return {};
      }
      const { properties } = await getFormFields({
        app,
        guestSpaceId: GUEST_SPACE_ID,
      });
      const map: FieldOptionMap = {};
      for (const prop of Object.values(properties)) {
        if ((prop.type === 'DROP_DOWN' || prop.type === 'RADIO_BUTTON') && prop.options) {
          map[prop.code] = new Set(Object.keys(prop.options));
        }
      }
      return map;
    } catch {
      return {};
    }
  })();
  return cachedFieldOptionsPromise;
}

const defaultDesktopFetcher: FetchLike = async (url, init) => {
  const desktopKetch = getDesktopKetch();
  const response = await desktopKetch(url, {
    method: init?.method ?? 'GET',
    headers: init?.headers,
  });
  return {
    ok: response.ok,
    status: response.status,
    text: () => response.text(),
  };
};

function makeSuppressionKey(conditionId: string, fieldCode: string): string {
  return `${conditionId}:${fieldCode}`;
}

/**
 * 指定フィールドを監視しているすべての条件に対して change イベント抑止を登録する。
 */
export function registerSuppressionForField(
  allConditions: readonly PluginCondition[],
  fieldCode: string,
  nextValue: string
): void {
  for (const cond of allConditions) {
    if (
      cond.triggerOnChange &&
      (cond.corporateNumberFieldCode === fieldCode || cond.invoiceNumberFieldCode === fieldCode)
    ) {
      suppressedChangeValues.set(makeSuppressionKey(cond.id, fieldCode), nextValue);
    }
  }
}

export function markLastTouchedField(conditionId: string, fieldCode: string): void {
  lastTouchedFieldByCondition.set(conditionId, fieldCode);
}

/**
 * プラグイン自身の書き込みに起因する change イベントかを条件単位で判定し、該当する場合はフラグを消費して true を返す。
 */
export function consumeSuppressedChange(
  conditionId: string,
  fieldCode: string,
  currentValue: string
): boolean {
  const key = makeSuppressionKey(conditionId, fieldCode);
  const expected = suppressedChangeValues.get(key);
  if (expected !== undefined) {
    suppressedChangeValues.delete(key);
    return expected === currentValue;
  }
  return false;
}

export function buildWarningMessages(
  result: ResolvedLookupResult,
  condition: Pick<PluginCondition, 'warnOnInvalidInvoice' | 'warnOnClosedCorporation'>
): string[] {
  const warnings: string[] = [];

  if (condition.warnOnInvalidInvoice) {
    switch (result.invoiceStatus) {
      case 'unregistered':
        warnings.push('適格請求書発行事業者（インボイス）としては未登録です。');
        break;
      case 'disposed':
        warnings.push(
          `インボイス登録は取消済です${result.invoice?.disposalDate ? `（取消日: ${result.invoice.disposalDate}）` : ''}。`
        );
        break;
      case 'disposalScheduled':
        warnings.push(
          `インボイス登録の取消が予定されています${result.invoice?.disposalDate ? `（取消予定日: ${result.invoice.disposalDate}）` : ''}。`
        );
        break;
      case 'expired':
        warnings.push(
          `インボイス登録は失効済です${result.invoice?.expireDate ? `（失効日: ${result.invoice.expireDate}）` : ''}。`
        );
        break;
      case 'expiryScheduled':
        warnings.push(
          `インボイス登録の失効が予定されています${result.invoice?.expireDate ? `（失効予定日: ${result.invoice.expireDate}）` : ''}。`
        );
        break;
      case 'scheduled':
        warnings.push(
          `インボイス登録は未来日付の登録予定です${result.invoice?.registrationDate ? `（登録予定日: ${result.invoice.registrationDate}）` : ''}。`
        );
        break;
      default:
        break;
    }
  }

  if (condition.warnOnClosedCorporation && result.corporationStatus === 'closed') {
    const details = [
      result.corporate?.closeDate ? `閉鎖日: ${result.corporate.closeDate}` : '',
      result.corporate?.closeCause
        ? `事由: ${resolveCloseCauseLabel(result.corporate.closeCause)}`
        : '',
      result.corporate?.successorCorporateNumber
        ? `承継先: ${result.corporate.successorCorporateNumber}`
        : '',
    ]
      .filter(Boolean)
      .join(' / ');
    warnings.push(`この法人は登記記録が閉鎖済です${details ? `（${details}）` : ''}。`);
  }

  return warnings;
}

function getExpectedKindForField(
  condition: PluginCondition,
  fieldCode: string
): LookupSourceKind | 'auto' {
  const isCorp = condition.corporateNumberFieldCode === fieldCode;
  const isInv = condition.invoiceNumberFieldCode === fieldCode;
  if (isCorp && isInv) {
    return 'auto';
  }
  if (isInv) {
    return 'invoice';
  }
  return 'corporate';
}

/**
 * 手動取得ボタン押下時に、どの入力フィールドの値を照会対象とするかを決定する。
 */
export function resolveButtonTriggerField(
  condition: PluginCondition,
  record: KintoneRecordLike
): { fieldCode: string; rawValue: string } | null {
  const corpCode = condition.corporateNumberFieldCode;
  const invCode = condition.invoiceNumberFieldCode;

  const readVal = (code: string) => {
    if (!code) return '';
    const v = record[code]?.value;
    return typeof v === 'string' ? v.trim() : '';
  };

  if (corpCode && corpCode === invCode) {
    return { fieldCode: corpCode, rawValue: readVal(corpCode) };
  }

  const corpVal = readVal(corpCode);
  const invVal = readVal(invCode);

  if (corpVal && !invVal) {
    return { fieldCode: corpCode, rawValue: corpVal };
  }
  if (invVal && !corpVal) {
    return { fieldCode: invCode, rawValue: invVal };
  }
  if (corpVal && invVal) {
    const last = lastTouchedFieldByCondition.get(condition.id);
    if (last === corpCode) {
      return { fieldCode: corpCode, rawValue: corpVal };
    }
    if (last === invCode) {
      return { fieldCode: invCode, rawValue: invVal };
    }
    return { fieldCode: invCode, rawValue: invVal };
  }

  const fallbackCode = corpCode || invCode;
  return fallbackCode ? { fieldCode: fallbackCode, rawValue: '' } : null;
}

function setFieldValueWithSuppression(
  record: KintoneRecordLike,
  fieldCode: string,
  nextValue: string,
  allConditions: readonly PluginCondition[],
  registerSuppression: boolean
): boolean {
  const field = record[fieldCode];
  if (!field || field.value === nextValue) {
    return false;
  }
  field.value = nextValue;
  if (registerSuppression) {
    registerSuppressionForField(allConditions, fieldCode, nextValue);
  }
  return true;
}

export type SyncPreparationResult =
  | {
      shouldFetch: false;
      mutated: boolean;
    }
  | {
      shouldFetch: true;
      mutated: boolean;
      parsed: Extract<ParsedIdentifierResult, { ok: true }>;
    };

/**
 * 入力値の検証・正規化書き戻し・エラー表示/解除・空欄時クリアを同期的に `record` へ適用する。
 * `kintone.app.record.get/set` を一切呼ばないため、change イベントハンドラ内から安全に実行できる。
 */
export function prepareLookupOnRecordSync(params: {
  record: KintoneRecordLike;
  condition: PluginCondition;
  allConditions: readonly PluginCondition[];
  triggerFieldCode: string;
  rawValue: string;
  source: 'change' | 'button';
}): SyncPreparationResult {
  const { record, condition, allConditions, triggerFieldCode, rawValue, source } = params;
  const expectedKind = getExpectedKindForField(condition, triggerFieldCode);

  const parsed = parseIdentifier(rawValue, {
    expectedKind,
    normalize: condition.normalizeInput,
    validateCheckDigit: condition.validateCheckDigit,
  });

  const triggerField = record[triggerFieldCode];
  let mutated = false;

  if (!parsed.ok) {
    if (parsed.reason === 'empty') {
      if (triggerField?.error) {
        triggerField.error = null;
        mutated = true;
      }
      if (condition.clearOnNotFound) {
        const cleared = clearMappedFields({
          record,
          condition,
          excludeFieldCodes: [triggerFieldCode],
        });
        if (cleared.length > 0) {
          mutated = true;
          // button 経由（setCurrentRecord を呼ぶ）場合や change 経由で監視フィールドを消した場合に連鎖発火を抑止
          for (const code of cleared) {
            const val = record[code]?.value;
            registerSuppressionForField(allConditions, code, typeof val === 'string' ? val : '');
          }
        }
      }
      if (source === 'button') {
        toast.info('法人番号またはインボイス登録番号を入力してから実行してください。');
      }
      return { shouldFetch: false, mutated };
    }

    const errorMessage =
      parsed.reason === 'invalid_check_digit'
        ? '法人番号のチェックデジットが正しくありません。番号を確認してください。'
        : parsed.expectedKind === 'invoice'
          ? 'インボイス登録番号は「T + 13桁の数字」の形式で入力してください。'
          : '法人番号は13桁の数字（または T + 13桁）で入力してください。';

    if (triggerField && condition.setFieldErrorOnInvalidInput) {
      triggerField.error = errorMessage;
      mutated = true;
    }
    toast.error(errorMessage);
    return { shouldFetch: false, mutated };
  }

  // 有効な形式: 既存エラー解除＆必要なら正規化書き戻し
  if (triggerField?.error) {
    triggerField.error = null;
    mutated = true;
  }

  if (
    condition.normalizeInput &&
    condition.writeBackNormalizedInput &&
    parsed.normalized !== rawValue
  ) {
    // button 経由では後続の setCurrentRecord が change イベントを発火させるため抑止を登録する
    if (
      setFieldValueWithSuppression(
        record,
        triggerFieldCode,
        parsed.normalized,
        allConditions,
        source === 'button'
      )
    ) {
      mutated = true;
    }
  }

  return { shouldFetch: true, mutated, parsed };
}

/**
 * イベントハンドラ外で国税庁 Web-API 照会を非同期実行し、完了後に最新レコードへ結果を反映する。
 */
export async function runAsyncLookupAndApply(params: {
  common: PluginCommonConfig;
  condition: PluginCondition;
  allConditions: readonly PluginCondition[];
  triggerFieldCode: string;
  rawValue: string;
  parsed: Extract<ParsedIdentifierResult, { ok: true }>;
  fetcher?: FetchLike;
  fieldOptionsLoader?: () => Promise<FieldOptionMap>;
}): Promise<void> {
  const {
    common,
    condition,
    allConditions,
    triggerFieldCode,
    rawValue,
    parsed,
    fetcher = defaultDesktopFetcher,
    fieldOptionsLoader = loadFieldOptions,
  } = params;

  if (!common.enableCorporateApi && !common.enableInvoiceApi) {
    toast.warning('法人番号 Web-API・インボイス Web-API がどちらも無効に設定されています。');
    return;
  }

  const seq = (requestSeqByCondition.get(condition.id) ?? 0) + 1;
  requestSeqByCondition.set(condition.id, seq);

  const toastId = toast.loading(
    `国税庁 Web-API から情報を取得しています（${parsed.normalized}）...`
  );

  try {
    const [result, fieldOptions] = await Promise.all([
      resolveNtaLookup({
        inputKind: parsed.kind,
        normalizedInput: parsed.normalized,
        digits13: parsed.digits13,
        common,
        condition,
        fetcher,
      }),
      fieldOptionsLoader(),
    ]);

    // 並行リクエストの順序逆転チェック
    if (requestSeqByCondition.get(condition.id) !== seq) {
      toast.dismiss(toastId);
      return;
    }

    // API が 1 つも照会対象にならなかった場合（対象 API 無効＋相互補完 OFF など）は該当なし扱いにしない
    if (!result.corporateQueried && !result.invoiceQueried) {
      toast.update(toastId, {
        type: 'info',
        message:
          '照会対象の国税庁 Web-API が無効または相互補完が OFF のため照会をスキップしました。',
        duration: 4500,
      });
      return;
    }

    const latest = getCurrentRecord();
    const latestRecord = latest.record as KintoneRecordLike;
    const latestRawValue =
      typeof latestRecord[triggerFieldCode]?.value === 'string'
        ? String(latestRecord[triggerFieldCode].value).trim()
        : '';

    // 照会中にユーザーが入力値を別番号に書き換えていた場合は古い結果を破棄
    if (latestRawValue !== rawValue.trim() && latestRawValue !== parsed.normalized) {
      toast.dismiss(toastId);
      return;
    }

    const mapped = buildMappedValues(result, condition);

    if (!result.found) {
      let recordChanged = false;
      if (condition.clearOnNotFound) {
        const cleared = clearMappedFields({
          record: latestRecord,
          condition,
          excludeFieldCodes: [triggerFieldCode],
        });
        for (const code of cleared) {
          const val = latestRecord[code]?.value;
          registerSuppressionForField(allConditions, code, typeof val === 'string' ? val : '');
        }
        recordChanged = cleared.length > 0;
      } else if (result.invoiceStatus === 'unregistered') {
        // 既存の手入力項目を壊さず、インボイス登録状況（未登録）と最終照会日時のみ反映する
        const partialCondition: PluginCondition = {
          ...condition,
          mappings: {
            ...condition.mappings,
            name: '',
            kana: '',
            tradeName: '',
            corporateNumber: '',
            invoiceNumber: '',
            corporateKind: '',
            entityType: '',
            postCode: '',
            fullAddress: '',
            prefecture: '',
            city: '',
            street: '',
            prefectureCode: '',
            cityCode: '',
            invoiceRegistrationDate: '',
            invoiceDisposalDate: '',
            invoiceExpireDate: '',
            invoiceUpdateDate: '',
            corporationStatus: '',
            closeDate: '',
            closeCause: '',
            successorCorporateNumber: '',
            assignmentDate: '',
            corporateUpdateDate: '',
            enName: '',
            enAddress: '',
          },
        };
        const applied = applyMappedValuesToRecord({
          record: latestRecord,
          condition: partialCondition,
          mapped,
          triggerFieldCode,
          fieldOptions,
        });
        recordChanged = applied.updatedFieldCodes.length > 0;
      }

      if (recordChanged) {
        setCurrentRecord({ record: latestRecord });
      }

      toast.update(toastId, {
        type: 'warning',
        message: `該当する事業者情報が見つかりませんでした（${parsed.normalized}）`,
        duration: 5000,
      });
      return;
    }

    // 相互補完: 別フィールドとして設定された相手側番号欄を更新（always モードかつ相手側なしの場合はクリア）
    const corpCode = condition.corporateNumberFieldCode;
    const invCode = condition.invoiceNumberFieldCode;
    const extraUpdated: string[] = [];

    if (corpCode && corpCode !== triggerFieldCode) {
      const nextCorpNum = result.corporateNumber;
      const canWrite =
        condition.overwriteMode === 'always' || !String(latestRecord[corpCode]?.value ?? '').trim();
      if (nextCorpNum && canWrite) {
        if (
          setFieldValueWithSuppression(latestRecord, corpCode, nextCorpNum, allConditions, true)
        ) {
          extraUpdated.push(corpCode);
        }
      } else if (
        !nextCorpNum &&
        condition.overwriteMode === 'always' &&
        result.entityType === 'individual'
      ) {
        // 個人事業主へ打ち替えた場合、旧法人の法人番号が残らないようクリアする
        if (setFieldValueWithSuppression(latestRecord, corpCode, '', allConditions, true)) {
          extraUpdated.push(corpCode);
        }
      }
    }

    if (invCode && invCode !== triggerFieldCode) {
      const nextInvNum = result.invoice?.registratedNumber ?? '';
      const canWrite =
        condition.overwriteMode === 'always' || !String(latestRecord[invCode]?.value ?? '').trim();
      if (nextInvNum && canWrite) {
        if (setFieldValueWithSuppression(latestRecord, invCode, nextInvNum, allConditions, true)) {
          extraUpdated.push(invCode);
        }
      } else if (
        !nextInvNum &&
        condition.overwriteMode === 'always' &&
        result.invoiceStatus === 'unregistered'
      ) {
        // インボイス未登録法人へ打ち替えた場合、旧取引先のインボイス番号が残らないようクリアする
        if (setFieldValueWithSuppression(latestRecord, invCode, '', allConditions, true)) {
          extraUpdated.push(invCode);
        }
      }
    }

    const applied = applyMappedValuesToRecord({
      record: latestRecord,
      condition,
      mapped,
      triggerFieldCode,
      fieldOptions,
    });

    // マッピングで監視対象フィールドが書き換えられた場合も全条件分のループ抑止を登録
    for (const code of applied.updatedFieldCodes) {
      const val = latestRecord[code]?.value;
      registerSuppressionForField(allConditions, code, typeof val === 'string' ? val : '');
    }

    if (applied.updatedFieldCodes.length > 0 || extraUpdated.length > 0) {
      setCurrentRecord({ record: latestRecord });
    }

    const displayName = mapped.name || parsed.normalized;
    toast.update(toastId, {
      type: 'success',
      message: `事業者情報を自動入力しました: ${displayName}`,
      duration: 4000,
    });

    const warnings = buildWarningMessages(result, condition);
    for (const warning of warnings) {
      toast.warning(warning, { duration: 7000 });
    }

    if (applied.skippedInvalidOptions.length > 0) {
      const summary = applied.skippedInvalidOptions
        .map((s) => `${s.fieldCode}（「${s.value}」）`)
        .join(', ');
      toast.warning(`選択肢に存在しない値のため設定をスキップしました: ${summary}`, {
        duration: 7000,
      });
    }

    for (const partialError of result.partialErrors) {
      toast.warning(`一部の API 照会に失敗しました: ${partialError}`, { duration: 7000 });
    }
  } catch (error) {
    if (requestSeqByCondition.get(condition.id) !== seq) {
      toast.dismiss(toastId);
      return;
    }
    const message = error instanceof Error ? error.message : String(error);
    toast.update(toastId, {
      type: 'error',
      message: `国税庁 Web-API 照会エラー: ${message}`,
      duration: 7000,
    });
  }
}

/**
 * 手動取得ボタン（イベントハンドラ外）から呼び出す一括実行ヘルパー。
 */
export async function executeLookupFromButton(params: {
  common: PluginCommonConfig;
  condition: PluginCondition;
  allConditions: readonly PluginCondition[];
  triggerFieldCode: string;
  rawValue: string;
  fetcher?: FetchLike;
  fieldOptionsLoader?: () => Promise<FieldOptionMap>;
}): Promise<void> {
  const { record } = getCurrentRecord();
  const prep = prepareLookupOnRecordSync({
    record: record as KintoneRecordLike,
    condition: params.condition,
    allConditions: params.allConditions,
    triggerFieldCode: params.triggerFieldCode,
    rawValue: params.rawValue,
    source: 'button',
  });

  if (prep.mutated) {
    setCurrentRecord({ record });
  }

  if (!prep.shouldFetch) {
    return;
  }

  await runAsyncLookupAndApply({
    common: params.common,
    condition: params.condition,
    allConditions: params.allConditions,
    triggerFieldCode: params.triggerFieldCode,
    rawValue: params.rawValue,
    parsed: prep.parsed,
    fetcher: params.fetcher,
    fieldOptionsLoader: params.fieldOptionsLoader,
  });
}
