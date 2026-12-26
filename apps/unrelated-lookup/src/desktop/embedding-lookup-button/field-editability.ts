type CopySetting = { to: string; disabled: boolean };

/**
 * コピー先フィールドのうち「編集を禁止する」がオンのものだけを入力不可にする
 *
 * 「編集を禁止する」がオフのフィールドは入力可否を変更しない。
 * kintoneの画面表示イベントは同じレコードオブジェクトを複数のプラグインで共有するため、
 * ここで `disabled = false` を設定すると、先に動作した他のプラグインやカスタマイズが
 * 設定した入力不可を上書きしてしまう。
 */
export const applyCopyFieldsEditability = (
  fields: Record<string, unknown>,
  copies: readonly CopySetting[]
): void => {
  for (const { to, disabled } of copies) {
    const field = fields[to] as { disabled?: boolean } | undefined;
    if (field && disabled) {
      field.disabled = true;
    }
  }
};
