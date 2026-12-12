import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { z } from 'zod';
import { FieldBindingSchema, SubtablePaginationSchema } from '@/schema/report-template';
import type { AnalyzedPdf } from './pdf-analyzer';

/**
 * AIプロンプトへ渡すための、kintoneフォームフィールドの軽量サマリー。
 */
export type KintoneFieldSummary = {
  code: string;
  label: string;
  type: string;
  subtableColumns?: Array<{
    code: string;
    label: string;
    type: string;
  }>;
  /** REFERENCE_TABLE の参照先アプリID */
  relatedAppId?: string;
  /** REFERENCE_TABLE の参照先フィールド取得失敗時のエラーメッセージ */
  referenceTableError?: string;
};

const MAPPABLE_FIELD_TYPES = new Set([
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
  'NUMBER',
  'CALC',
  'RADIO_BUTTON',
  'CHECK_BOX',
  'MULTI_SELECT',
  'DROP_DOWN',
  'DATE',
  'TIME',
  'DATETIME',
  'LINK',
  'USER_SELECT',
  'ORGANIZATION_SELECT',
  'GROUP_SELECT',
  'RECORD_NUMBER',
  'CREATOR',
  'CREATED_TIME',
  'MODIFIER',
  'UPDATED_TIME',
  'FILE',
  'STATUS',
]);

export const summarizeKintoneFields = (
  properties: Record<string, kintoneAPI.FieldProperty> | readonly kintoneAPI.FieldProperty[],
  relatedAppPropertiesMap?: ReadonlyMap<
    string,
    { properties?: Record<string, kintoneAPI.FieldProperty>; error?: string }
  >
): KintoneFieldSummary[] => {
  const result: KintoneFieldSummary[] = [];
  const items = Array.isArray(properties) ? properties : Object.values(properties);

  for (const prop of items) {
    if (prop.type === 'SUBTABLE') {
      const columns: Array<{ code: string; label: string; type: string }> = [];
      const subFields =
        'fields' in prop && prop.fields
          ? (Object.values(prop.fields) as kintoneAPI.FieldProperty[])
          : [];
      for (const col of subFields) {
        if (MAPPABLE_FIELD_TYPES.has(col.type)) {
          columns.push({
            code: col.code,
            label: 'label' in col && typeof col.label === 'string' ? col.label : col.code,
            type: col.type,
          });
        }
      }
      if (columns.length > 0) {
        result.push({
          code: prop.code,
          label: 'label' in prop && typeof prop.label === 'string' ? prop.label : prop.code,
          type: 'SUBTABLE',
          subtableColumns: columns,
        });
      }
      continue;
    }

    if (prop.type === 'REFERENCE_TABLE' && 'referenceTable' in prop && prop.referenceTable) {
      const rt = prop.referenceTable;
      const relatedAppId = String(rt.relatedApp?.app ?? '').trim();
      const displayFields = Array.isArray(rt.displayFields) ? rt.displayFields : [];
      const resolved = relatedAppPropertiesMap?.get(relatedAppId);
      const columns: Array<{ code: string; label: string; type: string }> = [];

      if (resolved?.properties) {
        for (const fieldCode of displayFields) {
          const targetProp = resolved.properties[fieldCode];
          if (targetProp && MAPPABLE_FIELD_TYPES.has(targetProp.type)) {
            columns.push({
              code: targetProp.code,
              label:
                'label' in targetProp && typeof targetProp.label === 'string'
                  ? targetProp.label
                  : targetProp.code,
              type: targetProp.type,
            });
          }
        }
      } else {
        // 参照先フィールド定義が未取得の場合もコード一覧はフォールバック保持する
        for (const fieldCode of displayFields) {
          columns.push({
            code: fieldCode,
            label: fieldCode,
            type: 'SINGLE_LINE_TEXT',
          });
        }
      }

      if (columns.length > 0 || resolved?.error) {
        result.push({
          code: prop.code,
          label: 'label' in prop && typeof prop.label === 'string' ? prop.label : prop.code,
          type: 'REFERENCE_TABLE',
          relatedAppId,
          subtableColumns: columns,
          referenceTableError: resolved?.error,
        });
      }
      continue;
    }

    if (MAPPABLE_FIELD_TYPES.has(prop.type)) {
      result.push({
        code: prop.code,
        label: 'label' in prop && typeof prop.label === 'string' ? prop.label : prop.code,
        type: prop.type,
      });
    }
  }

  return result;
};

// ─── AIマッピング提案スキーマ ────────────────────────

export const AiMappingSuggestionItemSchema = z.object({
  id: z.string().min(1),
  schemaName: z.string().min(1),
  label: z.string().default(''),
  schemaType: z.enum(['text', 'image']).default('text'),
  pageIndex: z.number().int().min(0).default(0),
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  width: z.number().positive(),
  height: z.number().positive(),
  fontSize: z.number().positive().max(72).default(10),
  alignment: z.enum(['left', 'center', 'right']).default('left'),
  binding: FieldBindingSchema,
  confidence: z.enum(['high', 'medium', 'low']).default('medium'),
  reason: z.string().default(''),
});
export type AiMappingSuggestionItem = z.infer<typeof AiMappingSuggestionItemSchema>;

export const AiMappingResponseSchema = z.object({
  summary: z.string().default(''),
  suggestions: z.array(AiMappingSuggestionItemSchema).default([]),
  subtablePaginationSuggestion: SubtablePaginationSchema.nullable().optional(),
});
export type AiMappingResponse = z.infer<typeof AiMappingResponseSchema>;

export type AiMappingRequest = {
  /** 解析済みのベースPDF情報（白紙ベースの場合は null） */
  analyzedPdf: AnalyzedPdf | null;
  /** 白紙ベース時のページ寸法(mm) */
  blankPageSize: { widthMm: number; heightMm: number };
  /** 対象kintoneアプリのフィールド一覧 */
  fields: KintoneFieldSummary[];
  /** ユーザーからの補足指示（任意） */
  userInstruction: string;
  /** 中断シグナル */
  signal?: AbortSignal;
};

/**
 * AIマッピングプロバイダーの統一インターフェース。
 * 現在は Vercel AI SDK (kintone proxy経由) と将来の kintone JavaScript AI API 実装を切り替えて利用する。
 */
export interface AiMappingProvider {
  readonly id: string;
  readonly supportsVision: boolean;
  suggestMappings(request: AiMappingRequest): Promise<AiMappingResponse>;
}
