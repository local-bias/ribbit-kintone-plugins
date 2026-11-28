import { createTheme } from '@mui/material';
import { describe, expect, it } from 'vitest';
import { withShadowDomMuiThemeOptions } from './mui-theme';

/**
 * DOM のない環境で動かすため、出力先の要素はダミーで代用する。
 * MUI の deepmerge はプレーンオブジェクトを複製するため、HTMLElement と同じくクラスのインスタンスにする。
 */
class FakeElement {}
const createFakeElement = (): HTMLElement => new FakeElement() as unknown as HTMLElement;
const portalContainer = createFakeElement();

describe('withShadowDomMuiThemeOptions', () => {
  it('出力先がなければ options をそのまま返す', () => {
    const options = { palette: { primary: { main: '#3498db' } } };

    expect(withShadowDomMuiThemeOptions(options, undefined)).toBe(options);
  });

  it('createTheme の1つ目の引数に渡すと、フォントサイズが px になる', () => {
    const theme = createTheme(withShadowDomMuiThemeOptions({}, portalContainer));

    expect(theme.typography.body1.fontSize).toBe('16px');
    expect(theme.typography.button.fontSize).toBe('14px');
    expect(theme.typography.h6.fontSize).toBe('20px');
    expect(theme.typography.pxToRem(13)).toBe('13px');
  });

  it('フォントを Shadow Root の中のフォントから受け継ぐ', () => {
    const theme = createTheme(withShadowDomMuiThemeOptions({}, portalContainer));

    expect(theme.typography.fontFamily).toBe('inherit');
    expect(theme.typography.body1.fontFamily).toBe('inherit');
    expect(theme.typography.button.fontFamily).toBe('inherit');
  });

  it('fontFamily が指定されていれば、そちらを優先する', () => {
    const fromObject = createTheme(
      withShadowDomMuiThemeOptions({ typography: { fontFamily: 'serif' } }, portalContainer)
    );
    const fromFunction = createTheme(
      withShadowDomMuiThemeOptions({ typography: () => ({ fontFamily: 'serif' }) }, portalContainer)
    );

    expect(fromObject.typography.fontFamily).toBe('serif');
    expect(fromFunction.typography.fontFamily).toBe('serif');
  });

  it('typography が関数でも px になる', () => {
    const theme = createTheme(
      withShadowDomMuiThemeOptions({ typography: () => ({ fontSize: 14 }) }, portalContainer)
    );

    expect(theme.typography.body1.fontSize).toBe('16px');
  });

  it('Modal / Popover / Popper の出力先を指定した要素にする', () => {
    const theme = createTheme(withShadowDomMuiThemeOptions({}, portalContainer));

    expect(theme.components?.MuiModal?.defaultProps?.container).toBe(portalContainer);
    expect(theme.components?.MuiPopover?.defaultProps?.container).toBe(portalContainer);
    expect(theme.components?.MuiPopper?.defaultProps?.container).toBe(portalContainer);
  });

  it('既存の components の設定を残し、明示された container を上書きしない', () => {
    const explicit = createFakeElement();
    const options = withShadowDomMuiThemeOptions(
      {
        components: {
          MuiButton: { defaultProps: { disableRipple: true } },
          MuiPopover: { defaultProps: { container: explicit, elevation: 2 } },
        },
      },
      portalContainer
    );

    expect(options.components?.MuiButton?.defaultProps?.disableRipple).toBe(true);
    expect(options.components?.MuiPopover?.defaultProps?.container).toBe(explicit);
    expect(options.components?.MuiPopover?.defaultProps?.elevation).toBe(2);
  });

  it('元の options を変更しない', () => {
    const options = { components: { MuiModal: { defaultProps: {} } } };

    withShadowDomMuiThemeOptions(options, portalContainer);

    expect(options).toEqual({ components: { MuiModal: { defaultProps: {} } } });
  });
});
