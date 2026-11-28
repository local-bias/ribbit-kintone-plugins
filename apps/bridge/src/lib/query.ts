import { getFieldValueAsString, type kintoneAPI } from '@konomi-app/kintone-utilities';

/**
 * kintoneクエリの文字列リテラルに値を埋め込む際のエスケープを行います
 *
 * レコードの値はユーザーが自由に入力できるため、エスケープせずに埋め込むと
 * `"` を含む値でクエリが壊れたり、条件そのものを書き換えられたりします。
 */
export const escapeQueryValue = (value: string): string =>
  value.replaceAll('\\', '\\\\').replaceAll('"', '\\"');

/**
 * 更新先アプリの絞り込み条件と、キーによる絞り込み条件を結合します
 *
 * 絞り込み条件に `or` が含まれていても、キーの条件が全体に掛かるよう
 * それぞれを括弧で囲みます。括弧が無いと `A or B and キー` が
 * `A or (B and キー)` と解釈され、キーに関係なく `A` に一致するレコードが対象になります。
 */
export const combineDstQuery = (dstQuery: string, keyQuery: string): string => {
  const trimmed = dstQuery.trim();
  return trimmed ? `(${trimmed}) and (${keyQuery})` : keyQuery;
};

/**
 * 文字列化したキー値が空かどうかを判定します
 *
 * 空のキーで検索すると、連携先の「キーが空のレコード」すべてに一致してしまうため、
 * 連携の対象から外すために使用します。
 */
export const isEmptyKeyValue = (keyValue: string): boolean => keyValue.trim() === '';

/** キーフィールドの値が空かどうかを判定します */
export const isEmptyKeyField = (field: kintoneAPI.Field): boolean =>
  isEmptyKeyValue(getFieldValueAsString(field));
