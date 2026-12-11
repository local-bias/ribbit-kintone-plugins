import type { Plugins } from '@pdfme/common';
import {
  checkbox,
  date,
  dateTime,
  ellipse,
  image,
  line,
  multiVariableText,
  radioGroup,
  rectangle,
  table,
  text,
  time,
} from '@pdfme/schemas';

/**
 * 設定画面の Designer とデスクトップの PDF 生成で共通使用する pdfme プラグイン一覧。
 */
export const pdfmePlugins: Plugins = {
  Text: text,
  MultiVariableText: multiVariableText,
  Image: image,
  Table: table,
  Line: line,
  Rectangle: rectangle,
  Ellipse: ellipse,
  Date: date,
  DateTime: dateTime,
  Time: time,
  Checkbox: checkbox,
  RadioGroup: radioGroup,
};
