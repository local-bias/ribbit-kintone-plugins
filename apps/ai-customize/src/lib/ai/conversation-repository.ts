import type { ModelMessage } from 'ai';
import { type AssetRecord, toAsset } from '@/lib/asset-mapper';
import type { TargetCoordinate } from '@/lib/asset-query';
import type { FetchRecords, UpdateRecord } from '@/lib/asset-repository';
import { formerConversationFields } from '@/lib/conversation-fields';
import { conversationFieldConflict } from '@/lib/field-mapping';
import type { PluginCommonConfig } from '@/schema/plugin-config';
import {
  conversationEnabled,
  createPublicationAudit,
  restoreConversation,
  serializeConversation,
} from './conversation';

export type SavedAsset = { assetId: string; revision: string };

export const createConversationRepository = (params: {
  common: PluginCommonConfig;
  target: TargetCoordinate;
  loginUserCode: string;
  fetchRecords: FetchRecords;
  updateRecord: UpdateRecord;
}) => {
  const { common, target, loginUserCode } = params;
  const field = common.conversationFieldCode;
  const app = { app: common.assetAppId, guestSpaceId: common.assetAppSpaceId || undefined };

  // ログの誤送信・別フィールドの破壊を防ぐ。コード本文は取得しない。
  const read = async ({ assetId, revision }: SavedAsset, previous: string[] = []) => {
    if (
      !/^[1-9]\d*$/.test(assetId) ||
      !/^\d+$/.test(revision) ||
      (!field && previous.length === 0) ||
      conversationFieldConflict(common)
    ) {
      throw new Error('Invalid conversation mapping');
    }
    const { records } = await params.fetchRecords({
      ...app,
      query: `$id = ${assetId} limit 1`,
      fields: [
        '$id',
        '$revision',
        common.targetAppIdFieldCode,
        common.targetSpaceIdFieldCode,
        common.ownerFieldCode,
        common.kindFieldCode,
        common.scopeFieldCode,
        ...(field ? [field] : []),
        ...previous,
      ],
    });
    const record = records[0] as AssetRecord | undefined;
    if (
      !record ||
      previous.some(
        (code) => record[code]?.type !== 'MULTI_LINE_TEXT' || record[code]?.value !== ''
      )
    ) {
      // 過去の保存先は別目的に転用された可能性もある。自動で上書きせず、公開を中止する。
      throw new Error('Former conversation field not empty or unavailable');
    }
    const value = field ? record[field]?.value : '';
    if ((field && record[field]?.type !== 'MULTI_LINE_TEXT') || typeof value !== 'string') {
      throw new Error('Conversation unavailable');
    }
    const result = toAsset(record, common);
    const scope = record[common.scopeFieldCode]?.value;
    if (
      !result.ok ||
      result.asset.id !== assetId ||
      result.asset.revision !== revision ||
      result.asset.targetAppId !== target.appId ||
      result.asset.targetSpaceId !== target.spaceId ||
      !scope ||
      (scope !== common.scopePrivateValue && scope !== common.scopePublicValue) ||
      common.scopePrivateValue === common.scopePublicValue ||
      (result.asset.scope === 'private' &&
        (!loginUserCode || result.asset.ownerCode !== loginUserCode))
    ) {
      throw new Error('Unverified conversation');
    }
    return { scope: result.asset.scope, value };
  };

  return {
    load: async (saved: SavedAsset) => {
      if (!conversationEnabled(common)) return [];
      const record = await read(saved);
      return record.scope === 'private' ? restoreConversation(record.value) : [];
    },
    save: async (saved: SavedAsset, messages: readonly ModelMessage[]) => {
      if (!conversationEnabled(common)) return;
      const { scope } = await read(saved);
      const value = await serializeConversation(messages, scope, common, loginUserCode);
      if (value === null) throw new Error('Conversation too large');
      await params.updateRecord({
        ...app,
        id: saved.assetId,
        revision: saved.revision,
        record: { [field]: { value } },
      });
    },
    // 公開範囲と同じrevisionで更新。保存をオフにした後も既存の本文を公開しない。
    publicationPatch: async (saved: SavedAsset) => {
      const previous = formerConversationFields(common);
      if (!field && !previous.length) return {};
      const { value } = await read(saved, previous);
      if (!value) return {};
      if (!common.savesConversation) throw new Error('Private conversation remains');
      return { [field]: { value: await createPublicationAudit(value, loginUserCode) } };
    },
  };
};

export type ConversationRepository = ReturnType<typeof createConversationRepository>;
