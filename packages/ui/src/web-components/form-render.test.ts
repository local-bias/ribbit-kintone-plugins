import { render } from 'lit';
import { describe, expect, it, vi } from 'vitest';
import { type FormContext, renderForm } from './form-render';
import type { FormFieldMeta } from './types';

const field = (patch: Partial<FormFieldMeta>): FormFieldMeta => ({
  key: 'code',
  inputType: 'text',
  label: 'コード',
  description: '',
  required: true,
  options: [],
  placeholder: '',
  min: undefined,
  max: undefined,
  minLength: undefined,
  maxLength: undefined,
  defaultValue: undefined,
  ...patch,
});

function mount(fields: FormFieldMeta[], errors: Record<string, string> = {}): HTMLElement {
  const ctx: FormContext = {
    getValue: () => undefined,
    getError: (k) => errors[k] ?? '',
    getTouched: (k) => k in errors,
    onUpdate: () => {},
    onBlur: () => {},
    selectPlaceholder: '選択してください',
  };
  const container = document.createElement('div');
  render(renderForm(fields, {}, ctx), container);
  return container;
}

describe('renderForm — hint and error linkage', () => {
  it('always links the hint, and adds the error only while it is shown', () => {
    const hinted = field({ description: '3文字以上' });

    const before = mount([hinted]).querySelector('#form-code')!;
    expect(before.getAttribute('aria-describedby')).toBe('form-code-hint');

    const after = mount([hinted], { code: '短すぎます' });
    expect(after.querySelector('#form-code')!.getAttribute('aria-describedby')).toBe(
      'form-code-hint form-code-error'
    );
    expect(after.querySelector('#form-code-error')!.textContent).toBe('短すぎます');
  });

  it('renders a checkbox hint and links it too', () => {
    const box = mount([field({ key: 'agree', inputType: 'checkbox', description: '任意' })]);

    expect(box.querySelector('#form-agree-hint')!.textContent).toBe('任意');
    expect(box.querySelector('#form-agree')!.getAttribute('aria-describedby')).toBe(
      'form-agree-hint'
    );
  });

  it('flags select, number and date inputs the same way', () => {
    const fields = [
      field({ key: 's', inputType: 'select', options: ['a'] }),
      field({ key: 'n', inputType: 'number' }),
      field({ key: 'd', inputType: 'date' }),
    ];
    const el = mount(fields, { s: 'x', n: 'x', d: 'x' });

    for (const key of ['s', 'n', 'd']) {
      const input = el.querySelector(`#form-${key}`)!;
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(input.getAttribute('aria-describedby')).toBe(`form-${key}-error`);
      expect(input.hasAttribute('required')).toBe(true);
    }
  });
});

describe('renderForm — number input synchronization', () => {
  function mountNumber(initial?: number) {
    const container = document.createElement('div');
    const fields = [field({ key: 'amount', inputType: 'number', label: '金額' })];
    let current: unknown = initial;
    const draw = () => {
      const ctx: FormContext = {
        getValue: () => current,
        getError: () => '',
        getTouched: () => false,
        onUpdate: (_k, v) => {
          current = v;
          draw();
        },
        onBlur: () => {},
        selectPlaceholder: '選択してください',
      };
      render(renderForm(fields, {}, ctx), container);
    };
    draw();
    return {
      input: () => container.querySelector<HTMLInputElement>('#form-amount')!,
      getValue: () => current,
      setExternal: (v: unknown) => {
        current = v;
        draw();
      },
    };
  }

  it('populates initial numeric values including 0', () => {
    expect(mountNumber(42).input().value).toBe('42');
    expect(mountNumber(0).input().value).toBe('0');
  });

  it('preserves incomplete decimal input ("1.") when badInput is true', () => {
    const harness = mountNumber(1);
    const input = harness.input();
    expect(input.value).toBe('1');

    // "1." の入力途中: ブラウザは badInput=true を返し、状態は undefined に更新される
    input.value = '1.';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(harness.getValue()).toBeUndefined();
    expect(input.value).toBe('1.');
  });

  it('preserves trailing ".0" while typing a decimal such as "1.05"', () => {
    const harness = mountNumber();
    const input = harness.input();

    input.value = '1.0';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(harness.getValue()).toBe(1);
    expect(input.value).toBe('1.0');

    input.value = '1.05';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(harness.getValue()).toBe(1.05);
    expect(input.value).toBe('1.05');
  });

  it('applies external programmatic updates even after clearing or during badInput', () => {
    const harness = mountNumber(1);
    const input = harness.input();

    // ユーザーが空欄にしたあと、前回と同じ値 (1) を外部から再設定しても反映される
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(harness.getValue()).toBeUndefined();

    harness.setExternal(1);
    expect(input.value).toBe('1');

    // badInput の状態でも外部から有効な数値を設定すれば上書きされる
    input.value = '1.';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    harness.setExternal(42);
    expect(input.value).toBe('42');

    // badInput かつ el.value === "" (実ブラウザ挙動) でも null / NaN 等の外部リセットで書き戻される
    const setValue = vi.fn();
    Object.defineProperty(input, 'validity', { value: { badInput: true }, configurable: true });
    Object.defineProperty(input, 'value', {
      get: () => '',
      set: setValue,
      configurable: true,
    });
    harness.setExternal(null);
    expect(setValue).toHaveBeenCalledWith('');

    setValue.mockClear();
    harness.setExternal(Number.NaN);
    expect(setValue).toHaveBeenCalledWith('');
  });
});

describe('renderForm — select, numeric enums, rootError and layout styleMap', () => {
  it('supports numeric optionEntries including 0 and syncs programmatic .value changes', () => {
    const container = document.createElement('div');
    const fields = [
      field({
        key: 'status',
        inputType: 'select',
        label: '状態',
        options: ['Draft', 'Published'],
        optionEntries: [
          { label: 'Draft', value: 0 },
          { label: 'Published', value: 1 },
        ],
      }),
    ];
    let current: unknown = 0;
    const draw = () => {
      const ctx: FormContext = {
        getValue: () => current,
        getError: () => '',
        getTouched: () => false,
        onUpdate: (_k, v) => {
          current = v;
          draw();
        },
        onBlur: () => {},
        selectPlaceholder: '選択してください',
      };
      render(renderForm(fields, {}, ctx), container);
    };
    draw();

    const select = container.querySelector<HTMLSelectElement>('#form-status')!;
    expect(select.value).toBe('0');

    // ユーザーが "1" を選択すると数値 1 が渡る
    select.value = '1';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(current).toBe(1);

    // ユーザー操作後に外部から値を 0 に戻しても DOM .value が追従する
    current = 0;
    draw();
    expect(select.value).toBe('0');
  });

  it('renders a form-level rootError banner when provided', () => {
    const container = document.createElement('div');
    const ctx: FormContext = {
      getValue: () => undefined,
      getError: () => '',
      getTouched: () => false,
      onUpdate: () => {},
      onBlur: () => {},
      selectPlaceholder: '選択してください',
      rootError: '入力の組み合わせが不正です',
    };
    render(renderForm([field({})], {}, ctx), container);

    const banner = container.querySelector('#form-root-error');
    expect(banner?.textContent).toBe('入力の組み合わせが不正です');
  });

  it('applies layout gap via styleMap so extra declarations cannot be injected', () => {
    const container = document.createElement('div');
    const ctx: FormContext = {
      getValue: () => undefined,
      getError: () => '',
      getTouched: () => false,
      onUpdate: () => {},
      onBlur: () => {},
      selectPlaceholder: '選択してください',
    };
    render(renderForm([field({})], { columns: 2, gap: '16px; color: red' }, ctx), container);

    const grid = container.querySelector<HTMLElement>('.form-grid')!;
    expect(grid.style.color).toBe('');
    expect(grid.style.getPropertyValue('--dialog-form-columns')).toBe('2');
  });
});
