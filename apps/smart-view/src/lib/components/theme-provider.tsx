import { createTheme, ThemeProvider as MUIThemeProvider } from '@mui/material';
import { usePortalContainer } from '@repo/shadow-dom';
import { withShadowDomMuiThemeOptions } from '@repo/ui';
import { type FC, type PropsWithChildren, useMemo } from 'react';

export { PluginThemeProvider as ThemeProvider } from '@repo/plugin/react';

/** 一覧（desktop）用。Shadow Root の中のポータル用の要素にポップアップを出力する */
export const DesktopThemeProvider: FC<PropsWithChildren> = ({ children }) => {
  const portalContainer = usePortalContainer();
  const theme = useMemo(
    () => createTheme(withShadowDomMuiThemeOptions({}, portalContainer)),
    [portalContainer]
  );
  return <MUIThemeProvider theme={theme}>{children}</MUIThemeProvider>;
};
