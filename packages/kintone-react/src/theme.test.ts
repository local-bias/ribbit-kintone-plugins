import { enUS, esES, jaJP, zhCN, zhTW } from '@mui/material/locale';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPluginMuiTheme, getLoginUserLanguage, getMuiLocaleFromLoginUser } from './theme';

describe('theme locale helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('kintone 未定義時は undefined / jaJP にフォールバックする', () => {
    vi.stubGlobal('kintone', undefined);
    expect(getLoginUserLanguage()).toBeUndefined();
    expect(getMuiLocaleFromLoginUser()).toBe(jaJP);
  });

  it('ログインユーザーの言語に応じた MUI ロケールを返し、未対応言語は jaJP にフォールバックする', () => {
    const cases = [
      ['en', enUS],
      ['zh', zhCN],
      ['zh-TW', zhTW],
      ['es', esES],
      ['ja', jaJP],
      ['fr', jaJP],
    ] as const;

    for (const [lang, expected] of cases) {
      vi.stubGlobal('kintone', { getLoginUser: () => ({ language: lang }) });
      expect(getLoginUserLanguage()).toBe(lang);
      expect(getMuiLocaleFromLoginUser()).toBe(expected);
    }
  });

  it('createPluginMuiTheme がカスタムパレットを適用したテーマを生成する', () => {
    vi.stubGlobal('kintone', { getLoginUser: () => ({ language: 'en' }) });
    const theme = createPluginMuiTheme({ palette: { primary: { main: '#3498db' } } });
    expect(theme.palette.primary.main).toBe('#3498db');
  });
});
