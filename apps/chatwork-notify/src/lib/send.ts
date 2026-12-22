import { buildFormBody, buildMessageUrl } from './chatwork';
import { PLUGIN_ID } from './global';

/**
 * kintone のプラグイン用プロキシ経由で Chatwork へメッセージを送る。
 * API トークンはプロキシ設定に保存されたヘッダーとして kintone のサーバーで付与される。
 */
export const sendChatworkMessage = async (roomId: string, message: string): Promise<void> => {
  const response = (await kintone.plugin.app.proxy(
    PLUGIN_ID,
    buildMessageUrl(roomId),
    'POST',
    { 'Content-Type': 'application/x-www-form-urlencoded' },
    buildFormBody(message)
  )) as [string, number, Record<string, string>];
  const [body, status] = response;
  if (status < 200 || status >= 300) {
    let detail = '';
    try {
      const parsed = JSON.parse(body) as { errors?: string[] };
      detail = parsed.errors?.join(' / ') ?? '';
    } catch {
      detail = body.slice(0, 200);
    }
    throw new Error(`Chatwork API が ${status} を返しました${detail ? `: ${detail}` : ''}`);
  }
};
