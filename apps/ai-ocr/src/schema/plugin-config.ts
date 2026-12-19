import { nanoid } from 'nanoid';
import { z } from 'zod';
import { DEFAULT_KINTONE_MODEL } from '@/lib/ai/kintone-settings';
import { PROVIDER_TYPES } from '@/lib/ai/providers';

export const ProviderTypeSchema = z.enum(PROVIDER_TYPES);
export type ProviderType = z.infer<typeof ProviderTypeSchema>;

export const ExecutionModeSchema = z.enum(['specified', 'auto']);
export type ExecutionMode = z.infer<typeof ExecutionModeSchema>;

export const PlacementSchema = z.enum(['header', 'space']);
export type Placement = z.infer<typeof PlacementSchema>;

export const OverwritePolicySchema = z.enum(['empty-only', 'overwrite']);
export type OverwritePolicy = z.infer<typeof OverwritePolicySchema>;

export const SubtablePolicySchema = z.enum(['replace', 'append']);
export type SubtablePolicy = z.infer<typeof SubtablePolicySchema>;

export const SpecifiedFieldMappingSchema = z.object({
  id: z.string(),
  fieldCode: z.string(),
  instruction: z.string(),
});
export type SpecifiedFieldMapping = z.infer<typeof SpecifiedFieldMappingSchema>;

export const SpecifiedSubtableColumnSchema = z.object({
  id: z.string(),
  fieldCode: z.string(),
  instruction: z.string(),
});
export type SpecifiedSubtableColumn = z.infer<typeof SpecifiedSubtableColumnSchema>;

export const SpecifiedSubtableMappingSchema = z.object({
  id: z.string(),
  tableCode: z.string(),
  instruction: z.string(),
  columns: z.array(SpecifiedSubtableColumnSchema),
});
export type SpecifiedSubtableMapping = z.infer<typeof SpecifiedSubtableMappingSchema>;

export const AutoMappingConfigSchema = z.object({
  includeSubtables: z.boolean(),
  excludedFieldCodes: z.array(z.string()),
});
export type AutoMappingConfig = z.infer<typeof AutoMappingConfigSchema>;

export const PluginCommonConfigV1Schema = z.object({
  memo: z.string(),
  providerType: ProviderTypeSchema,
  model: z.string(),
  kintoneModel: z.string(),
  baseUrl: z.string(),
  azureResourceName: z.string(),
  azureDeploymentName: z.string(),
  azureApiVersion: z.string(),
  registeredProxyEndpoint: z.string(),
  maxImageEdgePx: z.number().int().min(512).max(4096),
  additionalSystemPrompt: z.string(),
});

export const PluginConditionV1Schema = z.object({
  id: z.string(),
  memo: z.string(),
  buttonLabel: z.string(),
  executionMode: ExecutionModeSchema,
  specifiedFields: z.array(SpecifiedFieldMappingSchema),
  specifiedSubtables: z.array(SpecifiedSubtableMappingSchema),
  autoMapping: AutoMappingConfigSchema,
  enableOnCreateEdit: z.boolean(),
  createEditPlacement: PlacementSchema,
  createEditSpaceId: z.string(),
  autoAttachFieldCode: z.string(),
  enableOnDetail: z.boolean(),
  detailSourceFieldCode: z.string(),
  detailPlacement: PlacementSchema,
  detailSpaceId: z.string(),
  enableOnMobile: z.boolean(),
  requireConfirmation: z.boolean(),
  overwritePolicy: OverwritePolicySchema,
  subtablePolicy: SubtablePolicySchema,
  customPrompt: z.string(),
});

export const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  common: PluginCommonConfigV1Schema,
  conditions: z.array(PluginConditionV1Schema),
});

export const AnyPluginConfigSchema = z.discriminatedUnion('version', [PluginConfigV1Schema]);

export type AnyPluginConfig = z.infer<typeof AnyPluginConfigSchema>;
export type PluginConfig = z.infer<typeof PluginConfigV1Schema>;
export type PluginCommonConfig = PluginConfig['common'];
export type PluginCondition = PluginConfig['conditions'][number];

export const LatestPluginConditionSchema = PluginConditionV1Schema;

export const DEFAULT_MAX_IMAGE_EDGE_PX = 2048;

export const createCommonConfig = (): PluginCommonConfig => ({
  memo: '',
  providerType: 'openai',
  model: '',
  kintoneModel: DEFAULT_KINTONE_MODEL,
  baseUrl: '',
  azureResourceName: '',
  azureDeploymentName: '',
  azureApiVersion: '',
  registeredProxyEndpoint: '',
  maxImageEdgePx: DEFAULT_MAX_IMAGE_EDGE_PX,
  additionalSystemPrompt: '',
});

export const getNewSpecifiedField = (): SpecifiedFieldMapping => ({
  id: nanoid(),
  fieldCode: '',
  instruction: '',
});

export const getNewSpecifiedSubtableColumn = (): SpecifiedSubtableColumn => ({
  id: nanoid(),
  fieldCode: '',
  instruction: '',
});

export const getNewSpecifiedSubtable = (): SpecifiedSubtableMapping => ({
  id: nanoid(),
  tableCode: '',
  instruction: '',
  columns: [getNewSpecifiedSubtableColumn()],
});

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  memo: '',
  buttonLabel: '',
  executionMode: 'auto',
  specifiedFields: [getNewSpecifiedField()],
  specifiedSubtables: [],
  autoMapping: {
    includeSubtables: true,
    excludedFieldCodes: [],
  },
  enableOnCreateEdit: true,
  createEditPlacement: 'header',
  createEditSpaceId: '',
  autoAttachFieldCode: '',
  enableOnDetail: true,
  detailSourceFieldCode: '',
  detailPlacement: 'header',
  detailSpaceId: '',
  enableOnMobile: true,
  requireConfirmation: true,
  overwritePolicy: 'empty-only',
  subtablePolicy: 'replace',
  customPrompt: '',
});

export const createConfig = (): PluginConfig => ({
  version: 1,
  common: createCommonConfig(),
  conditions: [getNewCondition()],
});

export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  switch (config.version) {
    case 1:
      return config;
  }
};
