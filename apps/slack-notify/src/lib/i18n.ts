import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.common.section.basic': '共通設定',
    'config.common.description.memo': '共通設定を識別するためのメモを入力できます。',
    'config.common.memo.label': '共通設定メモ',
    'config.common.section.token': 'Slack の Bot トークン',
    'config.common.description.token':
      'Slack アプリを作成し、Bot Token Scopes に chat:write を付けてワークスペースにインストールしたときの Bot User OAuth Token（xoxb- から始まる）を入力します。トークンは kintone のプラグイン用プロキシ設定に保存され、アプリの利用者の画面には送られません。変更しない場合は空欄のまま保存できます。',
    'config.common.token.label': 'Bot トークン',
    'config.common.token.registered': '登録済みです。変更する場合だけ入力してください。',
    'config.common.token.missing': 'まだ登録されていません。',
    'config.form.section.basic': '基本設定',
    'config.form.description.memo': 'この通知条件を識別するためのメモを入力できます。',
    'config.condition.memo.label': '条件メモ',
    'config.form.section.channel': '通知先',
    'config.form.description.channel':
      '通知するチャンネルの ID を入力します。チャンネル名を右クリック→「チャンネル詳細を表示」の一番下に表示される C から始まる英数字です。Slack アプリをそのチャンネルに追加しておく必要があります。',
    'config.condition.channelId.label': 'チャンネル ID',
    'config.condition.channelId.error': 'C から始まるチャンネル ID を入力してください',
    'config.condition.mentionChannel.label': 'チャンネルの全員にメンションする（@channel）',
    'config.condition.mentionUserIds.label': 'メンションするユーザー ID（カンマ区切り）',
    'config.condition.mentionUserIds.helper':
      'Slack のプロフィールの「︙」→「メンバー ID をコピー」で取得できる U から始まる英数字です。',
    'config.save.tokenRequired':
      'Slack の Bot トークンが登録されていません。共通設定で Bot トークンを入力してから保存してください。',
    'config.save.invalidToken': 'Bot トークンは xoxb- から始まるものを入力してください。',
    'config.save.invalidChannel': 'チャンネル ID の形が正しくない通知条件があります: {0}',
    'config.save.proxyFailed': 'Bot トークンの保存に失敗しました。もう一度お試しください。',
    'desktop.trigger.create': 'レコードが追加されました',
    'desktop.trigger.edit': 'レコードが更新されました',
    'desktop.trigger.status': 'ステータスが変更されました',
    'desktop.error.send':
      'Slack への通知を送れませんでした。保存（またはステータスの変更）は完了しています。',
  },
  en: {
    'config.common.section.basic': 'Common Settings',
    'config.common.description.memo': 'Enter an optional memo to identify the common settings.',
    'config.common.memo.label': 'Common settings memo',
    'config.common.section.token': 'Slack bot token',
    'config.common.description.token':
      'Create a Slack app, add the chat:write bot scope, install it to your workspace, and enter the Bot User OAuth Token (starts with xoxb-). It is stored in the kintone plugin proxy settings and is never sent to app users. Leave blank to keep the current token.',
    'config.common.token.label': 'Bot token',
    'config.common.token.registered': 'A token is registered. Enter one only to change it.',
    'config.common.token.missing': 'No token is registered yet.',
    'config.form.section.basic': 'Basic Settings',
    'config.form.description.memo': 'Enter an optional memo to identify this notification.',
    'config.condition.memo.label': 'Condition memo',
    'config.form.section.channel': 'Destination',
    'config.form.description.channel':
      'Enter the channel ID: the code starting with C shown at the bottom of the channel details. The Slack app must be added to the channel.',
    'config.condition.channelId.label': 'Channel ID',
    'config.condition.channelId.error': 'Enter a channel ID starting with C',
    'config.condition.mentionChannel.label': 'Mention everyone in the channel (@channel)',
    'config.condition.mentionUserIds.label': 'User IDs to mention (comma-separated)',
    'config.condition.mentionUserIds.helper':
      'The member ID starting with U, copied from the Slack profile menu.',
    'config.save.tokenRequired':
      'No Slack bot token is registered. Enter the token in the common settings before saving.',
    'config.save.invalidToken': 'Enter a bot token that starts with xoxb-.',
    'config.save.invalidChannel': 'Some notifications have an invalid channel ID: {0}',
    'config.save.proxyFailed': 'Could not save the bot token. Please try again.',
    'desktop.trigger.create': 'A record was added',
    'desktop.trigger.edit': 'A record was updated',
    'desktop.trigger.status': 'The status changed',
    'desktop.error.send':
      'Could not send the Slack notification. The save (or status change) itself is complete.',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
