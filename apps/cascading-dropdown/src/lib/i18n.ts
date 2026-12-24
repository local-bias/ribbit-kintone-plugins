import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.section.basic': '基本設定',
    'config.form.description.memo': 'この設定条件を識別するためのメモを入力できます。',
    'config.condition.memo.label': '条件メモ',

    'config.form.section.fields': '連動させるフィールド',
    'config.form.description.fields':
      '大分類（ドロップダウンかラジオボタン）と、選択肢を絞り込む小分類（ドロップダウン）を選びます。大分類→中分類→小分類のように3段以上にするときは、設定条件を分けて作ります。',
    'config.condition.parent.label': '大分類',
    'config.condition.child.label': '小分類',
    'config.condition.sameField': '大分類と小分類には別のフィールドを選んでください。',

    'config.form.section.mappings': '大分類ごとに選べる小分類',
    'config.form.description.mappings':
      '大分類の選択肢ごとに、小分類で選べる選択肢を決めます。何も選ばなかった大分類では、小分類を選べません。',
    'config.condition.mapping.childLabel': '選べる小分類',
    'config.condition.mapping.placeholder': '選べる小分類を選ぶ',
    'config.condition.mapping.selectAll': 'すべて',
    'config.condition.mapping.unmapped': '小分類が決まっていない大分類があります: {0}',
    'config.condition.mapping.empty': '先に大分類と小分類を選んでください。',

    'config.form.section.behavior': '画面での動き',
    'config.form.description.behavior':
      'スペースフィールドを選ぶと、元の小分類のドロップダウンを隠し、絞り込んだ選択肢だけのドロップダウンをそこに出します。選ばない場合は元のドロップダウンのまま、選べない値を選んだときにエラーを出します。どちらの場合も、選べない組み合わせでは保存できません。',
    'config.condition.spaceId.label': 'スペースフィールド（おすすめ）',
    'config.condition.whenParentEmpty.label': '大分類が空のとき',
    'config.condition.whenParentEmpty.none': '小分類を選べないようにする',
    'config.condition.whenParentEmpty.all': '小分類をすべて選べるようにする',

    'desktop.select.placeholder': '選択してください',
    'desktop.select.needParent': '先に「{0}」を選んでください',
    'desktop.error.notAllowed': '「{0}」が「{1}」のときは選べない値です。',
    'desktop.error.parentEmpty': '「{0}」が空のときは選べない値です。',
    'desktop.error.submit': '選べない組み合わせがあります。',
  },
  en: {
    'config.form.section.basic': 'Basic Settings',
    'config.form.description.memo': 'Enter an optional memo to identify this configuration.',
    'config.condition.memo.label': 'Condition memo',

    'config.form.section.fields': 'Fields to link',
    'config.form.description.fields':
      'Choose the parent (dropdown or radio button) and the child dropdown whose choices are narrowed. For three or more levels, add one condition per pair.',
    'config.condition.parent.label': 'Parent',
    'config.condition.child.label': 'Child',
    'config.condition.sameField': 'Choose different fields for the parent and the child.',

    'config.form.section.mappings': 'Child choices for each parent value',
    'config.form.description.mappings':
      'For each parent value, choose which child values can be selected. If none are chosen, the child cannot be selected for that parent value.',
    'config.condition.mapping.childLabel': 'Allowed child values',
    'config.condition.mapping.placeholder': 'Choose child values',
    'config.condition.mapping.selectAll': 'All',
    'config.condition.mapping.unmapped': 'Parent values with no child choices: {0}',
    'config.condition.mapping.empty': 'Choose the parent and child fields first.',

    'config.form.section.behavior': 'Behavior',
    'config.form.description.behavior':
      'With a space field, the original child dropdown is hidden and a dropdown with only the allowed choices appears in the space. Without one, the original dropdown stays and shows an error when a disallowed value is picked. Either way, records with a disallowed combination cannot be saved.',
    'config.condition.spaceId.label': 'Space field (recommended)',
    'config.condition.whenParentEmpty.label': 'When the parent is empty',
    'config.condition.whenParentEmpty.none': 'The child cannot be selected',
    'config.condition.whenParentEmpty.all': 'All child values can be selected',

    'desktop.select.placeholder': 'Select',
    'desktop.select.needParent': 'Select "{0}" first',
    'desktop.error.notAllowed': 'This value cannot be selected when "{0}" is "{1}".',
    'desktop.error.parentEmpty': 'This value cannot be selected when "{0}" is empty.',
    'desktop.error.submit': 'Some combinations are not allowed.',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
