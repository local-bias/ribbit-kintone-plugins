import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { evaluateCondition as evaluateFieldCondition } from '@repo/utils/kintone-condition';
import { atom } from 'jotai';
import { atomFamily } from 'jotai-family';
import { smartViewEdition } from '#edition';
import { getRecordId } from '@/lib/kintone';
import { TARGET_EDIT_DELETE_ICON, TARGET_FILE_ICON } from '@/lib/plugin';
import type { PluginFormatRule } from '@/schema/plugin-config';
import { pluginConditionAtom } from './plugin';
import { allTableRowsAtom } from './records';

export { TARGET_EDIT_DELETE_ICON, TARGET_FILE_ICON };

/**
 * 値が空白かどうかを判定するために trim 対象とする日付系フィールドの型。
 * これらのフィールドは空欄でも稀に空白文字（半角スペースや改行）を値として
 * 持つことがあり、その場合に「空白」と判定されず誤った書式が適用されていた。
 */
const DATE_FIELD_TYPES = new Set(['DATE', 'DATETIME', 'TIME', 'CREATED_TIME', 'UPDATED_TIME']);

/**
 * 日付系フィールドの値の前後の空白を除去したレコードを返す（不変）。
 *
 * 空欄の日付フィールドが空白文字（' ' や '\n' 等）を値として保持していると、
 * - `empty`（空白のとき）が `value === ''` で判定されるため一致せず
 * - `full`（空でないとき）が常に一致し
 * - `dateBefore`（より前）等で `value.substring(0, 10)` が空文字にならず比較対象として扱われ、
 *   空白文字の文字コードが小さいため「より前」に誤って一致する
 * といった不具合が発生する。評価前に値を trim し、空白のみの値を空文字へ正規化することで、
 * 空白の日付フィールドが正しく「空白」として判定されるようにする。
 *
 * 対象フィールドに変更がない場合は元のレコードをそのまま返し、不要な再生成を避ける。
 */
function withNormalizedDateField(
  record: kintoneAPI.RecordData,
  fieldCode: string
): kintoneAPI.RecordData {
  const field = record[fieldCode];
  if (!field || !DATE_FIELD_TYPES.has(field.type) || typeof field.value !== 'string') {
    return record;
  }
  const trimmed = field.value.trim();
  if (trimmed === field.value) {
    return record;
  }
  // スプレッド + value の上書きではフィールド型のユニオン(type と value の対応)が
  // 保てないため、値だけを差し替えた同じ型のフィールドとして扱う
  return { ...record, [fieldCode]: { ...field, value: trimmed } as kintoneAPI.Field };
}

function evaluateCondition(rule: PluginFormatRule, record: kintoneAPI.RecordData): boolean {
  const normalizedRecord = withNormalizedDateField(record, rule.fieldCode);
  return evaluateFieldCondition({ fieldCode: rule.fieldCode, ...rule.condition }, normalizedRecord);
}

function buildCssProps(rule: PluginFormatRule): string | null {
  const props: string[] = [];
  if (rule.backgroundColor && rule.backgroundColor !== '#ffffff') {
    props.push(`background-color: ${rule.backgroundColor} !important`);
  }
  if (rule.fontColor && rule.fontColor !== '#000000') {
    props.push(`color: ${rule.fontColor} !important`);
  }
  return props.length > 0 ? props.join('; ') : null;
}

const rawFormatRulesAtom = atom<PluginFormatRule[]>(
  (get) => get(pluginConditionAtom)?.formatRules ?? []
);

/**
 * 書式ルール。ルール以外の設定が変わっても評価結果のキャッシュを作り直さないよう分離する。
 * 無料版では先頭の上限件数のみ適用する。
 */
const formatRulesAtom = atom<PluginFormatRule[]>((get) => {
  const rules = get(rawFormatRulesAtom);
  const max = smartViewEdition.limits.maxFormatRules;
  return max !== null && rules.length > max ? rules.slice(0, max) : rules;
});

/**
 * 書式ルールからCSS文字列を生成する。
 * プラグイン設定に基づく静的なCSS — フィルター変更時には再計算されない。
 *
 * data-format属性でマッチしたルールIDを持つ<tr>をターゲットし、
 * row対象はtd全体、cell対象は data-field-code 属性で特定のセルのみを対象とする。
 */
export const formatCssAtom = atom<string>((get) => {
  const formatRules = get(formatRulesAtom);
  if (!formatRules.length) {
    return '';
  }

  const rules = formatRules.filter((r) => r.fieldCode);
  const cssRules: string[] = [];

  for (const rule of rules) {
    const props = buildCssProps(rule);
    if (!props) {
      continue;
    }

    if (rule.targetType === 'row') {
      cssRules.push(`tr[data-format~="${rule.id}"] td { ${props} }`);
    } else if (rule.targetType === 'cell' && rule.targetFieldCode) {
      if (rule.targetFieldCode === TARGET_FILE_ICON) {
        cssRules.push(`tr[data-format~="${rule.id}"] td:first-child { ${props} }`);
      } else if (rule.targetFieldCode === TARGET_EDIT_DELETE_ICON) {
        cssRules.push(`tr[data-format~="${rule.id}"] td:last-child { ${props} }`);
      } else {
        cssRules.push(
          `tr[data-format~="${rule.id}"] td[data-field-code="${rule.targetFieldCode}"] { ${props} }`
        );
      }
    }
  }

  return cssRules.join('\n');
});

/** 日付の判定に使う、ローカルタイムゾーン基準の年月日 */
const getLocalDayKey = (date: Date): string =>
  `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

/**
 * 書式ルールの評価結果のキャッシュ(レコード => 一致したルールID。一致しない場合は空文字)
 *
 * 一覧の更新処理は、変更した行のレコードをオブジェクトごと差し替え、変更しない行の参照を保つため、
 * レコードのオブジェクトをキーにできる。「今日」などの相対日付のルールは評価した日によって結果が
 * 変わるため、評価した日(day)が変わっていれば作り直す
 */
type FormatMatchCache = {
  day: string;
  byRecord: WeakMap<kintoneAPI.RecordData, string>;
};

/**
 * ルールが変わるとキャッシュを作り直す
 *
 * モジュール変数ではなく派生 atom の値として持ち、store ごとに分ける(records.ts のキャッシュと同じ)
 */
const formatMatchCacheAtom = atom<{ current: FormatMatchCache | null }>((get) => {
  get(formatRulesAtom);
  return { current: null };
});

/**
 * __quickSearch と同様のアプローチで、全レコードに対して書式ルールを事前評価する。
 * allTableRowsAtom を使用するため、フィルター・ページネーション変更時には再計算されない。
 * 評価結果はレコードごとにキャッシュし、行の変更時には参照が変わった行だけを評価し直す。
 *
 * recordId => マッチしたルールIDのスペース区切り文字列 の Map を返す。
 * コンポーネント側では data-format 属性としてこの文字列をそのまま付与する。
 */
export const formatMatchMapAtom = atom<Map<string, string>>((get) => {
  const formatRules = get(formatRulesAtom);
  const result = new Map<string, string>();

  if (!formatRules?.length) {
    return result;
  }

  // buildCssProps の結果はレコードに依存しないため、行ループの外で1回だけ判定する
  const rules = formatRules.filter((r) => r.fieldCode && buildCssProps(r));
  if (rules.length === 0) {
    return result;
  }

  const rows = get(allTableRowsAtom);

  const cacheRef = get(formatMatchCacheAtom);
  const day = getLocalDayKey(new Date());
  if (cacheRef.current?.day !== day) {
    cacheRef.current = { day, byRecord: new WeakMap() };
  }
  const { byRecord } = cacheRef.current;

  for (const tableRow of rows) {
    let matched = byRecord.get(tableRow.record);
    if (matched === undefined) {
      matched = rules
        .filter((rule) => evaluateCondition(rule, tableRow.record))
        .map((rule) => rule.id)
        .join(' ');
      byRecord.set(tableRow.record, matched);
    }
    if (matched) {
      result.set(getRecordId(tableRow.record), matched);
    }
  }

  return result;
});

const FORMAT_FAMILY_TTL_MS = 5 * 60 * 1000;

/**
 * レコード単位の data-format 属性値。formatMatchMapAtom(全レコード分のMap)を
 * 直接購読すると allTableRowsAtom 変更のたびに全表示行が再レンダリングされるため、
 * 行ごとに自身の属性文字列のみへ絞り込んで再レンダリングを自身の行に限定する
 */
export const formatAttrAtom = atomFamily((recordId: string) =>
  atom((get) => get(formatMatchMapAtom).get(recordId))
);
formatAttrAtom.setShouldRemove((createdAt) => Date.now() - createdAt > FORMAT_FAMILY_TTL_MS);
