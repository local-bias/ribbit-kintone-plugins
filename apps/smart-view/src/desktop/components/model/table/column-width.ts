/**
 * 過去のバグにより負の値やInfinity等が保存されている場合があるため、不正な値は0として扱う。
 * 0の列は幅未指定として`1fr`(余白を分け合う)になる。
 */
export const toSafeWidth = (width: number): number =>
  Number.isFinite(width) ? Math.max(width, 0) : 0;

/** グリッドの列幅(px指定 / `1fr`)と同じ基準で、列幅が指定されているかを判定する */
export const hasCustomWidth = (width: number): boolean => toSafeWidth(width) > 0;
