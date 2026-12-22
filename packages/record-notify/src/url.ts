/**
 * レコード詳細画面の URL を組み立てる。
 */
export const buildRecordUrl = (params: {
  origin: string;
  appId: string | number;
  recordId: string | number;
  guestSpaceId?: string | number | null;
}): string => {
  const origin = params.origin.replace(/\/+$/, '');
  const guest =
    params.guestSpaceId !== null &&
    params.guestSpaceId !== undefined &&
    `${params.guestSpaceId}` !== ''
      ? `guest/${params.guestSpaceId}/`
      : '';
  return `${origin}/k/${guest}${params.appId}/show#record=${params.recordId}`;
};
