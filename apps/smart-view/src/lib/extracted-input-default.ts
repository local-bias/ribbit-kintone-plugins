import type { PluginExtractedInput } from '@/schema/plugin-config';

/** 検索条件として保持する値の型（単一値またはマルチセレクトの複数値） */
type ExtractedSearchValue = string | string[];

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** YYYY-MM-DD 形式に整形する（date タイプ用） */
const formatDate = (date: Date): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

/** YYYY-MM 形式に整形する（month タイプ用） */
const formatMonth = (date: Date): string => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;

/** YYYY 形式に整形する（year タイプ用） */
const formatYear = (date: Date): string => String(date.getFullYear());

/** 月初（1日）に丸めた日付を返す。月・年の相対計算で日付の繰り上がりを防ぐ */
const startOfMonth = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), 1);

/** 基準日から指定した単位・量だけずらした日付を返す */
const shiftDate = (
  base: Date,
  amount: number,
  unit: PluginExtractedInput['defaultRelativeUnit']
): Date => {
  switch (unit) {
    case 'day':
      return new Date(base.getFullYear(), base.getMonth(), base.getDate() + amount);
    case 'month':
      return new Date(base.getFullYear(), base.getMonth() + amount, base.getDate());
    case 'year':
      return new Date(base.getFullYear() + amount, base.getMonth(), base.getDate());
    default:
      return new Date(base.getTime());
  }
};

/** 入力タイプに応じた「初期値なし」の空値を返す */
const emptyValueFor = (type: PluginExtractedInput['type']): ExtractedSearchValue =>
  type === 'multi-select' ? [] : '';

/**
 * 追加の検索フォームの設定から、表示時の初期値を解決する。
 *
 * - `none`     : 初期値なし（従来の動作）
 * - `static`   : 設定された固定値をそのまま使用
 * - `relative` : 現在日時からの相対値を date/month/year に応じた書式で生成
 *                （相対値は date/month/year のみ有効。それ以外のタイプでは空値）
 *
 * @param input 追加の検索フォームの設定
 * @param now   基準となる現在日時（テスト容易性のため引数化。既定は実行時の現在日時）
 * @returns 検索条件として保持する初期値
 */
export const resolveExtractedInputDefaultValue = (
  input: PluginExtractedInput,
  now: Date = new Date()
): ExtractedSearchValue => {
  const { type, defaultValueType } = input;

  if (defaultValueType === 'static') {
    return type === 'multi-select' ? [...input.defaultStaticValues] : input.defaultStaticValue;
  }

  if (defaultValueType === 'relative') {
    const amount = input.defaultRelativeAmount;
    const unit = input.defaultRelativeUnit;
    switch (type) {
      case 'date':
        return formatDate(shiftDate(now, amount, unit));
      case 'month':
        return formatMonth(shiftDate(startOfMonth(now), amount, unit));
      case 'year':
        return formatYear(shiftDate(startOfMonth(now), amount, unit));
      default:
        // 相対値は日付系タイプのみ有効。それ以外は初期値なし扱い
        return emptyValueFor(type);
    }
  }

  // defaultValueType === 'none'
  return emptyValueFor(type);
};
