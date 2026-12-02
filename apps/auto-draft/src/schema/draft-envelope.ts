import { z } from 'zod';

export const DRAFT_ENVELOPE_VERSION = 1 as const;

export const DraftModeSchema = z.enum(['create', 'edit']);
export type DraftMode = z.infer<typeof DraftModeSchema>;

export const DraftFieldEntrySchema = z.object({
  type: z.string().min(1),
  value: z.unknown(),
});
export type DraftFieldEntry = z.infer<typeof DraftFieldEntrySchema>;

export const DraftSubtableRowSchema = z.object({
  id: z.string().optional(),
  value: z.record(z.string(), DraftFieldEntrySchema),
});
export type DraftSubtableRow = z.infer<typeof DraftSubtableRowSchema>;

/**
 * IndexedDB に保存する下書きデータのエンベロープスキーマ。
 * 読み込み時に必ず safeParse を行い、破損やバージョン不一致を安全に除外する。
 */
export const DraftEnvelopeV1Schema = z.object({
  version: z.literal(DRAFT_ENVELOPE_VERSION),
  /** IndexedDB のキーそのもの */
  key: z.string().min(1),
  /** アプリ ID */
  appId: z.string().min(1),
  /** ゲストスペース ID（通常スペースは空文字） */
  guestSpaceId: z.string(),
  /** ログインユーザーの code（別ユーザーとの下書き混在を防止） */
  userCode: z.string().min(1),
  /** 作成画面か編集画面か */
  mode: DraftModeSchema,
  /** 対象スロット識別子（'new' / 'reuse' / 'reuse-<id>' / '<recordId>'） */
  targetKey: z.string().min(1),
  /** 編集画面時のレコード ID（新規作成時は null） */
  recordId: z.string().nullable(),
  /** 編集開始時の $revision（先行更新の競合検知用、新規作成時は null） */
  baseRevision: z.string().nullable(),
  /** 最終保存時刻（エポックミリ秒） */
  savedAt: z.number().int().nonnegative(),
  /** 未変更時の書き込み抑止用スナップショットハッシュ */
  snapshotHash: z.string().min(1),
  /** 下書き一覧で識別しやすいプレビューテキスト（除外対象フィールドは含めない） */
  titlePreview: z.string(),
  /** 画面を開いた初期状態から変更されたフィールドコード一覧 */
  changedFieldCodes: z.array(z.string()),
  /** 復元対象フィールドの値マップ */
  fields: z.record(z.string(), DraftFieldEntrySchema),
});

export type DraftEnvelope = z.infer<typeof DraftEnvelopeV1Schema>;
