// ─── Form rendering ────────────────────────────────────────────
//
// フォーム本文の描画。値の読み書きは FormContext 越しに行うので、単発フォームでも
// ウィザードの現在ステップでも同じ関数で描ける (コントローラーがウィザードの現在ステップを
// `state.form*` に射影している)。

import { html, noChange, nothing, type TemplateResult } from 'lit';
import { Directive, directive, type PropertyPart } from 'lit/directive.js';
import { live } from 'lit/directives/live.js';
import { styleMap } from 'lit/directives/style-map.js';
import { parseDateInputValue, toDateInputValue } from './form-date-utils';
import type { FormFieldGroup, FormFieldMeta, FormLayout, FormSelectOption } from './types';

/**
 * `<input type="number">` の `.value` 同期ディレクティブ。
 *
 * 数値の入力途中 (`"1."` / `"-"` / `"1e"` のようにブラウザが `validity.badInput = true`・
 * `valueAsNumber = NaN` を返す状態や、`"1.0"` のように数値としては同じだが表記が異なる状態)
 * に `.value` を書き戻すと、入力中の文字が消えたり小数点以下が打てなくなったりする。
 * DOM 側の入力と意味が食い違わない間は上書きせず、必要なときだけ実 DOM へ同期する。
 */
class NumberValueDirective extends Directive {
  override update(part: PropertyPart, [value]: [unknown]): typeof noChange {
    const el = part.element as HTMLInputElement;
    const next = value != null && !Number.isNaN(value) ? String(value) : '';

    // 不完全な数値入力中 ("1.", "-", "1e" 等): 状態が undefined のままなら編集中の値を消さない。
    if (value === undefined && el.validity?.badInput) {
      return noChange;
    }

    // 数値として等価 (例: DOM が "1.0" で状態が 1): 書き戻すと末尾の ".0" が消える。
    if (
      typeof value === 'number' &&
      !Number.isNaN(value) &&
      !el.validity?.badInput &&
      el.valueAsNumber === value
    ) {
      return noChange;
    }

    // 実ブラウザでは badInput === true のとき el.value が "" を返すため、
    // 外部リセット (next === "") でも確実に書き戻して不正入力バッファを消去する。
    if (el.value !== next || el.validity?.badInput) {
      el.value = next;
    }
    return noChange;
  }

  override render(value: unknown): string {
    return value != null && !Number.isNaN(value) ? String(value) : '';
  }
}

const numberValue = directive(NumberValueDirective);

export interface FormContext {
  getValue: (key: string) => unknown;
  getError: (key: string) => string;
  getTouched: (key: string) => boolean;
  onUpdate: (key: string, value: unknown) => void;
  onBlur: (key: string) => void;
  /** select の未選択肢の文言 (i18n)。 */
  selectPlaceholder: string;
  /** 特定フィールドに紐付かないフォーム全体の検証エラー。 */
  rootError?: string;
}

function getOrderedFields(fields: FormFieldMeta[], layout: FormLayout): FormFieldMeta[] {
  const order = layout.fieldOrder;
  if (!order?.length) return fields;

  const fieldMap = new Map(fields.map((f) => [f.key, f]));
  const ordered: FormFieldMeta[] = [];
  for (const key of order) {
    const f = fieldMap.get(key);
    if (f) {
      ordered.push(f);
      fieldMap.delete(key);
    }
  }
  for (const f of fieldMap.values()) {
    ordered.push(f);
  }
  return ordered;
}

const DEFAULT_FORM_GAP = '16px';
/** CSS 宣言の外へ抜ける文字 (`;` `{` `}` 等) や `url(` を防ぐ。 */
const SAFE_GAP_CHARS_RE = /^[a-zA-Z0-9\s.,%()+*/_-]+$/;
const UNSAFE_URL_RE = /url\s*\(/i;

function sanitizeFormGap(gap: string | undefined): string {
  if (!gap) return DEFAULT_FORM_GAP;
  const trimmed = gap.trim();
  if (!trimmed || !SAFE_GAP_CHARS_RE.test(trimmed) || UNSAFE_URL_RE.test(trimmed)) {
    return DEFAULT_FORM_GAP;
  }
  return trimmed;
}

function sanitizeFormColumns(columns: number | undefined): number {
  if (typeof columns !== 'number' || !Number.isFinite(columns) || columns < 1) return 1;
  return Math.floor(columns);
}

function renderFormGrid(
  fields: FormFieldMeta[],
  columns: number,
  gap: string,
  ctx: FormContext
): TemplateResult {
  return html`
    <div
      class="form-grid"
      style=${styleMap({
        '--dialog-form-columns': String(sanitizeFormColumns(columns)),
        gap: sanitizeFormGap(gap),
      })}
    >
      ${fields.map((f) => renderFormField(f, ctx))}
    </div>
  `;
}

function renderGroupedForm(
  allFields: FormFieldMeta[],
  groups: FormFieldGroup[],
  layout: FormLayout,
  ctx: FormContext
): TemplateResult {
  const fieldMap = new Map(allFields.map((f) => [f.key, f]));
  const usedKeys = new Set<string>();
  const gap = layout.gap ?? '16px';

  const groupFragments = groups.map((group) => {
    const groupFields: FormFieldMeta[] = [];
    for (const key of group.fields) {
      const f = fieldMap.get(key);
      if (f) {
        groupFields.push(f);
        usedKeys.add(key);
      }
    }
    if (!groupFields.length) return nothing;

    const cols = group.columns ?? layout.columns ?? 1;
    return html`
      <fieldset class="form-group">
        ${group.label ? html`<legend class="form-group-label">${group.label}</legend>` : nothing}
        ${renderFormGrid(groupFields, cols, gap, ctx)}
      </fieldset>
    `;
  });

  const remaining = allFields.filter((f) => !usedKeys.has(f.key));
  return html`
    ${groupFragments}
    ${remaining.length ? renderFormGrid(remaining, layout.columns ?? 1, gap, ctx) : nothing}
  `;
}

export function renderForm(
  fields: FormFieldMeta[],
  layout: FormLayout,
  ctx: FormContext
): TemplateResult {
  const ordered = getOrderedFields(fields, layout);
  const gap = layout.gap ?? '16px';
  const body = layout.groups?.length
    ? renderGroupedForm(ordered, layout.groups, layout, ctx)
    : renderFormGrid(ordered, layout.columns ?? 1, gap, ctx);

  if (!ctx.rootError) return body;
  return html`
    <p class="form-root-error" id="form-root-error" tabindex="-1">${ctx.rootError}</p>
    ${body}
  `;
}

/** 入力欄の id。ラベルの `for` とエラーへのフォーカス移動の目印を兼ねる。 */
function formFieldId(key: string): string {
  return `form-${key}`;
}

/** 入力欄と、それを説明する要素 (ヒント・エラー) の結び付け。 */
interface FieldA11y {
  /** `aria-invalid` に書く値。未操作の間も "false" を明示する (下記)。 */
  invalid: 'true' | 'false';
  /** `aria-describedby`。指す先が無ければ属性ごと出さない。 */
  describedBy: string | typeof nothing;
}

/**
 * ヒントは常に、エラーは表示している間だけ `aria-describedby` に載せる。
 * 表示していないエラーを指したままにすると、操作前から読み上げられてしまう。
 *
 * `aria-invalid` は未操作の間も "false" を明示する。属性が無いと、Firefox / Safari は
 * `required` の空欄を最初から「無効」として読み上げる。
 */
function fieldA11y(field: FormFieldMeta, showError: boolean): FieldA11y {
  const id = formFieldId(field.key);
  const ids = [...(field.description ? [`${id}-hint`] : []), ...(showError ? [`${id}-error`] : [])];
  return {
    invalid: showError ? 'true' : 'false',
    describedBy: ids.length ? ids.join(' ') : nothing,
  };
}

/** 必須の印。見た目だけの記号なので読み上げない (必須は `required` が伝える)。 */
function renderRequiredMark(field: FormFieldMeta): TemplateResult | typeof nothing {
  return field.required ? html`<span class="form-required" aria-hidden="true">*</span>` : nothing;
}

function renderFieldError(
  field: FormFieldMeta,
  error: string,
  showError: boolean
): TemplateResult | typeof nothing {
  return showError
    ? html`<span class="form-error" id="${formFieldId(field.key)}-error">${error}</span>`
    : nothing;
}

function renderFormField(field: FormFieldMeta, ctx: FormContext): TemplateResult {
  const value = ctx.getValue(field.key);
  const error = ctx.getError(field.key);
  const touched = ctx.getTouched(field.key);
  const showError = touched && !!error;
  const a11y = fieldA11y(field, showError);

  if (field.inputType === 'checkbox') {
    // 必須の真偽値 (z.boolean()) は「false でもよい」ので、`required` (= チェック必須) は付けない。
    return html`
      <div class="form-field" data-type="checkbox" ?data-error=${showError}>
        <label class="form-checkbox-label">
          <input
            type="checkbox"
            class="form-checkbox"
            id=${formFieldId(field.key)}
            name=${field.key}
            .checked=${!!value}
            aria-invalid=${a11y.invalid}
            aria-describedby=${a11y.describedBy}
            @change=${(e: Event) => ctx.onUpdate(field.key, (e.target as HTMLInputElement).checked)}
            @blur=${() => ctx.onBlur(field.key)}
          />
          <span class="form-checkbox-text"> ${field.label} ${renderRequiredMark(field)} </span>
        </label>
        ${
          field.description
            ? html`<span class="form-hint" id="${formFieldId(field.key)}-hint"
              >${field.description}</span
            >`
            : nothing
        }
        ${renderFieldError(field, error, showError)}
      </div>
    `;
  }

  return html`
    <div class="form-field" data-type=${field.inputType} ?data-error=${showError}>
      <label class="form-label" for=${formFieldId(field.key)}>
        ${field.label} ${renderRequiredMark(field)}
      </label>
      ${
        field.description
          ? html`<span class="form-hint" id="${formFieldId(field.key)}-hint"
            >${field.description}</span
          >`
          : nothing
      }
      ${renderFormInput(field, value, a11y, ctx)}
      ${renderFieldError(field, error, showError)}
    </div>
  `;
}

/**
 * メール・URL は識別子なので、自動大文字化・自動修正・スペルチェックを切る
 * (モバイルで先頭が大文字になったり、ドメインが「修正」されたりしない)。
 */
function isIdentifierType(type: FormFieldMeta['inputType']): boolean {
  return type === 'email' || type === 'url';
}

function renderFormInput(
  field: FormFieldMeta,
  value: unknown,
  a11y: FieldA11y,
  ctx: FormContext
): TemplateResult {
  const id = formFieldId(field.key);
  switch (field.inputType) {
    case 'select': {
      const entries: FormSelectOption[] =
        field.optionEntries ?? field.options.map((opt) => ({ label: opt, value: opt }));
      const isEmpty = value === undefined || value === null || value === '';
      const selectedEntry = isEmpty ? undefined : entries.find((e) => e.value === value);
      const selectedStr = selectedEntry ? String(selectedEntry.value) : '';
      return html`
        <select
          class="form-select"
          id=${id}
          name=${field.key}
          ?required=${field.required}
          aria-invalid=${a11y.invalid}
          aria-describedby=${a11y.describedBy}
          .value=${live(selectedStr)}
          @change=${(e: Event) => {
            const raw = (e.target as HTMLSelectElement).value;
            if (raw === '') {
              ctx.onUpdate(field.key, undefined);
              return;
            }
            const matched = entries.find((entry) => String(entry.value) === raw);
            ctx.onUpdate(field.key, matched ? matched.value : raw);
          }}
          @blur=${() => ctx.onBlur(field.key)}
        >
          <option value="" ?selected=${!selectedEntry}>${ctx.selectPlaceholder}</option>
          ${entries.map(
            (entry) =>
              html`<option value=${String(entry.value)} ?selected=${entry === selectedEntry}>
                ${entry.label}
              </option>`
          )}
        </select>
      `;
    }

    case 'number':
      return html`
        <input
          type="number"
          class="form-input"
          id=${id}
          name=${field.key}
          ?required=${field.required}
          aria-invalid=${a11y.invalid}
          aria-describedby=${a11y.describedBy}
          .value=${numberValue(value)}
          min=${field.min ?? nothing}
          max=${field.max ?? nothing}
          placeholder=${field.placeholder || nothing}
          @input=${(e: Event) => {
            const input = e.target as HTMLInputElement;
            const v = input.validity?.badInput ? NaN : input.valueAsNumber;
            ctx.onUpdate(field.key, Number.isNaN(v) ? undefined : v);
          }}
          @blur=${() => ctx.onBlur(field.key)}
        />
      `;

    case 'date':
      return html`
        <input
          type="date"
          class="form-input"
          id=${id}
          name=${field.key}
          ?required=${field.required}
          aria-invalid=${a11y.invalid}
          aria-describedby=${a11y.describedBy}
          .value=${toDateInputValue(value)}
          @input=${(e: Event) => {
            const str = (e.target as HTMLInputElement).value;
            ctx.onUpdate(field.key, parseDateInputValue(str));
          }}
          @blur=${() => ctx.onBlur(field.key)}
        />
      `;

    default:
      return html`
        <input
          type=${field.inputType}
          class="form-input"
          id=${id}
          name=${field.key}
          ?required=${field.required}
          aria-invalid=${a11y.invalid}
          aria-describedby=${a11y.describedBy}
          autocapitalize=${isIdentifierType(field.inputType) ? 'none' : nothing}
          autocorrect=${isIdentifierType(field.inputType) ? 'off' : nothing}
          spellcheck=${isIdentifierType(field.inputType) ? 'false' : nothing}
          .value=${(value as string) ?? ''}
          minlength=${field.minLength ?? nothing}
          maxlength=${field.maxLength ?? nothing}
          placeholder=${field.placeholder || nothing}
          @input=${(e: Event) => ctx.onUpdate(field.key, (e.target as HTMLInputElement).value)}
          @blur=${() => ctx.onBlur(field.key)}
        />
      `;
  }
}
