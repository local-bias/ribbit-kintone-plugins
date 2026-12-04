import { z } from 'zod';

/**
 * 出力画像フォーマット一覧。
 * PNG / JPEG に加え、次世代画像フォーマット（WebP / AVIF）をサポートする。
 */
export const IMAGE_FORMAT_LIST = ['png', 'webp', 'avif', 'jpeg'] as const;

export const ImageFormatSchema = z.enum(IMAGE_FORMAT_LIST);

export type ImageFormat = z.infer<typeof ImageFormatSchema>;

/** 署名画像の背景モード */
export const BACKGROUND_MODE_LIST = ['white', 'transparent'] as const;

export const BackgroundModeSchema = z.enum(BACKGROUND_MODE_LIST);

export type BackgroundMode = z.infer<typeof BackgroundModeSchema>;

/** 添付ファイルフィールドへの保存モード */
export const SAVE_MODE_LIST = ['append', 'replace'] as const;

export const SaveModeSchema = z.enum(SAVE_MODE_LIST);

export type SaveMode = z.infer<typeof SaveModeSchema>;

/** プラグインを有効にする画面種別 */
export const TARGET_EVENT_LIST = ['create', 'edit', 'detail'] as const;

export const TargetEventSchema = z.enum(TARGET_EVENT_LIST);

export type TargetEvent = z.infer<typeof TargetEventSchema>;
