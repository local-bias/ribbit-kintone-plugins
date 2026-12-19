import { nanoid } from 'nanoid';
import { z } from 'zod';

/**
 * kintone.plugin.app.proxy / setProxyConfig がサポートする HTTP メソッド。
 */
export const PROXY_HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE'] as const;

export const ProxyHttpMethodSchema = z.enum(PROXY_HTTP_METHODS);
export type ProxyHttpMethod = z.infer<typeof ProxyHttpMethodSchema>;

/**
 * kintone.plugin.app.proxy.upload がサポートする HTTP メソッド。
 */
export const PROXY_UPLOAD_METHODS = ['POST', 'PUT'] as const;
export type ProxyUploadMethod = (typeof PROXY_UPLOAD_METHODS)[number];

// ─── V1 ────────────────────────────────

export const PluginConditionV1Schema = z.object({
  /** 条件ID（Jotai管理用・空文字不可） */
  id: z.string().trim().min(1, '条件IDは空にできません。'),
  /** プロファイル識別キー（window.ribbitSecretProxy.request で使用） */
  profileKey: z.string(),
  /** 条件メモ（用途・説明） */
  memo: z.string(),
  /** プロファイルの有効/無効 */
  enabled: z.boolean(),
  /** 許可するベースURL（https://、前方一致） */
  urlPrefix: z.string(),
  /** 許可するHTTPメソッド */
  methods: z.array(ProxyHttpMethodSchema),
  /** 登録済み秘匿ヘッダーのキー名一覧（実値は setProxyConfig に秘匿保存） */
  secretHeaderNames: z.array(z.string()),
  /** 登録済み秘匿パラメータのキー名一覧（実値は setProxyConfig に秘匿保存） */
  secretDataKeys: z.array(z.string()),
});

export type PluginConditionV1 = z.infer<typeof PluginConditionV1Schema>;

export const PluginConfigV1Schema = z
  .object({
    version: z.literal(1),
    conditions: z.array(PluginConditionV1Schema).min(1, '条件は1件以上必要です。'),
  })
  .superRefine((config, ctx) => {
    const seenIds = new Set<string>();
    for (let i = 0; i < config.conditions.length; i += 1) {
      const condition = config.conditions[i];
      if (!condition) {
        continue;
      }
      if (seenIds.has(condition.id)) {
        ctx.addIssue({
          code: 'custom',
          message: `条件ID "${condition.id}" が重複しています。`,
          path: ['conditions', i, 'id'],
        });
      }
      seenIds.add(condition.id);
    }
  });

export type PluginConfigV1 = z.infer<typeof PluginConfigV1Schema>;

// ─── 最新バージョン ─────────────────────────

export const LatestPluginConditionSchema = PluginConditionV1Schema;
export const LatestPluginConfigSchema = PluginConfigV1Schema;

export type PluginCondition = PluginConditionV1;
export type PluginConfig = PluginConfigV1;
export type AnyPluginConfig = PluginConfigV1;

export class PluginConfigValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PluginConfigValidationError';
  }
}

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  profileKey: '',
  memo: '',
  enabled: true,
  urlPrefix: '',
  methods: ['GET'],
  secretHeaderNames: [],
  secretDataKeys: [],
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  conditions: [getNewCondition()],
});

/**
 * 入力を厳格に検証し、最新スキーマのプラグイン設定へ変換する。
 * 不正な形式・空ID・重複ID・空の conditions 配列は例外を投げる。
 */
export const parsePluginConfig = (input: unknown): PluginConfig => {
  const parsed = LatestPluginConfigSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const detail = firstIssue?.message ?? 'プラグイン設定の形式が不正です。';
    throw new PluginConfigValidationError(detail);
  }
  return parsed.data;
};

/**
 * インポートされた JSON を厳格検証し、既存設定との ID 衝突や重複を防ぐため
 * 全条件の ID を新規発行して返す。
 */
export const parseImportedPluginConfig = (input: unknown): PluginConfig => {
  const validated = parsePluginConfig(input);
  return {
    ...validated,
    conditions: validated.conditions.map((condition) => ({
      ...condition,
      id: nanoid(),
    })),
  };
};

/**
 * 過去バージョンの設定を最新スキーマへマイグレーションする。
 * 不正な設定を黙って初期設定へ変換すると保存時に既存シークレットを全削除する危険があるため、
 * スキーマ違反時は例外を投げ、呼び出し元（復元エラーハンドリング等）で明示的に扱う。
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  return parsePluginConfig(config);
};
