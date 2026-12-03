import {
  type CorporateRecord,
  DEFAULT_CORPORATE_API_BASE_URL,
  type FetchLike,
  NtaApiError,
  normalizeCustomBaseUrl,
} from './types';

const XML_ENTITY_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

/**
 * XML 文字参照・実体参照を 1 パスでデコードする（二重デコードおよび範囲外コードポイント例外を防止）。
 */
export function decodeXmlEntities(text: string): string {
  return text.replace(
    /&(amp|lt|gt|quot|apos|#(\d+)|#x([0-9a-fA-F]+));/g,
    (match, name, dec, hex) => {
      if (dec !== undefined) {
        const codePoint = Number.parseInt(dec, 10);
        return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : match;
      }
      if (hex !== undefined) {
        const codePoint = Number.parseInt(hex, 16);
        return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : match;
      }
      return XML_ENTITY_MAP[name] ?? match;
    }
  );
}

function readTagFromBlock(xmlBlock: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)</${tagName}>`);
  const match = regex.exec(xmlBlock);
  if (!match) {
    return '';
  }
  return decodeXmlEntities(match[1] ?? '').trim();
}

function readTagFromElement(parent: Element, tagName: string): string {
  const child = parent.getElementsByTagName(tagName)[0];
  return (child?.textContent ?? '').trim();
}

function extractRecordFromElement(el: Element): CorporateRecord {
  const get = (tag: string) => readTagFromElement(el, tag);
  return {
    corporateNumber: get('corporateNumber'),
    process: get('process'),
    correct: get('correct'),
    updateDate: get('updateDate'),
    changeDate: get('changeDate'),
    name: get('name'),
    kind: get('kind'),
    prefectureName: get('prefectureName'),
    cityName: get('cityName'),
    streetNumber: get('streetNumber'),
    prefectureCode: get('prefectureCode'),
    cityCode: get('cityCode'),
    postCode: get('postCode'),
    addressOutside: get('addressOutside'),
    closeDate: get('closeDate'),
    closeCause: get('closeCause'),
    successorCorporateNumber: get('successorCorporateNumber'),
    assignmentDate: get('assignmentDate'),
    latest: get('latest'),
    enName: get('enName'),
    enPrefectureName: get('enPrefectureName'),
    enCityName: get('enCityName'),
    enAddressOutside: get('enAddressOutside'),
    furigana: get('furigana'),
    hihyoji: get('hihyoji'),
  };
}

function extractRecordFromBlock(block: string): CorporateRecord {
  const get = (tag: string) => readTagFromBlock(block, tag);
  return {
    corporateNumber: get('corporateNumber'),
    process: get('process'),
    correct: get('correct'),
    updateDate: get('updateDate'),
    changeDate: get('changeDate'),
    name: get('name'),
    kind: get('kind'),
    prefectureName: get('prefectureName'),
    cityName: get('cityName'),
    streetNumber: get('streetNumber'),
    prefectureCode: get('prefectureCode'),
    cityCode: get('cityCode'),
    postCode: get('postCode'),
    addressOutside: get('addressOutside'),
    closeDate: get('closeDate'),
    closeCause: get('closeCause'),
    successorCorporateNumber: get('successorCorporateNumber'),
    assignmentDate: get('assignmentDate'),
    latest: get('latest'),
    enName: get('enName'),
    enPrefectureName: get('enPrefectureName'),
    enCityName: get('enCityName'),
    enAddressOutside: get('enAddressOutside'),
    furigana: get('furigana'),
    hihyoji: get('hihyoji'),
  };
}

/**
 * 国税庁 法人番号システム Web-API (Ver.4) の XML レスポンスをパースして法人レコード配列を返す。
 * ブラウザでは DOMParser を使用し、DOMParser のない環境（Node テスト等）では安全なフォールバックを使用する。
 */
export function parseCorporateNumberXml(xmlText: string): CorporateRecord[] {
  const trimmed = xmlText.trim();
  if (!trimmed) {
    throw new NtaApiError({
      api: 'corporate',
      code: 'PARSE_ERROR',
      message: '法人番号 Web-API の応答が空です。',
    });
  }

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'application/xml');
    const parseError = doc.getElementsByTagName('parsererror')[0];
    if (parseError) {
      throw new NtaApiError({
        api: 'corporate',
        code: 'PARSE_ERROR',
        message: '法人番号 Web-API の XML 応答を解析できませんでした。',
      });
    }
    const root = doc.getElementsByTagName('corporations')[0];
    if (!root) {
      throw new NtaApiError({
        api: 'corporate',
        code: 'PARSE_ERROR',
        message: '法人番号 Web-API の XML 形式が不正です（corporations 要素が見つかりません）。',
      });
    }
    const nodes = root.getElementsByTagName('corporation');
    const records: CorporateRecord[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node) {
        records.push(extractRecordFromElement(node));
      }
    }
    return records;
  }

  // DOMParser 非搭載環境向けフォールバック
  if (!/<corporations[\s>]/.test(trimmed)) {
    throw new NtaApiError({
      api: 'corporate',
      code: 'PARSE_ERROR',
      message: '法人番号 Web-API の XML 形式が不正です（corporations 要素が見つかりません）。',
    });
  }
  const records: CorporateRecord[] = [];
  const blockRegex = /<corporation(?:\s[^>]*)?>([\s\S]*?)<\/corporation>/g;
  let match = blockRegex.exec(trimmed);
  while (match !== null) {
    records.push(extractRecordFromBlock(match[1] ?? ''));
    match = blockRegex.exec(trimmed);
  }
  return records;
}

export function buildCorporateApiUrl(params: {
  baseUrl?: string;
  applicationId: string;
  corporateNumber: string;
}): string {
  const customBase = params.baseUrl ? normalizeCustomBaseUrl(params.baseUrl) : null;
  const base = customBase ?? DEFAULT_CORPORATE_API_BASE_URL;
  const query = new URLSearchParams();
  if (params.applicationId.trim()) {
    query.set('id', params.applicationId.trim());
  }
  query.set('number', params.corporateNumber);
  query.set('type', '12');
  query.set('history', '0');
  return `${base}?${query.toString()}`;
}

/**
 * 国税庁 法人番号システム Web-API (Ver.4) を呼び出し、該当する最新の法人情報を返す。
 */
export async function fetchCorporateByNumber(params: {
  corporateNumber: string;
  applicationId: string;
  customBaseUrl?: string;
  fetcher: FetchLike;
}): Promise<CorporateRecord | null> {
  const isCustomEndpoint = Boolean(params.customBaseUrl?.trim());
  if (!isCustomEndpoint && !params.applicationId.trim()) {
    throw new NtaApiError({
      api: 'corporate',
      code: 'MISSING_APP_ID',
      message:
        '国税庁アプリケーションIDが設定されていません。プラグイン設定画面で入力してください。',
    });
  }

  const url = buildCorporateApiUrl({
    baseUrl: params.customBaseUrl,
    applicationId: params.applicationId,
    corporateNumber: params.corporateNumber,
  });

  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = await params.fetcher(url, { method: 'GET' });
  } catch (error) {
    throw new NtaApiError({
      api: 'corporate',
      code: 'NETWORK_ERROR',
      message: `法人番号 Web-API への接続に失敗しました: ${error instanceof Error ? error.message : String(error)}`,
    });
  }

  const bodyText = await response.text();

  // 国税庁法人番号 Web-API では該当データ 0 件は HTTP 200 (<count>0</count>) で返る。
  // HTTP 400 / 401 / 403 / 404 はアプリケーションID無効またはエンドポイントURL誤りとしてエラー扱いする。
  if (
    response.status === 400 ||
    response.status === 401 ||
    response.status === 403 ||
    response.status === 404
  ) {
    throw new NtaApiError({
      api: 'corporate',
      code: 'UNAUTHORIZED',
      status: response.status,
      message: `法人番号 Web-API の認証またはリクエストに失敗しました (HTTP ${response.status})。アプリケーションIDやエンドポイントURLを確認してください。`,
    });
  }

  if (!response.ok) {
    throw new NtaApiError({
      api: 'corporate',
      code: 'HTTP_ERROR',
      status: response.status,
      message: `法人番号 Web-API からエラーが返されました (HTTP ${response.status})。`,
    });
  }

  const records = parseCorporateNumberXml(bodyText);
  if (records.length === 0) {
    return null;
  }
  return records.find((r) => r.latest === '1') ?? records[0] ?? null;
}
