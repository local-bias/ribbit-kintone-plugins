import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { hasCustomWidth } from './column-width';

type ValueCellAttributes = Readonly<{
  'data-custom-width'?: '';
  'data-right'?: '';
}>;

const RIGHT_ALIGNED_FIELD_TYPES: readonly kintoneAPI.Field['type'][] = ['NUMBER', 'CALC'];

/**
 * フィールド値を表示する<td>に付与するデータ属性を返す(値が無い空セルには付与しない)。
 *
 * サブテーブル展開モードでは1レコードが複数の<tr>に分かれるため、
 * 1行目と2行目以降で属性がずれないよう、必ずこの関数を経由して付与する。
 * (data-custom-width が欠けると`white-space: nowrap`が適用され、折り返されなくなる)
 */
export const getValueCellAttributes = (
  params: Readonly<{ width: number; fieldType: kintoneAPI.Field['type'] }>
): ValueCellAttributes => ({
  ...(hasCustomWidth(params.width) ? { 'data-custom-width': '' } : {}),
  ...(RIGHT_ALIGNED_FIELD_TYPES.includes(params.fieldType) ? { 'data-right': '' } : {}),
});
