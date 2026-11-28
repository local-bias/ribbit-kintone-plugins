import type { Palette, ThemeOptions } from '@mui/material';

type TypographyInput = NonNullable<ThemeOptions['typography']>;
type TypographyOptions = Exclude<TypographyInput, (palette: Palette) => unknown>;

/**
 * MUI の createTypography は pxToRem を受け取るが、型定義には含まれていないため、型を広げて渡す。
 */
type TypographyOptionsWithPxToRem = TypographyOptions & { pxToRem: (px: number) => string };

const pxToRem = (px: number): string => `${px}px`;

/**
 * Shadow Root の中のフォントを受け継ぐ（desktop は kintone の画面と同じ、設定画面はウェブフォント）。
 * MUI の既定（Roboto, Helvetica, Arial）のままだと、周囲の文字とフォントが揃わない。
 */
const SHADOW_DOM_FONT_FAMILY = 'inherit';

const withShadowDomTypography = (typography: TypographyOptions): TypographyOptionsWithPxToRem => ({
  ...typography,
  fontFamily: typography.fontFamily ?? SHADOW_DOM_FONT_FAMILY,
  pxToRem,
});

const withPxToRem = (typography: TypographyInput | undefined): TypographyInput => {
  if (typeof typography === 'function') {
    return (palette: Palette): TypographyOptionsWithPxToRem =>
      withShadowDomTypography(typography(palette));
  }
  return withShadowDomTypography(typography ?? {});
};

type Components = NonNullable<ThemeOptions['components']>;

/**
 * Modal / Dialog / Popover / Menu / Popper / Tooltip / Autocomplete の出力先を変える。
 * 呼び出し側が container を明示していれば、そちらを優先する。
 */
const withPortalContainer = (
  components: Components | undefined,
  container: HTMLElement
): Components => ({
  ...components,
  MuiModal: {
    ...components?.MuiModal,
    defaultProps: { container, ...components?.MuiModal?.defaultProps },
  },
  MuiPopover: {
    ...components?.MuiPopover,
    defaultProps: { container, ...components?.MuiPopover?.defaultProps },
  },
  MuiPopper: {
    ...components?.MuiPopper,
    defaultProps: { container, ...components?.MuiPopper?.defaultProps },
  },
});

/**
 * MUI のテーマ設定に、Shadow Root の中で使うための設定を足して返す（元の options は変更しない）。
 *
 * - ポップアップ類の出力先を、Shadow Root 内のポータル用の要素にする
 *   （既定の document.body に出力すると、Shadow Root のスタイルが当たらない）
 * - フォントサイズを rem ではなく px で出力する（rem は外側の html の font-size に左右される）
 * - フォントを Shadow Root の中のフォントから受け継ぐ。options で fontFamily を指定していれば、そちらを優先する
 *
 * createTheme は2つ目以降の引数を、フォントサイズの計算が終わった後に重ねる。
 * そのため、この戻り値は createTheme の1つ目の引数に渡すこと（2つ目以降に渡すと rem のまま残る）。
 *
 * portalContainer が undefined（Shadow Root の外で描画している）なら、options をそのまま返す。
 */
export function withShadowDomMuiThemeOptions(
  options: ThemeOptions,
  portalContainer: HTMLElement | undefined
): ThemeOptions {
  if (!portalContainer) {
    return options;
  }
  return {
    ...options,
    typography: withPxToRem(options.typography),
    components: withPortalContainer(options.components, portalContainer),
  };
}
