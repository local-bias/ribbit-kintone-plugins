import { nanoid } from 'nanoid';
import { z } from 'zod';

// ─── V1 ────────────────────────────────

/**
 * 読み取った値の使い方。
 * - input: 作成・編集画面でフィールドに入力する
 * - search: 一覧画面で、読み取った値が一致するレコードを探して開く
 */
export const ScanModeSchema = z.enum(['input', 'search']);
export type ScanMode = z.infer<typeof ScanModeSchema>;

/** 読み取るコードの種類 */
export const CodeKindSchema = z.enum(['all', 'qr', 'barcode']);
export type CodeKind = z.infer<typeof CodeKindSchema>;

export const InputTargetSchema = z.object({
  id: z.string(),
  /** 入力先のフィールドコード */
  fieldCode: z.string(),
});
export type InputTarget = z.infer<typeof InputTargetSchema>;

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用） */
  id: z.string(),
  /** 条件メモ */
  memo: z.string(),
  /** 読み取った値の使い方 */
  mode: ScanModeSchema,
  /** ボタンの表示名（空なら既定の名前） */
  buttonLabel: z.string(),
  /** 読み取るコードの種類 */
  codeKind: CodeKindSchema,
  /** カメラが使えないときなどに、値を手で入力できるようにするか（USB のバーコードリーダーにも使える） */
  allowManualInput: z.boolean(),
  /** input: ボタンを置くスペースフィールドの要素ID（空なら画面のヘッダーか右下） */
  spaceId: z.string(),
  /** input: 入力先のフィールド。区切り文字があれば、分けた順にそれぞれへ入れる */
  targets: z.array(InputTargetSchema),
  /** input: 読み取った値を分ける区切り文字（空なら分けない）。\t でタブ、\n で改行 */
  separator: z.string(),
  /** search: 読み取った値と一致を調べるフィールド */
  searchFieldCode: z.string(),
  /** search: 見つからなかったとき、値を入れた新しいレコードの作成画面を開けるようにするか */
  createWhenNotFound: z.boolean(),
});

export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema),
});

export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── 最新バージョン ─────────────────────────

export const LatestPluginConditionSchema = PluginConditionV1Schema;
export const LatestPluginConfigSchema = PluginConfigV1Schema;

export type PluginCondition = PluginConditionV1;
export type PluginConfig = PluginConfigV1;
export type AnyPluginConfig = PluginConfigV1;

export const getNewInputTarget = (): InputTarget => ({ id: nanoid(), fieldCode: '' });

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  memo: '',
  mode: 'input',
  buttonLabel: '',
  codeKind: 'all',
  allowManualInput: true,
  spaceId: '',
  targets: [getNewInputTarget()],
  separator: '',
  searchFieldCode: '',
  createWhenNotFound: true,
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  conditions: [getNewCondition()],
});

/**
 * 過去バージョンの設定を最新スキーマへマイグレーションする。
 * 欠けている項目は既定値で埋める。
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(config);
  if (parsed.success) {
    return parsed.data;
  }
  const raw = config as { conditions?: unknown };
  if (Array.isArray(raw?.conditions)) {
    const conditions = raw.conditions.flatMap((condition) => {
      const merged = LatestPluginConditionSchema.safeParse({
        ...getNewCondition(),
        ...(typeof condition === 'object' && condition !== null ? condition : {}),
      });
      return merged.success ? [merged.data] : [];
    });
    if (conditions.length > 0) {
      return { version: 1, conditions };
    }
  }
  return createConfig();
};
