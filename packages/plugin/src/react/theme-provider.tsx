import { ThemeProvider as MUIThemeProvider } from '@mui/material';
import { usePortalContainer } from '@repo/shadow-dom';
import { type ReactNode, useMemo } from 'react';
import { getMUITheme } from '../mui-theme';

/**
 * 本プラグイン群共通のブランドテーマ(MUI)を適用するProviderです。
 * ログインユーザーの言語に応じたロケールが反映されます。
 * Shadow Root の中で使う場合は、自動的にポータル出力先と px フォントサイズ設定を適用します。
 */
export function PluginThemeProvider({ children }: { children: ReactNode }) {
  const portalContainer = usePortalContainer();
  const theme = useMemo(() => getMUITheme(portalContainer), [portalContainer]);
  return <MUIThemeProvider theme={theme}>{children}</MUIThemeProvider>;
}
