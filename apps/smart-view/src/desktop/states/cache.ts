import { atom } from '@repo/jotai';

/**
 * trueの場合、レコードキャッシュの再検証に失敗し、表示中の内容の鮮度が
 * 保証できなくなったことを示す。一覧の再読み込みごとにfalseへリセットされる。
 */
export const cacheStaleAtom = atom(false);
