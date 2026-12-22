import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.common.section.basic': '共通設定',
    'config.common.description.memo': '共通設定を識別するためのメモを入力できます。',
    'config.common.memo.label': '共通設定メモ',
    'config.common.section.token': 'Chatwork の API トークン',
    'config.common.description.token':
      'Chatwork の「サービス連携」→「API トークン」で発行したトークンを入力します。トークンは kintone のプラグイン用プロキシ設定に保存され、アプリの利用者の画面には送られません。変更しない場合は空欄のまま保存できます。',
    'config.common.token.label': 'API トークン',
    'config.common.token.registered': '登録済みです。変更する場合だけ入力してください。',
    'config.common.token.missing': 'まだ登録されていません。',
    'config.form.section.basic': '基本設定',
    'config.form.description.memo': 'この通知条件を識別するためのメモを入力できます。',
    'config.condition.memo.label': '条件メモ',
    'config.form.section.room': '通知先',
    'config.form.description.room':
      '通知するルームの ID を入力します。ルームを開いたときの URL の「rid」の後ろの数字です。API トークンを発行したアカウントが参加しているルームにだけ送れます。',
    'config.condition.roomId.label': 'ルーム ID',
    'config.condition.roomId.error': '数字で入力してください',
    'config.condition.mentionAll.label': 'ルームの全員を宛先にする（[toall]）',
    'config.condition.mentionAccountIds.label': '宛先にするアカウント ID（カンマ区切り）',
    'config.condition.mentionAccountIds.helper':
      'Chatwork のプロフィールに表示されるアカウント ID です。例: 1234567, 2345678',
    'config.save.tokenRequired':
      'Chatwork の API トークンが登録されていません。共通設定で API トークンを入力してから保存してください。',
    'config.save.invalidRoom': 'ルーム ID が数字になっていない通知条件があります: {0}',
    'config.save.proxyFailed': 'API トークンの保存に失敗しました。もう一度お試しください。',
    'desktop.trigger.create': 'レコードが追加されました',
    'desktop.trigger.edit': 'レコードが更新されました',
    'desktop.trigger.status': 'ステータスが変更されました',
    'desktop.error.send':
      'Chatwork への通知を送れませんでした。保存（またはステータスの変更）は完了しています。',
  },
  en: {
    'config.common.section.basic': 'Common Settings',
    'config.common.description.memo': 'Enter an optional memo to identify the common settings.',
    'config.common.memo.label': 'Common settings memo',
    'config.common.section.token': 'Chatwork API token',
    'config.common.description.token':
      'Enter the token issued under "Integrations" → "API Token" in Chatwork. It is stored in the kintone plugin proxy settings and is never sent to app users. Leave blank to keep the current token.',
    'config.common.token.label': 'API token',
    'config.common.token.registered': 'A token is registered. Enter one only to change it.',
    'config.common.token.missing': 'No token is registered yet.',
    'config.form.section.basic': 'Basic Settings',
    'config.form.description.memo': 'Enter an optional memo to identify this notification.',
    'config.condition.memo.label': 'Condition memo',
    'config.form.section.room': 'Destination',
    'config.form.description.room':
      'Enter the room ID: the number after "rid" in the room URL. The account that issued the token must be a member of the room.',
    'config.condition.roomId.label': 'Room ID',
    'config.condition.roomId.error': 'Enter numbers only',
    'config.condition.mentionAll.label': 'Mention everyone in the room ([toall])',
    'config.condition.mentionAccountIds.label': 'Account IDs to mention (comma-separated)',
    'config.condition.mentionAccountIds.helper':
      'The account ID shown on the Chatwork profile. e.g. 1234567, 2345678',
    'config.save.tokenRequired':
      'No Chatwork API token is registered. Enter the token in the common settings before saving.',
    'config.save.invalidRoom': 'Some notifications have a room ID that is not a number: {0}',
    'config.save.proxyFailed': 'Could not save the API token. Please try again.',
    'desktop.trigger.create': 'A record was added',
    'desktop.trigger.edit': 'A record was updated',
    'desktop.trigger.status': 'The status changed',
    'desktop.error.send':
      'Could not send the Chatwork notification. The save (or status change) itself is complete.',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
