import { PLUGIN_ID } from './global';
import { buildPostBody, readSlackError, SLACK_POST_MESSAGE_API } from './slack';

/**
 * kintone のプラグイン用プロキシ経由で Slack へメッセージを投稿する。
 * Bot トークンはプロキシ設定に保存されたヘッダーとして kintone のサーバーで付与される。
 */
export const sendSlackMessage = async (channelId: string, message: string): Promise<void> => {
  const response = (await kintone.plugin.app.proxy(
    PLUGIN_ID,
    SLACK_POST_MESSAGE_API,
    'POST',
    { 'Content-Type': 'application/json; charset=utf-8' },
    buildPostBody(channelId, message)
  )) as [string, number, Record<string, string>];
  const [body, status] = response;
  const error = readSlackError(status, body);
  if (error) {
    throw new Error(`Slack API がエラーを返しました: ${error}`);
  }
};
