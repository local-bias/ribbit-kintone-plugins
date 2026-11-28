import { ThemeProvider as MUIThemeProvider } from '@mui/material';
import { usePortalContainer } from '@repo/shadow-dom';
import { type FC, type PropsWithChildren, useMemo } from 'react';
import { getMUITheme } from '../lib/i18n-mui';

export const ThemeProvider: FC<PropsWithChildren> = ({ children }) => {
  // Shadow Root の中ではポータル用の要素、外（設定画面）では undefined になる
  const portalContainer = usePortalContainer();
  const theme = useMemo(() => getMUITheme(portalContainer), [portalContainer]);
  return <MUIThemeProvider theme={theme}>{children}</MUIThemeProvider>;
};
