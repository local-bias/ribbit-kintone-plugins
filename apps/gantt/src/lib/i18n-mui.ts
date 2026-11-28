import { createTheme, type Theme } from '@mui/material';
import { enUS, esES, jaJP, zhCN } from '@mui/material/locale';
import { withShadowDomMuiThemeOptions } from '@repo/ui';
import { LANGUAGE } from './global';

const getMUILang = () => {
  switch (LANGUAGE) {
    case 'en': {
      return enUS;
    }
    case 'zh': {
      return zhCN;
    }
    case 'es': {
      return esES;
    }
    case 'ja':
    default: {
      return jaJP;
    }
  }
};

/**
 * @param portalContainer Shadow Root の中で描画するときのポータルの出力先。
 *   省略すると（Shadow Root の外で描画する画面）、これまでどおり document.body に出力する。
 */
export const getMUITheme = (portalContainer?: HTMLElement): Theme => {
  // Shadow Root 用の設定（px のフォントサイズ）は、1つ目の引数に入れないと反映されない
  return createTheme(
    withShadowDomMuiThemeOptions(
      {
        palette: {
          primary: {
            main: '#3498db',
          },
        },
      },
      portalContainer
    ),
    getMUILang()
  );
};
