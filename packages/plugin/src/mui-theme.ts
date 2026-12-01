import type { Theme } from '@mui/material';
import { createPluginMuiTheme } from '@repo/kintone-react';
import { withShadowDomMuiThemeOptions } from '@repo/ui';

/**
 * 本プラグイン群共通のブランドテーマ(MUI)を生成します。
 * ログインユーザーの言語に応じたロケールが適用されます。
 *
 * @param portalContainer Shadow Root 内で描画する場合のポータル出力先。省略時は通常描画（document.body）。
 */
export const getMUITheme = (portalContainer?: HTMLElement): Theme => {
  return createPluginMuiTheme(
    withShadowDomMuiThemeOptions(
      {
        palette: {
          primary: {
            main: '#3498db',
          },
        },
      },
      portalContainer
    )
  );
};
