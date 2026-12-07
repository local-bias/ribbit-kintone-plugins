// @vitest-environment happy-dom
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildFormLayoutCatalog, buildManualTocHeadingSpecs } from '@/lib/layout';
import {
  getGroupElements,
  getLabelElements,
  isGroupElementCollapsed,
  isHeadingTargetVisible,
  resolveGroupElement,
  resolveLabelElement,
  resolveTocHeadings,
} from './target-resolver';

const labelField = (label: string, elementId?: string): kintoneAPI.LayoutField =>
  ({
    type: 'LABEL',
    label,
    ...(elementId ? { elementId } : {}),
  }) as kintoneAPI.LayoutField;

describe('desktop target resolver & visibility detection', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('resolveGroupElement はインデックスおよびラベル名でグループDOM要素を解決できる', () => {
    document.body.innerHTML = `
      <div id="record-gaia">
        <div class="control-group-field-gaia field-101" data-test="g1">
          <span class="group-label-gaia" aria-expanded="true">基本情報</span>
          <div class="group-content"></div>
        </div>
        <div class="control-group-field-gaia field-102 control-group-gaia-collapsed" data-test="g2">
          <span class="group-label-gaia" aria-expanded="false">請求情報</span>
          <div class="group-content" style="display: none;"></div>
        </div>
      </div>
    `;

    const layout: kintoneAPI.Layout = [
      { type: 'GROUP', code: 'grp_1', layout: [] },
      { type: 'GROUP', code: 'grp_2', layout: [] },
    ];
    const props = {
      grp_1: { type: 'GROUP', code: 'grp_1', label: '基本情報', noLabel: false, openGroup: true },
      grp_2: { type: 'GROUP', code: 'grp_2', label: '請求情報', noLabel: false, openGroup: false },
    } as unknown as kintoneAPI.FieldProperties;
    const catalog = buildFormLayoutCatalog(layout, props);

    expect(resolveGroupElement('grp_1', catalog)?.getAttribute('data-test')).toBe('g1');
    expect(resolveGroupElement('grp_2', catalog)?.getAttribute('data-test')).toBe('g2');
  });

  it('resolveLabelElement は同一テキストの複数ラベルでも要素ID＋domIndexで正しく区別する', () => {
    document.body.innerHTML = `
      <div id="record-gaia">
        <div class="control-label-field-gaia" data-test="l0">詳細</div>
        <div class="control-label-field-gaia" data-test="l1"></div>
        <div class="control-label-field-gaia" data-test="l2">詳細</div>
      </div>
    `;

    const layout: kintoneAPI.Layout = [
      {
        type: 'ROW',
        fields: [labelField('詳細', 'lbl_first'), labelField(''), labelField('詳細', 'lbl_second')],
      },
    ];
    const catalog = buildFormLayoutCatalog(layout);

    expect(resolveLabelElement('lbl_first', catalog)?.getAttribute('data-test')).toBe('l0');
    expect(resolveLabelElement('lbl_second', catalog)?.getAttribute('data-test')).toBe('l2');
  });

  it('isHeadingTargetVisible は非表示要素と「閉じたグループ配下」を正確に区別する', () => {
    document.body.innerHTML = `
      <div id="record-gaia">
        <div class="row-gaia" id="row-visible">
          <div class="control-gaia" id="sp-visible"></div>
        </div>
        <div class="row-gaia" id="row-hidden" style="display: none;">
          <div class="control-gaia" id="sp-in-hidden-row"></div>
        </div>
        <div class="control-group-field-gaia control-group-gaia-collapsed" id="grp-collapsed">
          <span class="group-label-gaia" aria-expanded="false">折りたたみ中グループ</span>
          <div class="group-body" style="display: none;">
            <div class="row-gaia">
              <div class="control-gaia" id="sp-in-collapsed-visible"></div>
            </div>
            <div class="row-gaia" style="display: none;">
              <div class="control-gaia" id="sp-in-collapsed-hidden"></div>
            </div>
          </div>
        </div>
        <div class="control-group-field-gaia" id="grp-hidden" style="display: none;">
          <span class="group-label-gaia" aria-expanded="true">非表示グループ</span>
          <div class="group-body">
            <div class="row-gaia">
              <div class="control-gaia" id="sp-in-hidden-group"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    const layout: kintoneAPI.Layout = [
      {
        type: 'ROW',
        fields: [
          { type: 'SPACER', elementId: 'sp-visible' } as kintoneAPI.LayoutField,
          { type: 'SPACER', elementId: 'sp-in-hidden-row' } as kintoneAPI.LayoutField,
        ],
      },
      {
        type: 'GROUP',
        code: 'grp_collapsed',
        layout: [
          {
            type: 'ROW',
            fields: [
              { type: 'SPACER', elementId: 'sp-in-collapsed-visible' } as kintoneAPI.LayoutField,
              { type: 'SPACER', elementId: 'sp-in-collapsed-hidden' } as kintoneAPI.LayoutField,
            ],
          },
        ],
      },
      {
        type: 'GROUP',
        code: 'grp_hidden',
        layout: [
          {
            type: 'ROW',
            fields: [{ type: 'SPACER', elementId: 'sp-in-hidden-group' } as kintoneAPI.LayoutField],
          },
        ],
      },
    ];
    const props = {
      grp_collapsed: {
        type: 'GROUP',
        code: 'grp_collapsed',
        label: '折りたたみ中グループ',
        noLabel: false,
        openGroup: false,
      },
      grp_hidden: {
        type: 'GROUP',
        code: 'grp_hidden',
        label: '非表示グループ',
        noLabel: false,
        openGroup: true,
      },
    } as unknown as kintoneAPI.FieldProperties;

    const catalog = buildFormLayoutCatalog(layout, props);
    const specs = buildManualTocHeadingSpecs(
      [
        {
          id: '1',
          targetType: 'space',
          targetKey: 'sp-visible',
          label: 'A',
          color: '#aaa',
          renderHeading: false,
        },
        {
          id: '2',
          targetType: 'space',
          targetKey: 'sp-in-hidden-row',
          label: 'B',
          color: '#aaa',
          renderHeading: false,
        },
        {
          id: '3',
          targetType: 'group',
          targetKey: 'grp_collapsed',
          label: 'G1',
          color: '#aaa',
          renderHeading: false,
        },
        {
          id: '4',
          targetType: 'space',
          targetKey: 'sp-in-collapsed-visible',
          label: 'C',
          color: '#aaa',
          renderHeading: false,
        },
        {
          id: '5',
          targetType: 'space',
          targetKey: 'sp-in-collapsed-hidden',
          label: 'D',
          color: '#aaa',
          renderHeading: false,
        },
        {
          id: '6',
          targetType: 'group',
          targetKey: 'grp_hidden',
          label: 'G2',
          color: '#aaa',
          renderHeading: false,
        },
        {
          id: '7',
          targetType: 'space',
          targetKey: 'sp-in-hidden-group',
          label: 'E',
          color: '#aaa',
          renderHeading: false,
        },
      ],
      catalog
    );

    const resolved = resolveTocHeadings(specs, catalog, {
      resolveSpace: (id) => document.getElementById(id),
    });

    const visibilityByKey = Object.fromEntries(
      resolved.map((h) => [h.targetKey, isHeadingTargetVisible(h)])
    );

    expect(visibilityByKey).toEqual({
      'sp-visible': true,
      'sp-in-hidden-row': false,
      grp_collapsed: true,
      // 親グループが折りたたまれているだけなので目次には残る
      'sp-in-collapsed-visible': true,
      // 親グループが折りたたまれている上に行自体が非表示なので隠す
      'sp-in-collapsed-hidden': false,
      // 親グループ自体が非表示
      grp_hidden: false,
      'sp-in-hidden-group': false,
    });
  });

  it('親子ネストした実kintone風のグループ・ラベルDOMでも1要素に正規化し折りたたみ判定できる', () => {
    document.body.innerHTML = `
      <div id="record-gaia">
        <div class="control-group-field-gaia field-201" id="outer-group">
          <div class="control-group-gaia control-group-gaia-collapsed">
            <span class="group-label-gaia" aria-expanded="false">ネストグループ</span>
            <div class="group-body" style="display: none;">
              <div class="row-gaia">
                <div class="control-label-field-gaia" id="outer-label">
                  <div class="control-value-label-gaia">内側ラベル</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const groups = getGroupElements();
    const labels = getLabelElements();
    expect(groups).toHaveLength(1);
    expect(groups[0]?.id).toBe('outer-group');
    expect(labels).toHaveLength(1);
    expect(labels[0]?.id).toBe('outer-label');
    expect(isGroupElementCollapsed(groups[0] as HTMLElement)).toBe(true);

    const layout: kintoneAPI.Layout = [
      {
        type: 'GROUP',
        code: 'grp_nested',
        layout: [{ type: 'ROW', fields: [labelField('内側ラベル')] }],
      },
    ];
    const props = {
      grp_nested: {
        type: 'GROUP',
        code: 'grp_nested',
        label: 'ネストグループ',
        noLabel: false,
        openGroup: false,
      },
    } as unknown as kintoneAPI.FieldProperties;
    const catalog = buildFormLayoutCatalog(layout, props);
    const specs = buildManualTocHeadingSpecs(
      [
        {
          id: 'l1',
          targetType: 'label',
          targetKey: '内側ラベル',
          label: '内側ラベル',
          color: '#aaa',
          renderHeading: false,
        },
      ],
      catalog
    );
    const resolved = resolveTocHeadings(specs, catalog);
    expect(resolved).toHaveLength(1);
    const first = resolved[0];
    expect(first && isHeadingTargetVisible(first)).toBe(true);
  });
});
