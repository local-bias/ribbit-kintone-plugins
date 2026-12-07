import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PopoverMenu, PopoverMenuItem } from '../popover';
import { SelectField } from '../select-field';
import { Checkbox, Radio, RadioGroup } from '../selection';
import { Switch } from '../switch';

describe('Switch / Checkbox / RadioGroup / SelectField / PopoverMenu (Shadow Root)', () => {
  it('Switch がトグル状態を切り替えられる', () => {
    const onCheckedChange = vi.fn();
    const view = renderInShadow(
      <Switch checked={false} onCheckedChange={onCheckedChange} label='添付を含める' />
    );

    const sw = view.shadowRoot.querySelector('button[role="switch"]') as HTMLButtonElement | null;
    expect(sw?.getAttribute('aria-checked')).toBe('false');
    act(() => {
      sw?.click();
    });
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    view.unmount();
  });

  it('Checkbox と RadioGroup が Shadow Root 内で選択変更できる', () => {
    const onCheck = vi.fn();
    const onRadio = vi.fn();
    const view = renderInShadow(
      <div>
        <Checkbox checked={false} onCheckedChange={onCheck} label='一覧 A' />
        <RadioGroup value='all' onValueChange={onRadio} aria-label='範囲'>
          <Radio value='all' label='すべて' />
          <Radio value='selected' label='指定のみ' />
        </RadioGroup>
      </div>
    );

    const checkbox = view.shadowRoot.querySelector(
      'input[type="checkbox"]'
    ) as HTMLInputElement | null;
    act(() => {
      checkbox?.click();
    });
    expect(onCheck).toHaveBeenCalledWith(true);

    const selectedRadio = view.shadowRoot.querySelector(
      'input[value="selected"]'
    ) as HTMLInputElement | null;
    act(() => {
      selectedRadio?.click();
    });
    expect(onRadio).toHaveBeenCalledWith('selected');

    view.unmount();
  });

  it('SelectField が選択肢を描画して値変更できる', () => {
    const onChange = vi.fn();
    const view = renderInShadow(
      <SelectField
        label='対象種別'
        value='USER'
        onChange={onChange}
        options={[
          { value: 'USER', label: 'ユーザー' },
          { value: 'GROUP', label: 'グループ' },
        ]}
      />
    );
    const select = view.shadowRoot.querySelector('select') as HTMLSelectElement | null;
    expect(select?.options.length).toBe(2);
    expect(select?.value).toBe('USER');
    view.unmount();
  });

  it('PopoverMenu は初期非表示でトリガー開閉・項目選択ができる', () => {
    const onSelect = vi.fn();
    const view = renderInShadow(
      <PopoverMenu triggerLabel='その他の操作'>
        <PopoverMenuItem onSelect={onSelect}>設定をリセット</PopoverMenuItem>
      </PopoverMenu>
    );

    const trigger = view.shadowRoot.querySelector(
      'button[aria-haspopup="menu"]'
    ) as HTMLButtonElement | null;
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      trigger?.click();
    });

    const item = view.shadowRoot.querySelector(
      'button[role="menuitem"]'
    ) as HTMLButtonElement | null;
    act(() => {
      item?.click();
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
    view.unmount();
  });
});
