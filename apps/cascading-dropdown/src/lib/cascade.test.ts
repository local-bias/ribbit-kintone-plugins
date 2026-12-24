import { describe, expect, it } from 'vitest';
import {
  allowedChildValues,
  collectInvalidated,
  findInvalidChildren,
  findUnmappedParents,
  isChildValueAllowed,
  sortOptions,
} from './cascade';

const options: Record<string, string[]> = {
  大分類: ['食品', '日用品', '家電'],
  中分類: ['野菜', '果物', '洗剤', 'テレビ'],
  小分類: ['キャベツ', 'りんご', '液体', '粉末'],
};
const optionsOf = (code: string) => options[code] ?? [];

const 大中 = {
  parentFieldCode: '大分類',
  childFieldCode: '中分類',
  whenParentEmpty: 'none' as const,
  mappings: [
    { parentValue: '食品', childValues: ['果物', '野菜'] },
    { parentValue: '日用品', childValues: ['洗剤'] },
  ],
};
const 中小 = {
  parentFieldCode: '中分類',
  childFieldCode: '小分類',
  whenParentEmpty: 'all' as const,
  mappings: [
    { parentValue: '野菜', childValues: ['キャベツ'] },
    { parentValue: '果物', childValues: ['りんご'] },
    { parentValue: '洗剤', childValues: ['液体', '粉末'] },
  ],
};

describe('sortOptions', () => {
  it('kintone の並び順に並べる', () => {
    expect(sortOptions({ b: { label: 'B', index: '1' }, a: { label: 'A', index: '0' } })).toEqual([
      'A',
      'B',
    ]);
    expect(sortOptions(undefined)).toEqual([]);
  });
});

describe('allowedChildValues', () => {
  it('大分類に合う小分類だけを、小分類の元の並びで返す', () => {
    expect(
      allowedChildValues({ parentValue: '食品', ...大中, childOptions: optionsOf('中分類') })
    ).toEqual(['野菜', '果物']);
  });

  it('設定にない大分類なら選べない', () => {
    expect(
      allowedChildValues({ parentValue: '家電', ...大中, childOptions: optionsOf('中分類') })
    ).toEqual([]);
  });

  it('大分類が空なら設定に従う', () => {
    expect(
      allowedChildValues({ parentValue: '', ...大中, childOptions: optionsOf('中分類') })
    ).toEqual([]);
    expect(
      allowedChildValues({ parentValue: '', ...中小, childOptions: optionsOf('小分類') })
    ).toEqual(options.小分類);
  });

  it('小分類が空ならいつも選べる', () => {
    expect(
      isChildValueAllowed({
        parentValue: '家電',
        childValue: '',
        ...大中,
        childOptions: optionsOf('中分類'),
      })
    ).toBe(true);
  });
});

describe('collectInvalidated', () => {
  it('大分類を変えると、選べなくなった中分類と、その先の小分類を空にする', () => {
    expect(
      collectInvalidated({
        changedFieldCode: '大分類',
        values: { 大分類: '日用品', 中分類: '野菜', 小分類: 'キャベツ' },
        conditions: [大中, 中小],
        optionsOf,
      })
    ).toEqual(['中分類']);
    // 中分類が空になると、小分類は「大分類が空なら全部」の設定で残る
  });

  it('中分類が選べるままなら何も空にしない', () => {
    expect(
      collectInvalidated({
        changedFieldCode: '大分類',
        values: { 大分類: '食品', 中分類: '果物', 小分類: 'りんご' },
        conditions: [大中, 中小],
        optionsOf,
      })
    ).toEqual([]);
  });

  it('3段とも選べなくなれば順に空にする', () => {
    const strict = { ...中小, whenParentEmpty: 'none' as const };
    expect(
      collectInvalidated({
        changedFieldCode: '大分類',
        values: { 大分類: '家電', 中分類: '野菜', 小分類: 'キャベツ' },
        conditions: [大中, strict],
        optionsOf,
      })
    ).toEqual(['中分類', '小分類']);
  });

  it('設定が輪になっていても止まり、操作元フィールド自身は消さない', () => {
    const loop = { ...大中, parentFieldCode: '中分類', childFieldCode: '大分類', mappings: [] };
    expect(
      collectInvalidated({
        changedFieldCode: '大分類',
        values: { 大分類: '食品', 中分類: '野菜' },
        conditions: [大中, loop],
        optionsOf,
      })
    ).toEqual([]);
  });

  it('合流グラフで後から空になったノードの下流にも漏れなく伝播する', () => {
    const opts: Record<string, string[]> = {
      A: ['1', '2'],
      B: ['b1', 'b2'],
      C: ['c1', 'c2'],
      D: ['d1'],
    };
    const ac = {
      parentFieldCode: 'A',
      childFieldCode: 'C',
      whenParentEmpty: 'none' as const,
      mappings: [{ parentValue: '2', childValues: ['c1'] }],
    };
    const ab = {
      parentFieldCode: 'A',
      childFieldCode: 'B',
      whenParentEmpty: 'none' as const,
      mappings: [{ parentValue: '2', childValues: ['b2'] }],
    };
    const bc = {
      parentFieldCode: 'B',
      childFieldCode: 'C',
      whenParentEmpty: 'none' as const,
      mappings: [{ parentValue: 'b1', childValues: ['c1'] }],
    };
    const cd = {
      parentFieldCode: 'C',
      childFieldCode: 'D',
      whenParentEmpty: 'none' as const,
      mappings: [{ parentValue: 'c1', childValues: ['d1'] }],
    };
    expect(
      collectInvalidated({
        changedFieldCode: 'A',
        values: { A: '2', B: 'b1', C: 'c1', D: 'd1' },
        conditions: [ac, ab, bc, cd],
        optionsOf: (code) => opts[code] ?? [],
      })
    ).toEqual(['B', 'C', 'D']);
  });

  it('disabled のフィールドは自動クリアしない', () => {
    expect(
      collectInvalidated({
        changedFieldCode: '大分類',
        values: { 大分類: '日用品', 中分類: '野菜', 小分類: 'キャベツ' },
        conditions: [大中, { ...中小, whenParentEmpty: 'none' as const }],
        optionsOf,
        isDisabled: (code) => code === '中分類',
      })
    ).toEqual([]);
  });
});

describe('findInvalidChildren', () => {
  it('保存時に選べない組み合わせの小分類と違反条件を返す', () => {
    const result = findInvalidChildren({
      values: { 大分類: '食品', 中分類: '洗剤', 小分類: '液体' },
      conditions: [大中, 中小],
      optionsOf,
    });
    expect(result).toEqual([{ childFieldCode: '中分類', condition: 大中 }]);
  });

  it('同一小分類に複数条件がある場合、違反した側の条件を返す', () => {
    const altParent = {
      parentFieldCode: '別分類',
      childFieldCode: '中分類',
      whenParentEmpty: 'none' as const,
      mappings: [{ parentValue: 'X', childValues: ['テレビ'] }],
    };
    const result = findInvalidChildren({
      values: { 大分類: '食品', 別分類: 'X', 中分類: '野菜' },
      conditions: [大中, altParent],
      optionsOf,
    });
    expect(result).toEqual([{ childFieldCode: '中分類', condition: altParent }]);
  });
});

describe('findUnmappedParents', () => {
  it('小分類が1つも決まっていない大分類、および有効な小分類が消えた大分類を返す', () => {
    expect(
      findUnmappedParents({ parentOptions: options.大分類 ?? [], mappings: 大中.mappings })
    ).toEqual(['家電']);
    expect(
      findUnmappedParents({
        parentOptions: options.大分類 ?? [],
        childOptions: ['野菜', '果物'],
        mappings: 大中.mappings,
      })
    ).toEqual(['日用品', '家電']);
  });
});
