import type { FieldMappings, PluginCondition } from '@/schema/plugin-config';
import {
  extractPrefectureFromAddress,
  formatAddressText,
  formatKana,
  formatPostCode,
  joinAddressParts,
  resolveCloseCauseLabel,
  resolveCorporateKindLabel,
  resolveCorporationStatusLabel,
  resolveEntityTypeLabel,
  resolveInvoiceStatusLabel,
} from './formatter';
import { formatDateYmd } from './invoice';
import type { ResolvedLookupResult } from './types';

export type KintoneFieldLike = {
  type?: string;
  value: unknown;
  error?: string | null;
};

export type KintoneRecordLike = Record<string, KintoneFieldLike>;

export type FieldOptionMap = Record<string, Set<string>>;

export interface MappedValues {
  name: string;
  kana: string;
  tradeName: string;
  corporateNumber: string;
  invoiceNumber: string;
  corporateKind: string;
  entityType: string;
  postCode: string;
  fullAddress: string;
  prefecture: string;
  city: string;
  street: string;
  prefectureCode: string;
  cityCode: string;
  invoiceStatus: string;
  invoiceRegistrationDate: string;
  invoiceDisposalDate: string;
  invoiceExpireDate: string;
  invoiceUpdateDate: string;
  corporationStatus: string;
  closeDate: string;
  closeCause: string;
  successorCorporateNumber: string;
  assignmentDate: string;
  corporateUpdateDate: string;
  enName: string;
  enAddress: string;
  checkedAtIso: string;
  checkedAtDate: string;
}

/**
 * ハイブリッド照会結果を条件オプション（フォーマット・ステータスラベル）に従ってマッピング値へ変換する。
 */
export function buildMappedValues(
  result: ResolvedLookupResult,
  condition: Pick<
    PluginCondition,
    'postCodeFormat' | 'addressNumberStyle' | 'fullAddressSeparator' | 'kanaStyle' | 'statusLabels'
  >
): MappedValues {
  const { corporate, invoice } = result;

  // 名称・カナ: 法人は法人番号 API を優先し、個人や法人番号未取得時はインボイス API を使用
  const name = corporate?.name || invoice?.name || '';
  const rawKana = corporate?.furigana || invoice?.kana || '';
  const kana = formatKana(rawKana, condition.kanaStyle);
  const tradeName = invoice?.tradeName || '';

  // 所在地: 法人番号 API の分割住所があればそれを優先、なければインボイス API の住所をフォールバック利用
  let prefecture = '';
  let city = '';
  let street = '';
  let fullAddress = '';

  if (corporate && (corporate.prefectureName || corporate.cityName || corporate.streetNumber)) {
    prefecture = corporate.prefectureName;
    city = formatAddressText(corporate.cityName, condition.addressNumberStyle);
    street = formatAddressText(corporate.streetNumber, condition.addressNumberStyle);
    fullAddress = joinAddressParts([prefecture, city, street], condition.fullAddressSeparator);
  } else if (corporate?.addressOutside) {
    fullAddress = formatAddressText(corporate.addressOutside, condition.addressNumberStyle);
  } else if (invoice) {
    // 個人事業者の公表申出住所は addressRequest、国外事業者の国内事務所は addressInside に格納される
    const rawInvAddress =
      invoice.address ||
      invoice.addressRequest ||
      invoice.addressInside ||
      invoice.addressOutside ||
      '';
    if (rawInvAddress) {
      const formatted = formatAddressText(rawInvAddress, condition.addressNumberStyle);
      fullAddress = formatted;
      const extracted = extractPrefectureFromAddress(formatted);
      prefecture = extracted.prefecture;
    }
  }

  const prefectureCode =
    corporate?.prefectureCode ||
    invoice?.addressPrefectureCode ||
    invoice?.addressRequestPrefectureCode ||
    invoice?.addressInsidePrefectureCode ||
    '';
  const cityCode =
    corporate?.cityCode ||
    invoice?.addressCityCode ||
    invoice?.addressRequestCityCode ||
    invoice?.addressInsideCityCode ||
    '';
  const postCode = corporate?.postCode
    ? formatPostCode(corporate.postCode, condition.postCodeFormat)
    : '';

  const enName = corporate?.enName || invoice?.englishName || '';
  const enAddress =
    corporate && (corporate.enPrefectureName || corporate.enCityName || corporate.enAddressOutside)
      ? [corporate.enAddressOutside, corporate.enCityName, corporate.enPrefectureName]
          .filter(Boolean)
          .join(', ')
      : invoice?.englishAddress || '';

  const checkedDate = new Date(result.checkedAtIso);
  const checkedAtDate = Number.isNaN(checkedDate.getTime())
    ? result.checkedAtIso.slice(0, 10)
    : formatDateYmd(checkedDate);

  return {
    name,
    kana,
    tradeName,
    corporateNumber: result.corporateNumber,
    invoiceNumber: result.invoiceNumber,
    corporateKind: resolveCorporateKindLabel(corporate?.kind ?? '', result.entityType),
    entityType: resolveEntityTypeLabel(result.entityType, condition.statusLabels),
    postCode,
    fullAddress,
    prefecture,
    city,
    street,
    prefectureCode,
    cityCode,
    invoiceStatus: resolveInvoiceStatusLabel(result.invoiceStatus, condition.statusLabels),
    invoiceRegistrationDate: invoice?.registrationDate ?? '',
    invoiceDisposalDate: invoice?.disposalDate ?? '',
    invoiceExpireDate: invoice?.expireDate ?? '',
    invoiceUpdateDate: invoice?.updateDate ?? '',
    corporationStatus: resolveCorporationStatusLabel(
      result.corporationStatus,
      condition.statusLabels
    ),
    closeDate: corporate?.closeDate ?? '',
    closeCause: resolveCloseCauseLabel(corporate?.closeCause ?? ''),
    successorCorporateNumber: corporate?.successorCorporateNumber ?? '',
    assignmentDate: corporate?.assignmentDate ?? '',
    corporateUpdateDate: corporate?.updateDate ?? '',
    enName,
    enAddress,
    checkedAtIso: result.checkedAtIso,
    checkedAtDate,
  };
}

function isFieldEmpty(field: KintoneFieldLike): boolean {
  if (field.value === null || field.value === undefined) {
    return true;
  }
  if (typeof field.value === 'string') {
    return field.value.trim() === '';
  }
  if (Array.isArray(field.value)) {
    return field.value.length === 0;
  }
  return false;
}

function formatValueForKintoneField(
  fieldType: string | undefined,
  mappingKey: keyof FieldMappings,
  mapped: MappedValues
): { ok: true; value: string } | { ok: false; reason: string } {
  if (mappingKey === 'checkedAt') {
    if (fieldType === 'DATE') {
      return { ok: true, value: mapped.checkedAtDate };
    }
    if (fieldType === 'DATETIME') {
      return { ok: true, value: mapped.checkedAtIso };
    }
    return { ok: true, value: mapped.checkedAtDate };
  }

  const rawValue = mapped[mappingKey];

  if (fieldType === 'DATE') {
    if (!rawValue) {
      return { ok: true, value: '' };
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawValue)) {
      return { ok: true, value: rawValue };
    }
    return { ok: false, reason: `日付形式 (YYYY-MM-DD) ではない値「${rawValue}」は設定できません` };
  }

  return { ok: true, value: rawValue };
}

export interface ApplyMappingResult {
  updatedFieldCodes: string[];
  skippedInvalidOptions: Array<{ fieldCode: string; value: string }>;
}

const MAPPING_KEYS: (keyof FieldMappings)[] = [
  'name',
  'kana',
  'tradeName',
  'corporateNumber',
  'invoiceNumber',
  'corporateKind',
  'entityType',
  'postCode',
  'fullAddress',
  'prefecture',
  'city',
  'street',
  'prefectureCode',
  'cityCode',
  'invoiceStatus',
  'invoiceRegistrationDate',
  'invoiceDisposalDate',
  'invoiceExpireDate',
  'invoiceUpdateDate',
  'corporationStatus',
  'closeDate',
  'closeCause',
  'successorCorporateNumber',
  'assignmentDate',
  'corporateUpdateDate',
  'enName',
  'enAddress',
  'checkedAt',
];

/**
 * 照会結果を kintone レコードへ安全に書き込む。
 */
export function applyMappedValuesToRecord(params: {
  record: KintoneRecordLike;
  condition: PluginCondition;
  mapped: MappedValues;
  /** トリガー元となったフィールドコード（相互補完の制御に使用） */
  triggerFieldCode?: string;
  fieldOptions?: FieldOptionMap;
}): ApplyMappingResult {
  const updatedFieldCodes: string[] = [];
  const skippedInvalidOptions: Array<{ fieldCode: string; value: string }> = [];

  for (const key of MAPPING_KEYS) {
    const fieldCode = params.condition.mappings[key];
    if (!fieldCode) {
      continue;
    }
    // トリガー元フィールドそのものには正規化書き戻しロジックが担当するため、二重上書きしない
    if (fieldCode === params.triggerFieldCode) {
      continue;
    }

    const field = params.record[fieldCode];
    if (!field) {
      continue;
    }

    if (params.condition.overwriteMode === 'emptyOnly' && !isFieldEmpty(field)) {
      continue;
    }

    const formatted = formatValueForKintoneField(field.type, key, params.mapped);
    if (!formatted.ok) {
      continue;
    }

    const nextValue = formatted.value;

    // emptyOnly モード時は空文字の書き込みをスキップする（always モード時は項目切替時の残留防止のため空文字も反映）
    if (nextValue === '' && params.condition.overwriteMode === 'emptyOnly') {
      continue;
    }

    // DROP_DOWN / RADIO_BUTTON の選択肢整合性チェック
    if (
      (field.type === 'DROP_DOWN' || field.type === 'RADIO_BUTTON') &&
      nextValue !== '' &&
      params.fieldOptions?.[fieldCode] &&
      !params.fieldOptions[fieldCode].has(nextValue)
    ) {
      skippedInvalidOptions.push({ fieldCode, value: nextValue });
      continue;
    }

    if (field.type === 'DROP_DOWN' && nextValue === '') {
      if (field.value !== null && field.value !== '') {
        field.value = null;
        updatedFieldCodes.push(fieldCode);
      }
      continue;
    }

    if (field.type === 'RADIO_BUTTON' && nextValue === '') {
      // RADIO_BUTTON は空にできないためスキップ
      continue;
    }

    if (field.value !== nextValue) {
      field.value = nextValue;
      updatedFieldCodes.push(fieldCode);
    }
  }

  return { updatedFieldCodes, skippedInvalidOptions };
}

/**
 * 番号が空欄・未該当だった場合に、マッピング先フィールド（トリガーフィールドを除く）をクリアする。
 */
export function clearMappedFields(params: {
  record: KintoneRecordLike;
  condition: PluginCondition;
  excludeFieldCodes?: readonly string[];
}): string[] {
  const excluded = new Set(params.excludeFieldCodes ?? []);
  const cleared: string[] = [];

  for (const key of MAPPING_KEYS) {
    const fieldCode = params.condition.mappings[key];
    if (!fieldCode || excluded.has(fieldCode)) {
      continue;
    }
    const field = params.record[fieldCode];
    if (!field) {
      continue;
    }
    if (field.type === 'RADIO_BUTTON') {
      continue;
    }
    const emptyValue = field.type === 'DROP_DOWN' ? null : '';
    if (field.value !== emptyValue && field.value !== '') {
      field.value = emptyValue;
      cleared.push(fieldCode);
    }
  }

  return cleared;
}
