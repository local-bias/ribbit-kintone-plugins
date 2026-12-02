import styled from '@emotion/styled';
import type { PluginCondition, PluginViewField } from '@/schema/plugin-config';
import { hasCustomWidth, toSafeWidth } from './column-width';

export const MyTable = styled.table<{
  condition: PluginCondition | null;
  viewFields?: PluginViewField[];
  isDetailCellHidden?: boolean;
  isActionCellHidden?: boolean;
  frozenFieldCount?: number;
}>`
  background-color: #fff;
  font-size: 14px;
  line-height: 30px;

  display: grid;
  grid-template-columns: ${({ isDetailCellHidden = false }) =>
    isDetailCellHidden ? '' : 'auto'} ${({ viewFields, condition }) => {
    const fields = viewFields ?? condition?.viewFields ?? [];
    return fields
      .map(({ width }) => {
        const safeWidth = toSafeWidth(width);
        if (safeWidth === 0) {
          return '1fr';
        }
        return `${safeWidth}px`;
      })
      .join(' ');
  }} ${({ isActionCellHidden = false }) => (isActionCellHidden ? '' : 'auto')};
  justify-content: flex-start;

  th {
    display: flex;
    justify-content: center;
    align-items: center;
    white-space: nowrap;
    font-weight: 400;

    &[data-custom-width] {
      min-width: 0;
      overflow: hidden;

      > .header-label {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      > svg {
        flex-shrink: 0;
      }
    }
  }

  td {
    display: block;
    border-right: 1px solid var(--ribbit-svp-table-border-color, #0002);
    min-height: 100%;
    --ribbit-svp-file-row-wrap: nowrap;

    &[data-right] {
      text-align: right;
    }

    &:not([data-custom-width]) {
      white-space: nowrap;
    }

    &[data-custom-width] {
      min-width: 0;
      overflow-wrap: anywhere;

      details {
        overflow: auto;
      }
    }

    ${({ viewFields, condition }) => {
      const fields = viewFields ?? condition?.viewFields ?? [];
      return fields
        .map(({ width, nowrap, maxHeight }, i) => {
          const styles: string[] = [];
          const customWidth = hasCustomWidth(width);
          const hasMaxHeight = maxHeight !== null && maxHeight > 0;

          if (nowrap && customWidth) {
            styles.push('white-space: nowrap;');
            styles.push('overflow: auto;');
          } else if (customWidth) {
            // 折り返し可能列でも固定サイズ要素や極小列幅で隣セルに重ならないよう横方向を抑止する
            // maxHeight 指定時は overflow-y: auto と clip を併用できないため hidden を明示する
            // (未指定時は overflow-y: visible を保つため clip を使い、不要な縦スクロールバーを防ぐ)
            styles.push(hasMaxHeight ? 'overflow-x: hidden;' : 'overflow-x: clip;');
            styles.push('--ribbit-svp-file-row-wrap: wrap;');
          }

          if (hasMaxHeight) {
            styles.push(`max-height: ${Math.max(maxHeight, 46)}px;`);
            styles.push('overflow-y: auto;');
          }

          if (styles.length === 0) {
            return '';
          }

          // 列位置の判定は data-col-index を使う(サブテーブル展開時に
          // :nth-of-type だと2行目以降で別の列に適用されてしまうため)
          return `&[data-col-index='${i + 1}'] {${styles.join('')}}`;
        })
        .filter((v) => v)
        .join('\n');
    }}
  }

  th,
  td {
    box-sizing: border-box;
  }

  th {
    &:not(:first-of-type) {
      padding: var(--ribbit-svp-table-cell-padding, 8px 15px);
    }
    &:first-of-type {
      padding: var(--ribbit-svp-table-edge-cell-padding, 8px 10px);
      border-left: 1px solid var(--ribbit-svp-table-border-color, #0002);
    }
    &:last-of-type {
      border-right: 1px solid var(--ribbit-svp-table-border-color, #0002);
    }
  }

  /*
   * サブテーブル展開モードでは1レコードが複数の<tr>に分かれ、2行目以降の
   * <tr>にはサブテーブル列しか存在しない。:first-of-type / :nth-of-type は
   * <tr>ごとに再評価されるため、これらでは実際のグリッド列を特定できない。
   * そのため各<td>には0始まりの列位置を data-col-index として明示し、
   * 列位置に依存するスタイルはすべてこの属性を基準に当てる。
   */
  td {
    padding: var(--ribbit-svp-table-cell-padding, 8px 15px);

    &[data-col-index='0'] {
      padding: var(--ribbit-svp-table-edge-cell-padding, 8px 10px);
      border-left: 1px solid var(--ribbit-svp-table-border-color, #0002);
    }

    &:last-of-type {
      border-right: 1px solid var(--ribbit-svp-table-border-color, #0002);
    }
  }

  tr,
  tbody,
  thead,
  tfoot {
    display: contents;
  }

  padding: 0 2vw;
  @media screen and (min-width: 800px) {
    padding: 0 16px;
  }

  @media print {
    font-size: 100%;
  }

  *::-webkit-scrollbar {
    width: 2px;
    height: 2px;
    @media screen and (min-width: 800px) {
      width: 4px;
      height: 4px;
    }
  }
  *::-webkit-scrollbar-thumb {
    background-color: #0002;
    border-radius: 400px;
  }
  *::-webkit-scrollbar-track {
    background-color: transparent;
  }

  ${({ frozenFieldCount = 0, isDetailCellHidden = false, viewFields, condition }) => {
    if (frozenFieldCount <= 0) {
      return '';
    }

    /*
     * テーブル自身の box は親要素の幅までしか広がらないため、トラックの合計幅が
     * それを超えるとグリッドが box からはみ出す。position: sticky は
     * containing block(このテーブルの box)の内側にしか移動できないので、
     * 深く横スクロールすると固定列が left の位置に留まれず流れてしまう。
     * これを防ぐには box をグリッド全体の幅まで広げる(min-width: max-content)。
     *
     * ただし`1fr`の列が1つでもあると使えない。max-content 基準のサイズ計算では
     * fr の単位幅が一律に決まるため、全ての`1fr`列が最も広い列の内容幅に
     * 揃えられてしまい、列幅が不必要に肥大化する。
     * 全列に幅が指定されている場合のみ、列幅を変えずに box だけを広げられる。
     */
    const fields = viewFields ?? condition?.viewFields ?? [];
    const hasAutoWidthColumn = fields.some(({ width }) => toSafeWidth(width) === 0);
    const styles: string[] = hasAutoWidthColumn
      ? []
      : ['@media screen { min-width: max-content; }'];
    const totalFrozenCols = isDetailCellHidden ? frozenFieldCount : frozenFieldCount + 1;

    for (let i = 0; i < totalFrozenCols; i++) {
      const colIndex = i + 1;
      const isLast = i === totalFrozenCols - 1;
      /*
       * <td>は data-col-index で列位置を判定する。
       * サブテーブル展開時の2行目以降は<tr>内に一部の列しか存在せず、
       * :nth-of-type では固定対象でない列まで sticky 化されてしまうため。
       * <thead>は<tr>が1つで全<th>が順に並ぶため :nth-of-type で問題ない。
       */
      styles.push(`
        @media screen {
          td[data-col-index='${i}'] {
            position: sticky;
            left: var(--frozen-left-${i}, 0px);
            z-index: 2;
            ${isLast ? 'box-shadow: 2px 0 4px rgba(0, 0, 0, 0.08);' : ''}
          }
          thead tr th:nth-of-type(${colIndex}) {
            position: sticky;
            left: var(--frozen-left-${i}, 0px);
            z-index: 4 !important;
            ${isLast ? 'box-shadow: 2px 0 4px rgba(0, 0, 0, 0.08);' : ''}
          }
        }
      `);
    }

    return styles.join('\n');
  }}
`;

export const MyTableHead = styled.thead<{ sticky?: number }>`
  tr {
    th {
      background-color: #fff;
      border-bottom: 1px solid var(--ribbit-svp-table-border-color, #0002);
      border-top: 1px solid var(--ribbit-svp-table-border-color, #0002);
      @media screen {
        ${({ sticky }) => sticky !== undefined && 'position: sticky;'}
        ${({ sticky }) => sticky !== undefined && `top: ${sticky}px;`}
        z-index: 1;
      }

      &.sortable {
        cursor: pointer;
      }

      > div {
        display: flex;
        justify-content: center;
        align-items: center;

        > svg {
          width: 1em;
          height: 1em;
        }
      }
    }
  }
`;

export const MyTableBody = styled.tbody`
  tr {
    td {
      background-color: #fff;
      border-bottom: var(--ribbit-svp-table-row-border-width, 0px) solid
        var(--ribbit-svp-table-border-color, #0002);
      transition: filter 0.1s ease;

      &.right {
        text-align: right;
      }

      /* 1:n 結合先レコード内のサブテーブル子フィールドをセル内で縦並び表示する際の 1 行ラッパー */
      div[data-subtable-cell-item] {
        min-height: 30px;
      }

      /* 詳細リンクセル(先頭列)のみ。サブテーブル展開時の2行目以降に
         リンク型フィールドが来ても影響しないよう data-col-index で判定する */
      &[data-col-index='0'] {
        a {
          color: var(--component-color-link-text-default, #0064c8);
          vertical-align: middle;
          display: inline-flex;
          align-items: center;
          svg {
            width: var(--ribbit-svp-table-icon-size, 24px);
            height: var(--ribbit-svp-table-icon-size, 24px);
          }
        }
      }
    }

    &:nth-of-type(2n + 1) {
      td {
        background-color: var(--ribbit-svp-table-zebra-background, #f5f5f5);
      }
    }

    /*
     * サブテーブル展開モードでは1レコードが複数の<tr>になるため、
     * レコード単位でゼブラを切り替える必要がある。
     * 外側の<tr>には data-record-zebra を付与する。
     */
    &[data-record-zebra='odd'] {
      td {
        background-color: var(--ribbit-svp-table-zebra-background, #f5f5f5);
      }
    }
    &[data-record-zebra='even'] {
      td {
        background-color: #fff;
      }
    }

    &[data-updated='true'] td {
      animation: updated 1.5s;
    }

    &:last-of-type {
      td {
        border-bottom: 1px solid var(--ribbit-svp-table-border-color, #0002);
      }
    }

    /*
     * サブテーブル展開モードでは1レコードが複数の<tr>になるため、
     * :hover を<tr>単体に効かせるとレコードの一部だけしかスタイルが
     * 変化しない。ゼブラと同様に、レコード単位でホバー状態を
     * data-record-hovered として全<tr>に付与し、レコード全体を
     * 統一してハイライトする。
     */
    &[data-record-hovered] {
      td {
        filter: brightness(0.95);
      }
    }
  }

  /* インライン編集中のセル。属性はエディタ側から直接付与され、行の再レンダリングは伴わない */
  td[data-inline-editing] {
    outline: 2px solid #1976d2;
    outline-offset: -2px;
  }

  @keyframes updated {
    0% {
      background-color: inherit;
    }
    20% {
      background-color: #fef08a;
    }
    100% {
      background-color: inherit;
    }
  }
`;

export const Subtable = styled.table`
  tr {
    display: table-row !important;
  }

  thead,
  tbody,
  tfoot {
    display: table-header-group !important;
  }

  th,
  td {
    display: table-cell !important;
  }
`;
