import { getAppId, getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';

/** kintoneアプリに初期状態で存在するフィールドタイプ */
const DEFAULT_DEFINED_FIELDS: ReadonlySet<kintoneAPI.FieldPropertyType> = new Set([
  'RECORD_NUMBER',
  'UPDATED_TIME',
  'CREATOR',
  'CREATED_TIME',
  'CATEGORY',
  'MODIFIER',
  'STATUS',
]);

export const getUserDefinedFields = async (
  params: { preview?: boolean; guestSpaceId?: string } = {}
): Promise<kintoneAPI.FieldProperties> => {
  const app = getAppId();
  if (!app) {
    throw new Error('アプリのフィールド情報が取得できませんでした');
  }
  const { properties } = await getFormFields({
    app,
    preview: params.preview ?? false,
    guestSpaceId: params.guestSpaceId,
  });

  const userDefined: kintoneAPI.FieldProperties = {};
  for (const [code, property] of Object.entries(properties)) {
    if (!DEFAULT_DEFINED_FIELDS.has(property.type)) {
      userDefined[code] = property;
    }
  }
  return userDefined;
};
