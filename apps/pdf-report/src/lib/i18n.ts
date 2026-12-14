import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.common.section.templateApp': 'テンプレート管理アプリ設定',
    'config.common.description.templateApp':
      '帳票テンプレート（ベースPDF・続紙PDF・レイアウト定義JSON・カスタムフォント）を保管する管理アプリとフィールドを指定します。1レコード＝1テンプレートとして管理されるため、プラグイン設定容量の上限を気にせず複数アプリで共有できます。',
    'config.common.section.fonts': '日本語フォント設定',
    'config.common.description.fonts':
      'クライアント完結で日本語PDFを生成するための既定フォントを選択します。初回出力時に取得してブラウザ（IndexedDB）へキャッシュされます。管理アプリのレコードにフォントファイル（TTF/OTF）を添付した場合はそちらが優先されます。',
    'config.common.section.ai': 'AIマッピングサポート設定',
    'config.common.description.ai':
      'ベースPDFとkintoneフィールド一覧から自動で配置・紐付けを提案するAIプロバイダーを設定します。APIキーはkintoneのプロキシ設定へ安全に保存され、ブラウザ側へは露出しません。',
    'config.form.section.basic': '帳票基本設定',
    'config.form.description.basic':
      '出力ボタンに表示する帳票名と、テンプレート管理アプリ上の対象テンプレートを指定します。',
    'config.form.section.designer': 'レイアウト編集・AIマッピング',
    'config.form.description.designer':
      'フルスクリーンの帳票デザイナーを開き、項目の配置・書式設定・固定枠サブテーブル改ページ・AI自動マッピングを行えます。編集内容はテンプレート管理アプリのレコードへ保存されます。',
    'config.form.section.detail': 'レコード詳細画面での出力設定',
    'config.form.description.detail':
      '詳細画面に表示するPDF出力ボタンの動作と配置位置を設定します。',
    'config.form.section.index': 'レコード一覧画面での一括出力設定',
    'config.form.description.index':
      '一覧画面の絞り込み結果から複数レコードを一括PDF出力（ZIPまたは結合PDF）する設定です。1ファイルあたりの最大件数を超える場合は自動で複数ファイルに分割されます。',
    'config.form.section.filename': '出力ファイル名設定',
    'config.form.description.filename':
      '出力するPDF・ZIPのファイル名テンプレートを設定します。{{$templateName}} / {{$id}} / {{$today}} / {{フィールドコード}} が利用できます。',
    'desktop.button.exportPdf': '帳票PDF出力',
    'desktop.button.bulkExport': '帳票PDF一括出力',
    'desktop.preview.title': '帳票PDFプレビュー',
    'desktop.preview.download': 'PDFをダウンロード',
    'desktop.bulk.title': '帳票PDF 一括出力',
    'desktop.bulk.mode.zip': 'ZIP一括（1レコード＝1PDF）',
    'desktop.bulk.mode.merged': '結合PDF（複数レコードを結合）',
    'desktop.bulk.start': '一括出力を開始',
    'desktop.bulk.cancel': 'キャンセル',
    'desktop.bulk.close': '閉じる',
  },
  en: {
    'config.common.section.templateApp': 'Template Management App',
    'config.common.description.templateApp':
      'Select the kintone app and fields that store report templates (base PDF, continuation PDF, template JSON, and optional custom fonts). Each record holds one template, avoiding plugin config size limits.',
    'config.common.section.fonts': 'Japanese Font Settings',
    'config.common.description.fonts':
      'Select the default font for browser-side PDF generation. Fonts are cached in IndexedDB after the first load. Custom TTF/OTF attached to a template record takes precedence.',
    'config.common.section.ai': 'AI Mapping Support',
    'config.common.description.ai':
      'Configure an AI provider to suggest field placements from your PDF and kintone fields. API keys are stored securely in kintone plugin proxy settings.',
    'config.form.section.basic': 'Report Basic Settings',
    'config.form.description.basic':
      'Specify the report display name and the template record in your template management app.',
    'config.form.section.designer': 'Layout Designer & AI Mapping',
    'config.form.description.designer':
      'Open the fullscreen report designer to place fields, configure formatting, set fixed-frame subtable pagination, and run AI mapping suggestions.',
    'config.form.section.detail': 'Record Detail Output',
    'config.form.description.detail':
      'Configure how the PDF export button behaves on the record detail view.',
    'config.form.section.index': 'Record List Bulk Output',
    'config.form.description.index':
      'Configure bulk PDF export (ZIP archive or merged PDF) on the record list view. Records exceeding the per-file limit are automatically split into multiple files.',
    'config.form.section.filename': 'Output File Naming',
    'config.form.description.filename':
      'Customize PDF/ZIP file names using {{$templateName}}, {{$id}}, {{$today}}, or {{fieldCode}}.',
    'desktop.button.exportPdf': 'Export PDF',
    'desktop.button.bulkExport': 'Bulk Export PDF',
    'desktop.preview.title': 'PDF Report Preview',
    'desktop.preview.download': 'Download PDF',
    'desktop.bulk.title': 'Bulk PDF Report Export',
    'desktop.bulk.mode.zip': 'ZIP Archive (1 PDF per record)',
    'desktop.bulk.mode.merged': 'Merged PDF (combined PDF files)',
    'desktop.bulk.start': 'Start Export',
    'desktop.bulk.cancel': 'Cancel',
    'desktop.bulk.close': 'Close',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
