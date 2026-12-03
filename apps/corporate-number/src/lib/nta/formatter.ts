import type {
  AddressNumberStyle,
  FullAddressSeparator,
  KanaStyle,
  PostCodeFormat,
  StatusLabels,
} from '@/schema/plugin-config';
import type { CorporationStatusCode, EntityTypeCode, InvoiceStatusCode } from './types';

/** 国税庁 法人番号システム Web-API の法人種別コード表 */
export const CORPORATE_KIND_MAP: Record<string, string> = {
  '101': '国の機関',
  '201': '地方公共団体',
  '301': '株式会社',
  '302': '有限会社',
  '303': '合名会社',
  '304': '合資会社',
  '305': '合同会社',
  '399': 'その他の設立登記法人',
  '401': '外国会社等',
  '499': 'その他',
};

/** 国税庁 法人番号システム Web-API の登記記録閉鎖事由コード表 */
export const CLOSE_CAUSE_MAP: Record<string, string> = {
  '01': '清算の結了等',
  '11': '合併による解散等',
  '21': '登記官による閉鎖',
  '31': 'その他の清算の結了等',
};

/** 47都道府県リスト（インボイスAPIの結合住所から都道府県を安全に抽出するために使用） */
export const PREFECTURES = [
  '北海道',
  '青森県',
  '岩手県',
  '宮城県',
  '秋田県',
  '山形県',
  '福島県',
  '茨城県',
  '栃木県',
  '群馬県',
  '埼玉県',
  '千葉県',
  '東京都',
  '神奈川県',
  '新潟県',
  '富山県',
  '石川県',
  '福井県',
  '山梨県',
  '長野県',
  '岐阜県',
  '静岡県',
  '愛知県',
  '三重県',
  '滋賀県',
  '京都府',
  '大阪府',
  '兵庫県',
  '奈良県',
  '和歌山県',
  '鳥取県',
  '島根県',
  '岡山県',
  '広島県',
  '山口県',
  '徳島県',
  '香川県',
  '愛媛県',
  '高知県',
  '福岡県',
  '佐賀県',
  '長崎県',
  '熊本県',
  '大分県',
  '宮崎県',
  '鹿児島県',
  '沖縄県',
] as const;

const FULL_TO_HALF_KANA_MAP: Record<string, string> = {
  ガ: 'ｶﾞ',
  ギ: 'ｷﾞ',
  グ: 'ｸﾞ',
  ゲ: 'ｹﾞ',
  ゴ: 'ｺﾞ',
  ザ: 'ｻﾞ',
  ジ: 'ｼﾞ',
  ズ: 'ｽﾞ',
  ゼ: 'ｾﾞ',
  ゾ: 'ｿﾞ',
  ダ: 'ﾀﾞ',
  ヂ: 'ﾁﾞ',
  ヅ: 'ﾂﾞ',
  デ: 'ﾃﾞ',
  ド: 'ﾄﾞ',
  バ: 'ﾊﾞ',
  ビ: 'ﾋﾞ',
  ブ: 'ﾌﾞ',
  ベ: 'ﾍﾞ',
  ボ: 'ﾎﾞ',
  パ: 'ﾊﾟ',
  ピ: 'ﾋﾟ',
  プ: 'ﾌﾟ',
  ペ: 'ﾍﾟ',
  ポ: 'ﾎﾟ',
  ヴ: 'ｳﾞ',
  ヷ: 'ﾜﾞ',
  ヺ: 'ｦﾞ',
  ア: 'ｱ',
  イ: 'ｲ',
  ウ: 'ｳ',
  エ: 'ｴ',
  オ: 'ｵ',
  カ: 'ｶ',
  キ: 'ｷ',
  ク: 'ｸ',
  ケ: 'ｹ',
  コ: 'ｺ',
  サ: 'ｻ',
  シ: 'ｼ',
  ス: 'ｽ',
  セ: 'ｾ',
  ソ: 'ｿ',
  タ: 'ﾀ',
  チ: 'ﾁ',
  ツ: 'ﾂ',
  テ: 'ﾃ',
  ト: 'ﾄ',
  ナ: 'ﾅ',
  ニ: 'ﾆ',
  ヌ: 'ﾇ',
  ネ: 'ﾈ',
  ノ: 'ﾉ',
  ハ: 'ﾊ',
  ヒ: 'ﾋ',
  フ: 'ﾌ',
  ヘ: 'ﾍ',
  ホ: 'ﾎ',
  マ: 'ﾏ',
  ミ: 'ﾐ',
  ム: 'ﾑ',
  メ: 'ﾒ',
  モ: 'ﾓ',
  ヤ: 'ﾔ',
  ユ: 'ﾕ',
  ヨ: 'ﾖ',
  ラ: 'ﾗ',
  リ: 'ﾘ',
  ル: 'ﾙ',
  レ: 'ﾚ',
  ロ: 'ﾛ',
  ワ: 'ﾜ',
  ヲ: 'ｦ',
  ン: 'ﾝ',
  ァ: 'ｧ',
  ィ: 'ｨ',
  ゥ: 'ｩ',
  ェ: 'ｪ',
  ォ: 'ｫ',
  ッ: 'ｯ',
  ャ: 'ｬ',
  ュ: 'ｭ',
  ョ: 'ｮ',
  '。': '｡',
  '、': '､',
  ー: 'ｰ',
  '「': '｢',
  '」': '｣',
  '・': '･',
  '　': ' ',
};

export function formatPostCode(raw: string, format: PostCodeFormat): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) {
    return '';
  }
  if (digits.length !== 7) {
    return raw.trim();
  }
  return format === 'withHyphen' ? `${digits.slice(0, 3)}-${digits.slice(3)}` : digits;
}

/**
 * 住所文字列の英数字・ハイフンをオプションに従って変換する。
 * カタカナ中の長音符「ー」は誤変換しないように保護する。
 */
export function formatAddressText(raw: string, style: AddressNumberStyle): string {
  if (!raw) {
    return '';
  }
  if (style === 'asIs') {
    return raw;
  }
  return raw
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[‐‑‒–—―−－]/g, '-')
    .replace(/(\d)ー(\d)/g, '$1-$2')
    .replace(/\u3000/g, ' ');
}

export function joinAddressParts(
  parts: readonly string[],
  separator: FullAddressSeparator
): string {
  const nonEmpty = parts.map((p) => p.trim()).filter(Boolean);
  if (nonEmpty.length === 0) {
    return '';
  }
  const sep = separator === 'halfSpace' ? ' ' : separator === 'fullSpace' ? '\u3000' : '';
  return nonEmpty.join(sep);
}

/**
 * インボイスAPIの結合住所から都道府県を前方一致で抽出する。
 */
export function extractPrefectureFromAddress(address: string): {
  prefecture: string;
  rest: string;
} {
  const trimmed = address.trim();
  for (const pref of PREFECTURES) {
    if (trimmed.startsWith(pref)) {
      return {
        prefecture: pref,
        rest: trimmed.slice(pref.length),
      };
    }
  }
  return { prefecture: '', rest: trimmed };
}

export function formatKana(raw: string, style: KanaStyle): string {
  if (!raw) {
    return '';
  }
  if (style === 'fullWidth') {
    return raw;
  }
  return Array.from(raw)
    .map((ch) => FULL_TO_HALF_KANA_MAP[ch] ?? ch)
    .join('');
}

export function resolveCorporateKindLabel(kindCode: string, entityType: EntityTypeCode): string {
  if (kindCode && CORPORATE_KIND_MAP[kindCode]) {
    return CORPORATE_KIND_MAP[kindCode];
  }
  if (entityType === 'individual') {
    return '個人事業者';
  }
  return kindCode;
}

export function resolveCloseCauseLabel(closeCauseCode: string): string {
  if (!closeCauseCode) {
    return '';
  }
  return CLOSE_CAUSE_MAP[closeCauseCode] ?? closeCauseCode;
}

export function resolveInvoiceStatusLabel(status: InvoiceStatusCode, labels: StatusLabels): string {
  switch (status) {
    case 'valid':
      return labels.invoiceValid;
    case 'unregistered':
      return labels.invoiceUnregistered;
    case 'scheduled':
      return labels.invoiceScheduled;
    case 'disposed':
      return labels.invoiceDisposed;
    case 'disposalScheduled':
      return labels.invoiceDisposalScheduled;
    case 'expired':
      return labels.invoiceExpired;
    case 'expiryScheduled':
      return labels.invoiceExpiryScheduled;
    case 'unknown':
      return '';
  }
}

export function resolveCorporationStatusLabel(
  status: CorporationStatusCode,
  labels: StatusLabels
): string {
  switch (status) {
    case 'active':
      return labels.corporationActive;
    case 'closed':
      return labels.corporationClosed;
    case 'unknown':
      return '';
  }
}

export function resolveEntityTypeLabel(entityType: EntityTypeCode, labels: StatusLabels): string {
  switch (entityType) {
    case 'corporation':
      return labels.entityCorporation;
    case 'individual':
      return labels.entityIndividual;
    case 'unknown':
      return '';
  }
}
