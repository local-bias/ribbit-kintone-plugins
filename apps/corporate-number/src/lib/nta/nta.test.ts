import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultCommonConfig, getNewCondition } from '@/schema/plugin-config';
import {
  applyMappedValuesToRecord,
  buildMappedValues,
  calculateCorporateCheckDigit,
  clearLookupCache,
  clearMappedFields,
  decodeXmlEntities,
  evaluateInvoiceStatus,
  extractPrefectureFromAddress,
  fetchCorporateByNumber,
  fetchInvoiceByNumber,
  formatAddressText,
  formatDateYmd,
  formatKana,
  formatPostCode,
  isValidCorporateNumber,
  normalizeCustomBaseUrl,
  parseCorporateNumberXml,
  parseIdentifier,
  parseInvoiceJson,
  resolveNtaLookup,
  testNtaApiConnections,
} from './index';
import type { FetchLike, InvoiceRecord } from './types';

const SAMPLE_CORP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<corporations>
  <lastUpdateDate>2026-12-01</lastUpdateDate>
  <count>1</count>
  <corporation>
    <sequenceNumber>1</sequenceNumber>
    <corporateNumber>1180301018771</corporateNumber>
    <process>01</process>
    <correct>0</correct>
    <updateDate>2025-04-01</updateDate>
    <changeDate>2025-04-01</changeDate>
    <name>トヨタ自動車株式会社</name>
    <kind>301</kind>
    <prefectureName>愛知県</prefectureName>
    <cityName>豊田市</cityName>
    <streetNumber>トヨタ町１番地</streetNumber>
    <prefectureCode>23</prefectureCode>
    <cityCode>211</cityCode>
    <postCode>4710826</postCode>
    <closeDate></closeDate>
    <closeCause></closeCause>
    <successorCorporateNumber></successorCorporateNumber>
    <assignmentDate>2015-10-05</assignmentDate>
    <latest>1</latest>
    <enName>TOYOTA MOTOR CORPORATION</enName>
    <enPrefectureName>Aichi</enPrefectureName>
    <enCityName>Toyota-shi</enCityName>
    <enAddressOutside>1 Toyota-cho</enAddressOutside>
    <furigana>トヨタジドウシャ</furigana>
    <hihyoji>0</hihyoji>
  </corporation>
</corporations>`;

const SAMPLE_INVOICE_CORP_JSON = JSON.stringify({
  lastUpdateDate: '2026-12-01',
  count: '1',
  announcement: [
    {
      sequenceNumber: '1',
      registratedNumber: 'T1180301018771',
      process: '01',
      correct: '0',
      kind: '2',
      country: '1',
      latest: '1',
      registrationDate: '2023-10-01',
      updateDate: '2025-04-01',
      disposalDate: '',
      expireDate: '',
      address: '愛知県豊田市トヨタ町１番地',
      addressPrefectureCode: '23',
      addressCityCode: '211',
      name: 'トヨタ自動車株式会社',
      kana: 'トヨタジドウシャ',
      tradeName: '',
    },
  ],
});

/** 実 API 仕様どおり、個人事業主の公表申出住所は addressRequest 系フィールドへ格納される */
const SAMPLE_INVOICE_INDIVIDUAL_JSON = JSON.stringify({
  lastUpdateDate: '2026-12-01',
  count: '1',
  announcement: [
    {
      sequenceNumber: '1',
      registratedNumber: 'T9000000000001',
      process: '01',
      correct: '0',
      kind: '1',
      country: '1',
      latest: '1',
      registrationDate: '2023-10-01',
      updateDate: '2024-01-10',
      disposalDate: '',
      expireDate: '',
      address: '',
      addressPrefectureCode: '',
      addressCityCode: '',
      addressRequest: '東京都渋谷区道玄坂１−２−３',
      addressRequestPrefectureCode: '13',
      addressRequestCityCode: '113',
      name: '山田 太郎',
      kana: 'ヤマダ タロウ',
      tradeName: '山田デザイン事務所',
    },
  ],
});

describe('normalize & check digit & URL validation', () => {
  it('国税庁法人番号のチェックデジットを正確に計算・検証できる', () => {
    expect(calculateCorporateCheckDigit('000012050002')).toBe(7); // 国税庁 7000012050002
    expect(calculateCorporateCheckDigit('180301018771')).toBe(1); // トヨタ自動車 1180301018771
    expect(isValidCorporateNumber('7000012050002')).toBe(true);
    expect(isValidCorporateNumber('1180301018771')).toBe(true);
    expect(isValidCorporateNumber('2180301018771')).toBe(false);
    expect(isValidCorporateNumber('0180301018771')).toBe(false);
  });

  it('全角・ハイフン・空白・小文字tを正規化して種別判定できる', () => {
    const corp = parseIdentifier(' １１８０−３０１０−１８７７１ ', {
      expectedKind: 'auto',
      normalize: true,
      validateCheckDigit: true,
    });
    expect(corp).toEqual({
      ok: true,
      kind: 'corporate',
      normalized: '1180301018771',
      digits13: '1180301018771',
      isCheckDigitValid: true,
    });

    const inv = parseIdentifier('ｔ1180-3010-18771', {
      expectedKind: 'auto',
      normalize: true,
      validateCheckDigit: true,
    });
    expect(inv).toEqual({
      ok: true,
      kind: 'invoice',
      normalized: 'T1180301018771',
      digits13: '1180301018771',
      isCheckDigitValid: true,
    });

    // 個人事業主のインボイス番号は法人チェックデジットを満たさなくても形式OKになる
    const individualInv = parseIdentifier('T9000000000001', {
      expectedKind: 'invoice',
      normalize: true,
      validateCheckDigit: true,
    });
    expect(individualInv.ok).toBe(true);
    if (individualInv.ok) {
      expect(individualInv.kind).toBe('invoice');
      expect(individualInv.isCheckDigitValid).toBe(false);
    }
  });

  it('法人番号のチェックデジット不正を検出する', () => {
    const invalid = parseIdentifier('2180301018771', {
      expectedKind: 'corporate',
      normalize: true,
      validateCheckDigit: true,
    });
    expect(invalid).toEqual({
      ok: false,
      reason: 'invalid_check_digit',
      normalized: '2180301018771',
      expectedKind: 'corporate',
    });
  });

  it('カスタムベース URL の https 検証とクエリ拒否が機能する', () => {
    expect(normalizeCustomBaseUrl('')).toBeNull();
    expect(normalizeCustomBaseUrl(' https://proxy.example.com/nta/4/num ')).toBe(
      'https://proxy.example.com/nta/4/num'
    );
    expect(() => normalizeCustomBaseUrl('http://proxy.example.com/nta')).toThrow('https://');
    expect(() => normalizeCustomBaseUrl('https://proxy.example.com/nta?id=123')).toThrow('クエリ');
    expect(() => normalizeCustomBaseUrl('not-a-url')).toThrow('形式');
  });
});

describe('XML & JSON parser / status evaluator / HTTP error handling', () => {
  it('法人番号 XML をパースして各項目を抽出できる', () => {
    const records = parseCorporateNumberXml(SAMPLE_CORP_XML);
    expect(records).toHaveLength(1);
    expect(records[0]?.name).toBe('トヨタ自動車株式会社');
    expect(records[0]?.postCode).toBe('4710826');
    expect(records[0]?.kind).toBe('301');
  });

  it('decodeXmlEntities が二重デコードを防ぎ、範囲外コードポイントでも例外を投げない', () => {
    expect(decodeXmlEntities('A &amp; B &lt;C&gt;')).toBe('A & B <C>');
    expect(decodeXmlEntities('&amp;#65;')).toBe('&#65;');
    expect(decodeXmlEntities('&#65; &#x42;')).toBe('A B');
    expect(decodeXmlEntities('&#99999999; &#x110000;')).toBe('&#99999999; &#x110000;');
  });

  it('インボイス JSON をパースでき、個人事業主の addressRequest 系も読み取れる', () => {
    const corpRecords = parseInvoiceJson(SAMPLE_INVOICE_CORP_JSON);
    expect(corpRecords).toHaveLength(1);
    expect(corpRecords[0]?.registratedNumber).toBe('T1180301018771');
    expect(corpRecords[0]?.kind).toBe('2');

    const indRecords = parseInvoiceJson(SAMPLE_INVOICE_INDIVIDUAL_JSON);
    expect(indRecords[0]?.addressRequest).toBe('東京都渋谷区道玄坂１−２−３');
    expect(indRecords[0]?.addressRequestPrefectureCode).toBe('13');
    expect(indRecords[0]?.addressRequestCityCode).toBe('113');
  });

  it('formatDateYmd が UTC に依存せず日本時間 (Asia/Tokyo) 基準の YYYY-MM-DD を返す', () => {
    // UTC 2026-12-02 15:30 = JST 2026-12-03 00:30
    expect(formatDateYmd(new Date('2026-12-02T15:30:00.000Z'))).toBe('2026-12-03');
    // UTC 2026-12-02 14:59 = JST 2026-12-02 23:59
    expect(formatDateYmd(new Date('2026-12-02T14:59:59.000Z'))).toBe('2026-12-02');
  });

  it('基準日に基づきインボイス登録ステータスを正確に判定する（process=99 含む）', () => {
    const base: InvoiceRecord = {
      sequenceNumber: '1',
      registratedNumber: 'T1180301018771',
      process: '01',
      correct: '0',
      kind: '2',
      country: '1',
      latest: '1',
      registrationDate: '2026-01-01',
      updateDate: '2026-01-01',
      disposalDate: '',
      expireDate: '',
      address: '',
      addressPrefectureCode: '',
      addressCityCode: '',
      addressRequest: '',
      addressRequestPrefectureCode: '',
      addressRequestCityCode: '',
      addressInside: '',
      addressInsidePrefectureCode: '',
      addressInsideCityCode: '',
      addressOutside: '',
      name: 'テスト',
      kana: '',
      tradeName: '',
      popularName: '',
      englishName: '',
      englishAddress: '',
    };

    expect(evaluateInvoiceStatus(null, '2026-12-03')).toBe('unregistered');
    expect(evaluateInvoiceStatus(base, '2026-12-03')).toBe('valid');
    expect(evaluateInvoiceStatus({ ...base, process: '99' }, '2026-12-03')).toBe('disposed');
    expect(evaluateInvoiceStatus({ ...base, registrationDate: '2027-01-01' }, '2026-12-03')).toBe(
      'scheduled'
    );
    expect(evaluateInvoiceStatus({ ...base, disposalDate: '2026-12-01' }, '2026-12-03')).toBe(
      'disposed'
    );
    expect(evaluateInvoiceStatus({ ...base, disposalDate: '2026-12-31' }, '2026-12-03')).toBe(
      'disposalScheduled'
    );
    expect(evaluateInvoiceStatus({ ...base, expireDate: '2026-12-03' }, '2026-12-03')).toBe(
      'expired'
    );
    expect(evaluateInvoiceStatus({ ...base, expireDate: '2027-03-31' }, '2026-12-03')).toBe(
      'expiryScheduled'
    );
  });

  it('HTTP 404 は 0 件ではなくエラーとして送出される', async () => {
    const notFoundFetcher: FetchLike = async () => ({
      ok: false,
      status: 404,
      text: async () => 'Not Found',
    });

    await expect(
      fetchCorporateByNumber({
        corporateNumber: '1180301018771',
        applicationId: 'INVALID_ID',
        fetcher: notFoundFetcher,
      })
    ).rejects.toThrow('HTTP 404');

    await expect(
      fetchInvoiceByNumber({
        invoiceNumber: 'T1180301018771',
        applicationId: 'INVALID_ID',
        fetcher: notFoundFetcher,
      })
    ).rejects.toThrow('HTTP 404');

    const testRes = await testNtaApiConnections({
      common: { ...createDefaultCommonConfig(), applicationId: 'INVALID_ID' },
      fetcher: notFoundFetcher,
    });
    expect(testRes.corporate.ok).toBe(false);
    expect(testRes.invoice.ok).toBe(false);
  });
});

describe('formatters', () => {
  it('郵便番号・住所・カタカナ・都道府県抽出を正しく整形する', () => {
    expect(formatPostCode('4710826', 'withHyphen')).toBe('471-0826');
    expect(formatPostCode('471-0826', 'withoutHyphen')).toBe('4710826');

    // カタカナ長音符「ー」を壊さず、数字・ハイフンのみ半角化する
    expect(formatAddressText('センタービル２−３ー４　Ａ棟', 'halfWidth')).toBe(
      'センタービル2-3-4 A棟'
    );
    expect(formatAddressText('トヨタ町１番地', 'asIs')).toBe('トヨタ町１番地');

    expect(formatKana('トヨタジドウシャ', 'halfWidth')).toBe('ﾄﾖﾀｼﾞﾄﾞｳｼｬ');
    expect(formatKana('トヨタジドウシャ', 'fullWidth')).toBe('トヨタジドウシャ');

    expect(extractPrefectureFromAddress('東京都渋谷区道玄坂1-2-3')).toEqual({
      prefecture: '東京都',
      rest: '渋谷区道玄坂1-2-3',
    });
  });
});

describe('resolver & kintone-mapper', () => {
  beforeEach(() => {
    clearLookupCache();
  });

  it('インボイス番号入力時に法人番号APIで郵便番号・分割住所をハイブリッド補完する', async () => {
    const fetcher = vi.fn<FetchLike>(async (url) => {
      if (url.includes('invoice-kohyo.nta.go.jp')) {
        return { ok: true, status: 200, text: async () => SAMPLE_INVOICE_CORP_JSON };
      }
      return { ok: true, status: 200, text: async () => SAMPLE_CORP_XML };
    });

    const common = { ...createDefaultCommonConfig(), applicationId: 'TESTAPPID0001' };
    const condition = getNewCondition();

    const result = await resolveNtaLookup({
      inputKind: 'invoice',
      normalizedInput: 'T1180301018771',
      digits13: '1180301018771',
      common,
      condition,
      fetcher,
      now: new Date('2026-12-03T01:00:00.000Z'),
    });

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result.found).toBe(true);
    expect(result.entityType).toBe('corporation');
    expect(result.invoiceStatus).toBe('valid');
    expect(result.corporationStatus).toBe('active');
    expect(result.corporate?.postCode).toBe('4710826');

    // キャッシュヒットで2回目はAPI呼び出しなし
    await resolveNtaLookup({
      inputKind: 'invoice',
      normalizedInput: 'T1180301018771',
      digits13: '1180301018771',
      common,
      condition,
      fetcher,
      now: new Date('2026-12-03T01:05:00.000Z'),
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('個人事業主のインボイス番号入力時は addressRequest から住所・コードを取得し法人番号APIは呼ばない', async () => {
    const fetcher = vi.fn<FetchLike>(async () => ({
      ok: true,
      status: 200,
      text: async () => SAMPLE_INVOICE_INDIVIDUAL_JSON,
    }));

    const common = { ...createDefaultCommonConfig(), applicationId: 'TESTAPPID0001' };
    const condition = getNewCondition();

    const result = await resolveNtaLookup({
      inputKind: 'invoice',
      normalizedInput: 'T9000000000001',
      digits13: '9000000000001',
      common,
      condition,
      fetcher,
      now: new Date('2026-12-03T01:00:00.000Z'),
    });

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result.entityType).toBe('individual');
    expect(result.corporateQueried).toBe(false);
    expect(result.invoice?.tradeName).toBe('山田デザイン事務所');

    const mapped = buildMappedValues(result, condition);
    expect(mapped.name).toBe('山田 太郎');
    expect(mapped.tradeName).toBe('山田デザイン事務所');
    expect(mapped.prefecture).toBe('東京都');
    expect(mapped.prefectureCode).toBe('13');
    expect(mapped.cityCode).toBe('113');
    expect(mapped.fullAddress).toBe('東京都渋谷区道玄坂1-2-3');
    expect(mapped.corporateKind).toBe('個人事業者');
  });

  it('上書きモード(emptyOnly)とドロップダウン選択肢保護が機能する', async () => {
    const fetcher: FetchLike = async (url) => {
      if (url.includes('invoice-kohyo.nta.go.jp')) {
        return { ok: true, status: 200, text: async () => SAMPLE_INVOICE_CORP_JSON };
      }
      return { ok: true, status: 200, text: async () => SAMPLE_CORP_XML };
    };

    const common = { ...createDefaultCommonConfig(), applicationId: 'TESTAPPID0001' };
    const condition = {
      ...getNewCondition(),
      overwriteMode: 'emptyOnly' as const,
      mappings: {
        ...getNewCondition().mappings,
        name: 'company_name',
        postCode: 'zip',
        invoiceStatus: 'inv_status',
        checkedAt: 'checked_at',
      },
    };

    const result = await resolveNtaLookup({
      inputKind: 'corporate',
      normalizedInput: '1180301018771',
      digits13: '1180301018771',
      common,
      condition,
      fetcher,
      now: new Date('2026-12-03T01:00:00.000Z'),
    });
    const mapped = buildMappedValues(result, condition);

    const record = {
      company_name: { type: 'SINGLE_LINE_TEXT', value: '手入力の取引先名' },
      zip: { type: 'SINGLE_LINE_TEXT', value: '' },
      inv_status: { type: 'DROP_DOWN', value: null },
      checked_at: { type: 'DATETIME', value: '' },
    };

    const applied = applyMappedValuesToRecord({
      record,
      condition,
      mapped,
      fieldOptions: {
        inv_status: new Set(['課税', '免税']), // 「登録済」は存在しない選択肢
      },
    });

    expect(record.company_name.value).toBe('手入力の取引先名'); // emptyOnly で保護
    expect(record.zip.value).toBe('471-0826');
    expect(record.inv_status.value).toBeNull(); // 無効選択肢はスキップ
    expect(record.checked_at.value).toBe('2026-12-03T01:00:00.000Z');
    expect(applied.skippedInvalidOptions).toEqual([{ fieldCode: 'inv_status', value: '登録済' }]);

    const cleared = clearMappedFields({ record, condition });
    expect(cleared).toContain('company_name');
    expect(record.company_name.value).toBe('');
  });

  it('接続テストで両 API の疎通結果を返す', async () => {
    const fetcher: FetchLike = async (url) => {
      if (url.includes('invoice-kohyo.nta.go.jp')) {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ count: '0', announcement: [] }),
        };
      }
      return { ok: true, status: 200, text: async () => SAMPLE_CORP_XML };
    };

    const res = await testNtaApiConnections({
      common: { ...createDefaultCommonConfig(), applicationId: 'TESTAPPID0001' },
      fetcher,
    });

    expect(res.corporate.ok).toBe(true);
    expect(res.invoice.ok).toBe(true);
  });
});
