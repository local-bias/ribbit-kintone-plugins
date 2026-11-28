import { ThemeProvider as MUIThemeProvider } from '@mui/material';
import { usePortalContainer } from '@repo/shadow-dom';
import { type FC, type PropsWithChildren, useMemo } from 'react';
import { getDesktopMUITheme, getMUITheme } from '@/lib/i18n-mui';

export const ThemeProvider: FC<PropsWithChildren> = ({ children }) => {
  // Shadow Root の中ではポータル用の要素、外では undefined になる
  const portalContainer = usePortalContainer();
  const theme = useMemo(() => getMUITheme(portalContainer), [portalContainer]);
  return <MUIThemeProvider theme={theme}>{children}</MUIThemeProvider>;
};

/** 一覧（desktop）用。Shadow Root の中のポータル用の要素にポップアップを出力する */
export const DesktopThemeProvider: FC<PropsWithChildren> = ({ children }) => {
  const portalContainer = usePortalContainer();
  const theme = useMemo(() => getDesktopMUITheme(portalContainer), [portalContainer]);
  return <MUIThemeProvider theme={theme}>{children}</MUIThemeProvider>;
};
