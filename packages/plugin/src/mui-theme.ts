import { createPluginMuiTheme } from '@repo/kintone-react';

/**
 * 本プラグイン群共通のブランドテーマ(MUI)を生成します。
 * ログインユーザーの言語に応じたロケールが適用されます。
 */
export const getMUITheme = () => {
  return createPluginMuiTheme({
    palette: {
      primary: {
        main: '#3498db',
      },
    },
  });
};
