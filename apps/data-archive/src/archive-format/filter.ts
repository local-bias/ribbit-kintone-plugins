import { z } from 'zod';
import { fallbackEnum } from './open-enum';

export const RelationFilterScalarSchema = z.union([z.string(), z.number(), z.boolean()]);
export type RelationFilterScalar = z.infer<typeof RelationFilterScalarSchema>;

const COMPARISON_OPS = ['eq', 'neq', 'lt', 'lte', 'gt', 'gte', 'contains', 'not_contains'] as const;
const LIST_OPS = ['in', 'not_in'] as const;
const EMPTINESS_OPS = ['is_empty', 'is_not_empty'] as const;
const LOGICAL_OPS = ['and', 'or'] as const;
const NEGATION_OPS = ['not'] as const;

export const RELATION_FILTER_OPS = [
  ...LOGICAL_OPS,
  ...NEGATION_OPS,
  ...COMPARISON_OPS,
  ...LIST_OPS,
  ...EMPTINESS_OPS,
] as const;
const KNOWN_FILTER_OPS = new Set<string>(RELATION_FILTER_OPS);

type RelationFilterLeaf =
  | {
      op: (typeof COMPARISON_OPS)[number];
      fieldCode: string;
      subtableCode?: string;
      value: RelationFilterScalar;
    }
  | {
      op: (typeof LIST_OPS)[number];
      fieldCode: string;
      subtableCode?: string;
      value: RelationFilterScalar[];
    }
  | {
      op: (typeof EMPTINESS_OPS)[number];
      fieldCode: string;
      subtableCode?: string;
    };

export type RelationFilterExpr =
  | { op: (typeof LOGICAL_OPS)[number]; conditions: RelationFilterExpr[] }
  | { op: (typeof NEGATION_OPS)[number]; condition: RelationFilterExpr }
  | RelationFilterLeaf;

export type UnsupportedRelationFilterNode = { op: '$unsupported'; sourceOp: string };

export type ParsedRelationFilterExpr =
  | { op: (typeof LOGICAL_OPS)[number]; conditions: ParsedRelationFilterExpr[] }
  | { op: (typeof NEGATION_OPS)[number]; condition: ParsedRelationFilterExpr }
  | RelationFilterLeaf
  | UnsupportedRelationFilterNode;

export const RelationFilterExprSchema: z.ZodType<ParsedRelationFilterExpr> = z.lazy(() =>
  z.union([
    z.looseObject({
      op: z.enum(LOGICAL_OPS),
      conditions: z.array(RelationFilterExprSchema),
    }),
    z.looseObject({
      op: z.literal('not'),
      condition: RelationFilterExprSchema,
    }),
    z.looseObject({
      op: z.enum(COMPARISON_OPS),
      fieldCode: z.string().min(1),
      subtableCode: z.string().min(1).optional(),
      value: RelationFilterScalarSchema,
    }),
    z.looseObject({
      op: z.enum(LIST_OPS),
      fieldCode: z.string().min(1),
      subtableCode: z.string().min(1).optional(),
      value: z.array(RelationFilterScalarSchema),
    }),
    z.looseObject({
      op: z.enum(EMPTINESS_OPS),
      fieldCode: z.string().min(1),
      subtableCode: z.string().min(1).optional(),
    }),
    z
      .looseObject({
        op: z
          .string()
          .min(1)
          .refine((op) => !KNOWN_FILTER_OPS.has(op), {
            message: 'Known filter operator has an invalid shape.',
          }),
      })
      .transform(
        (node): UnsupportedRelationFilterNode => ({ op: '$unsupported', sourceOp: node.op })
      ),
  ])
);

export const findUnsupportedFilterOps = (
  expr: ParsedRelationFilterExpr | null | undefined
): string[] => {
  if (!expr) return [];
  if (expr.op === '$unsupported') return [expr.sourceOp];
  if (expr.op === 'and' || expr.op === 'or') {
    return expr.conditions.flatMap((cond) => findUnsupportedFilterOps(cond));
  }
  if (expr.op === 'not') {
    return findUnsupportedFilterOps(expr.condition);
  }
  return [];
};

export const RelationSortClauseSchema = z.looseObject({
  fieldCode: z.string().min(1),
  direction: fallbackEnum(['asc', 'desc'], 'asc'),
});
export type RelationSortClause = z.infer<typeof RelationSortClauseSchema>;

export const SourceQueryMetaSchema = z.looseObject({
  dialect: z.string().min(1),
  expression: z.string(),
});
export type SourceQueryMeta = z.infer<typeof SourceQueryMetaSchema>;

export const SourceFilterMetaSchema = SourceQueryMetaSchema.extend({
  evaluable: z.boolean(),
  unsupportedReason: z.string().optional(),
});
export type SourceFilterMeta = z.infer<typeof SourceFilterMetaSchema>;
