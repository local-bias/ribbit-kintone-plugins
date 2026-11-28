import { act, type ReactNode, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { useInlineEditorAutoFocus } from './use-inline-editor-auto-focus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Editor({ input, saving = false }: { input: ReactNode; saving?: boolean }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [inputArea, setInputArea] = useState<HTMLDivElement | null>(null);
  useInlineEditorAutoFocus(container, inputArea, saving);
  return (
    <div ref={setContainer} tabIndex={-1} data-testid='editor'>
      <div ref={setInputArea}>{input}</div>
      <div>
        {/* MUI の Button と同様に tabindex="0" を持つ */}
        <button type='button' tabIndex={0}>
          キャンセル
        </button>
        <button type='button' tabIndex={0}>
          保存
        </button>
      </div>
    </div>
  );
}

/** フィールド情報の取得中(サスペンド中)に表示されるプレースホルダー */
const placeholder = <div className='skeleton' />;
const textInput = <input type='text' defaultValue='abc' data-testid='input' />;

/** MutationObserver のコールバック(マイクロタスク)を実行させる */
const flushMutations = () => act(async () => {});

describe('useInlineEditorAutoFocus', () => {
  let container: HTMLDivElement;
  let root: Root;

  const render = (element: ReactNode) =>
    act(() => {
      root.render(element);
    });

  const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  test('表示時に入力欄が描画済みであれば、入力欄にフォーカスし末尾にキャレットを置く', () => {
    render(<Editor input={textInput} />);

    const input = byTestId('input') as HTMLInputElement;
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(3);
  });

  test('キャレットを置けない type の入力欄でも、例外にならずフォーカスする', () => {
    // リンクフィールド(メールアドレス)は type="email" で描画される
    render(
      <Editor input={<input type='email' defaultValue='a@example.com' data-testid='input' />} />
    );

    expect(document.activeElement).toBe(byTestId('input'));
  });

  test('保存に失敗して再編集となった場合は、保存ボタンにフォーカスが残っていても入力欄へ戻す', () => {
    render(<Editor input={textInput} saving />);
    const saveButton = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === '保存'
    );
    saveButton?.focus();

    render(<Editor input={textInput} saving={false} />);

    expect(document.activeElement).toBe(byTestId('input'));
  });

  test('入力欄の描画が遅れても、キャンセルボタンにはフォーカスせずエディタ自身にフォーカスを置く', () => {
    render(<Editor input={placeholder} />);

    expect(document.activeElement).toBe(byTestId('editor'));
  });

  test('入力欄が後から描画された時点で、入力欄にフォーカスする', async () => {
    render(<Editor input={placeholder} />);

    render(<Editor input={textInput} />);
    await flushMutations();

    expect(document.activeElement).toBe(byTestId('input'));
  });

  test('入力欄の描画前にユーザーが別の要素へフォーカスを移した場合は、フォーカスを奪わない', async () => {
    render(<Editor input={placeholder} />);
    const saveButton = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === '保存'
    );
    saveButton?.focus();

    render(<Editor input={textInput} />);
    await flushMutations();

    expect(document.activeElement).toBe(saveButton);
  });
});

describe('useInlineEditorAutoFocus（Shadow Root の中）', () => {
  let host: HTMLDivElement;
  let shadowRoot: ShadowRoot;
  let root: Root;

  const render = (element: ReactNode) =>
    act(() => {
      root.render(element);
    });

  const byTestId = (id: string) => shadowRoot.querySelector<HTMLElement>(`[data-testid="${id}"]`);

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadowRoot.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  test('document.activeElement がホスト要素になっても、入力欄にフォーカスし末尾にキャレットを置く', () => {
    render(<Editor input={textInput} />);

    const input = byTestId('input') as HTMLInputElement;
    expect(shadowRoot.activeElement).toBe(input);
    expect(input.selectionStart).toBe(3);
  });

  test('入力欄が後から描画された時点で、入力欄にフォーカスする', async () => {
    render(<Editor input={placeholder} />);
    expect(shadowRoot.activeElement).toBe(byTestId('editor'));

    render(<Editor input={textInput} />);
    await flushMutations();

    expect(shadowRoot.activeElement).toBe(byTestId('input'));
  });

  test('入力欄の描画前にユーザーが別の要素へフォーカスを移した場合は、フォーカスを奪わない', async () => {
    render(<Editor input={placeholder} />);
    const saveButton = [...shadowRoot.querySelectorAll('button')].find(
      (button) => button.textContent === '保存'
    );
    saveButton?.focus();

    render(<Editor input={textInput} />);
    await flushMutations();

    expect(shadowRoot.activeElement).toBe(saveButton);
  });
});
