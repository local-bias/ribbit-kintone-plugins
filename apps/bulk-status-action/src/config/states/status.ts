import { currentAppIdAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { fetchStatusMeta } from '@/lib/kintone';

/**
 * 設定中のアプリのプロセス管理設定（運用環境に未反映の変更も含めて取得）
 */
export const previewStatusMetaAtom = atom(async (get) => {
  const app = get(currentAppIdAtom);
  return fetchStatusMeta({ app, preview: true });
});
