/**
 * UI 依存（React / MUI / Emotion）を含まない、条件評価・クエリ構築の純ロジックエントリポイント。
 *
 * 操作画面（desktop）のバンドルへ UI ライブラリを取り込まずに `evaluateCondition` を利用するために提供します。
 */
export { buildConditionQuery, evaluateCondition } from './components/field-condition-input/actions';
export type {
  ConditionType,
  DateConditionType,
  DatePreset,
  DateRelativeUnit,
  DateValueCondition,
  DateValueType,
  FieldCondition,
  FieldConditionValue,
  GeneralValueCondition,
  GeneralValueConditionType,
  NoValueCondition,
  NoValueConditionType,
  SelectConditionType,
  SelectValueCondition,
} from './components/field-condition-input/types';
export {
  changeConditionType,
  isDateValueCondition,
  isGeneralValueCondition,
  isNoValueCondition,
  isSelectValueCondition,
} from './components/field-condition-input/types';
