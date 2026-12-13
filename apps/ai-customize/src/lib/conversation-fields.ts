import type { PluginCommonConfig } from '@/schema/plugin-config';

const prefix = (common: PluginCommonConfig) =>
  `${common.assetAppSpaceId || '0'}:${common.assetAppId}:`;

/** インポート・初期化で過去の保存先を見失わないよう、保存済みの設定からのみ引き継ぐ。 */
export const withConversationFields = (
  saved: PluginCommonConfig,
  next: PluginCommonConfig
): PluginCommonConfig => {
  const history = new Set(saved.conversationFields);
  for (const common of [saved, next]) {
    if (common.assetAppId && common.savesConversation && common.conversationFieldCode) {
      history.add(prefix(common) + common.conversationFieldCode);
    }
  }
  return { ...next, conversationFields: [...history] };
};

export const formerConversationFields = (common: PluginCommonConfig) => {
  const key = prefix(common);
  return common.conversationFields
    .filter((value) => value.startsWith(key))
    .map((value) => value.slice(key.length))
    .filter((code) => code && code !== common.conversationFieldCode);
};
