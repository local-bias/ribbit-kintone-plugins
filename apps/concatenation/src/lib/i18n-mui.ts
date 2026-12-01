import { createPluginMuiTheme } from '@repo/kintone-react';

export const getMUITheme = () => {
  return createPluginMuiTheme({
    palette: {
      primary: {
        main: '#3498db',
      },
    },
    components: {
      MuiAccordion: {
        styleOverrides: {
          root: {
            boxShadow: 'none',
            '&:before': {
              display: 'none',
            },
            '&.Mui-expanded': {
              margin: 'auto',
            },
            borderRadius: 0,
            border: '1px solid rgba(0, 0, 0, .125)',
          },
        },
      },
    },
  });
};
