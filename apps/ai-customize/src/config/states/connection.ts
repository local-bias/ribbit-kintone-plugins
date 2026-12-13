import { getFormFields, getRecords } from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';
import { FIELD_MAPPINGS, validateMappings } from '@/lib/field-mapping';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { PluginCommonConfig } from '@/schema/plugin-config';
import { commonForSaveAtom } from './plugin';

export const mappingError = (error: NonNullable<ReturnType<typeof validateMappings>>) =>
  t(
    `config.check.${error.reason}`,
    t(`config.fields.${error.mapping.name}.label` as Parameters<typeof t>[0]),
    error.mapping.types.join(' / ')
  );

const checkApp = async (common: PluginCommonConfig) => {
  if (!/^\d+$/.test(common.assetAppId)) return t('config.fields.selectAppFirst');
  if (common.assetAppSpaceId !== (GUEST_SPACE_ID ?? '')) return t('config.assetApp.guestWarning');
  const app = {
    app: common.assetAppId,
    guestSpaceId: common.assetAppSpaceId || undefined,
    debug: false,
  };
  try {
    const { properties } = await getFormFields({ ...app, preview: false });
    const issue = validateMappings(common, Object.values(properties));
    if (issue) return mappingError(issue);
    const fields = FIELD_MAPPINGS.map(({ key }) => common[key]).filter(Boolean);
    const { records } = await getRecords({ ...app, fields, query: 'limit 1' });
    const first = records[0];
    if (first && fields.some((code) => !Object.hasOwn(first, code)))
      return t('config.check.access');
    return null;
  } catch {
    return t('config.check.access');
  }
};

const resultAtom = atom<{ common: PluginCommonConfig; error?: string | null } | null>(null);
export const checkResultAtom = atom((get) => {
  const result = get(resultAtom);
  return result?.common === get(commonForSaveAtom) ? result : null;
});
export const checkAppAtom = atom(null, async (get, set) => {
  const common = get(commonForSaveAtom);
  set(resultAtom, { common });
  const error = await checkApp(common);
  if (common === get(commonForSaveAtom)) set(resultAtom, { common, error });
});
