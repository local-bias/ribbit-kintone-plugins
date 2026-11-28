import { createTheme, type Theme } from '@mui/material';
import { enUS, esES, jaJP, zhCN, zhTW } from '@mui/material/locale';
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
    case 'zh-TW': {
      return zhTW;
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

/**
 * 一覧（desktop）の MUI テーマ。Shadow Root 用の設定だけを足し、配色や文言はこれまでどおり MUI の既定のままにする。
 *
 * @param portalContainer Shadow Root 内のポータルの出力先。省略すると document.body に出力する。
 */
export const getDesktopMUITheme = (portalContainer?: HTMLElement): Theme =>
  createTheme(withShadowDomMuiThemeOptions({}, portalContainer));
