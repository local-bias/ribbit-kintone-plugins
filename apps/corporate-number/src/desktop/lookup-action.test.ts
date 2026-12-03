import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearLookupCache,
  type FetchLike,
  type KintoneRecordLike,
  type ResolvedLookupResult,
} from '@/lib/nta';
import { createDefaultCommonConfig, getNewCondition } from '@/schema/plugin-config';

const { mockGetCurrentRecord, mockSetCurrentRecord, mockToast } = vi.hoisted(() => ({
  mockGetCurrentRecord: vi.fn(),
  mockSetCurrentRecord: vi.fn(),
  mockToast: {
    loading: vi.fn(() => 'toast-1'),
    update: vi.fn(),
    dismiss: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return {
    ...actual,
    getAppId: vi.fn(() => 1),
    getFormFields: vi.fn(async () => ({ properties: {} })),
    getCurrentRecord: mockGetCurrentRecord,
    setCurrentRecord: mockSetCurrentRecord,
  };
});

vi.mock('@repo/ui/web-components', () => ({
  toast: mockToast,
}));

vi.mock('@/lib/global', () => ({
  ENV: 'test',
  isProd: false,
  isDev: true,
  PLUGIN_ID: 'test-plugin-id',
  GUEST_SPACE_ID: undefined,
  LANGUAGE: 'ja',
}));

vi.mock('@/lib/browser', () => ({
  getDesktopKetch: vi.fn(),
  createConfigTestKetch: vi.fn(),
  saveProxyConfig: vi.fn(),
  readProxyConfig: vi.fn(),
}));

import {
  buildWarningMessages,
  consumeSuppressedChange,
  markLastTouchedField,
  prepareLookupOnRecordSync,
  registerSuppressionForField,
  resetDesktopRuntimeState,
  resolveButtonTriggerField,
  runAsyncLookupAndApply,
} from './lookup-action';

const SAMPLE_CORP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<corporations>
  <count>1</count>
  <corporation>
    <corporateNumber>1180301018771</corporateNumber>
    <name>トヨタ自動車株式会社</name>
    <kind>301</kind>
    <prefectureName>愛知県</prefectureName>
    <cityName>豊田市</cityName>
    <streetNumber>トヨタ町１番地</streetNumber>
    <postCode>4710826</postCode>
    <latest>1</latest>
  </corporation>
</corporations>`;

const SAMPLE_INVOICE_UNREGISTERED_JSON = JSON.stringify({
  count: '0',
  announcement: [],
});

const SAMPLE_INVOICE_INDIVIDUAL_JSON = JSON.stringify({
  count: '1',
  announcement: [
    {
      registratedNumber: 'T9000000000001',
      process: '01',
      kind: '1',
      latest: '1',
      registrationDate: '2023-10-01',
      addressRequest: '東京都渋谷区道玄坂１−２−３',
      name: '山田 太郎',
      tradeName: '山田デザイン事務所',
    },
  ],
});

describe('desktop lookup helpers & flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearLookupCache();
    resetDesktopRuntimeState();
  });

  it('インボイス異常・登記閉鎖に対する警告メッセージを生成する', () => {
    const result: ResolvedLookupResult = {
      inputKind: 'corporate',
      normalizedInput: '1180301018771',
      corporateNumber: '1180301018771',
      invoiceNumber: 'T1180301018771',
      corporate: {
        corporateNumber: '1180301018771',
        process: '21',
        correct: '0',
        updateDate: '2026-01-01',
        changeDate: '2026-01-01',
        name: '株式会社サンプル',
        kind: '301',
        prefectureName: '東京都',
        cityName: '千代田区',
        streetNumber: '1-1',
        prefectureCode: '13',
        cityCode: '101',
        postCode: '1000001',
        addressOutside: '',
        closeDate: '2026-05-01',
        closeCause: '11',
        successorCorporateNumber: '7000012050002',
        assignmentDate: '2015-10-05',
        latest: '1',
        enName: '',
        enPrefectureName: '',
        enCityName: '',
        enAddressOutside: '',
        furigana: '',
        hihyoji: '0',
      },
      invoice: {
        sequenceNumber: '1',
        registratedNumber: 'T1180301018771',
        process: '04',
        correct: '0',
        kind: '2',
        country: '1',
        latest: '1',
        registrationDate: '2023-10-01',
        updateDate: '2026-05-01',
        disposalDate: '2026-05-01',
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
        name: '株式会社サンプル',
        kana: '',
        tradeName: '',
        popularName: '',
        englishName: '',
        englishAddress: '',
      },
      corporateQueried: true,
      invoiceQueried: true,
      invoiceStatus: 'disposed',
      corporationStatus: 'closed',
      entityType: 'corporation',
      found: true,
      checkedAtIso: '2026-12-03T00:00:00.000Z',
      partialErrors: [],
    };

    const warnings = buildWarningMessages(result, {
      warnOnInvalidInvoice: true,
      warnOnClosedCorporation: true,
    });

    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain('取消済');
    expect(warnings[0]).toContain('2026-05-01');
    expect(warnings[1]).toContain('登記記録が閉鎖済');
    expect(warnings[1]).toContain('合併による解散等');
    expect(warnings[1]).toContain('7000012050002');
  });

  it('手動ボタン押下時の照会対象フィールドを最後に入力したフィールド優先で決定する', () => {
    const condition = {
      ...getNewCondition(),
      id: 'cond-btn-1',
      corporateNumberFieldCode: 'corp_no',
      invoiceNumberFieldCode: 'inv_no',
    };

    const record = {
      corp_no: { value: '1180301018771' },
      inv_no: { value: 'T7000012050002' },
    };

    markLastTouchedField('cond-btn-1', 'corp_no');
    expect(resolveButtonTriggerField(condition, record)).toEqual({
      fieldCode: 'corp_no',
      rawValue: '1180301018771',
    });

    markLastTouchedField('cond-btn-1', 'inv_no');
    expect(resolveButtonTriggerField(condition, record)).toEqual({
      fieldCode: 'inv_no',
      rawValue: 'T7000012050002',
    });
  });

  it('change ハンドラ内の同期前処理は getCurrentRecord/setCurrentRecord を呼ばず event.record を直接正規化する', () => {
    const condition = {
      ...getNewCondition(),
      id: 'cond-sync',
      corporateNumberFieldCode: 'corp_no',
    };
    const record: KintoneRecordLike = {
      corp_no: {
        type: 'SINGLE_LINE_TEXT',
        value: '１１８０−３０１０−１８７７１',
        error: '旧エラー',
      },
    };

    const prep = prepareLookupOnRecordSync({
      record,
      condition,
      allConditions: [condition],
      triggerFieldCode: 'corp_no',
      rawValue: '１１８０−３０１０−１８７７１',
      source: 'change',
    });

    expect(prep.shouldFetch).toBe(true);
    expect(record.corp_no?.value).toBe('1180301018771');
    expect(record.corp_no?.error).toBeNull();
    // kintone イベントハンドラ内で呼んではいけない API が 0 回であることを保証
    expect(mockGetCurrentRecord).not.toHaveBeenCalled();
    expect(mockSetCurrentRecord).not.toHaveBeenCalled();
  });

  it('複数条件が同一フィールドを監視していても条件単位で独立してループ抑止できる', () => {
    const c1 = { ...getNewCondition(), id: 'c1', corporateNumberFieldCode: 'corp_no' };
    const c2 = { ...getNewCondition(), id: 'c2', corporateNumberFieldCode: 'corp_no' };

    registerSuppressionForField([c1, c2], 'corp_no', '1180301018771');

    expect(consumeSuppressedChange('c1', 'corp_no', '1180301018771')).toBe(true);
    expect(consumeSuppressedChange('c2', 'corp_no', '1180301018771')).toBe(true);
    // 消費済みのため2回目は false
    expect(consumeSuppressedChange('c1', 'corp_no', '1180301018771')).toBe(false);
  });

  it('always モードで未登録法人や個人事業主へ打ち替えた際、旧取引先の相手側番号欄を安全にクリアする', async () => {
    const condition = {
      ...getNewCondition(),
      id: 'cond-cross',
      corporateNumberFieldCode: 'corp_no',
      invoiceNumberFieldCode: 'inv_no',
      overwriteMode: 'always' as const,
      mappings: {
        ...getNewCondition().mappings,
        name: 'company_name',
        invoiceStatus: 'inv_status',
      },
    };
    const common = { ...createDefaultCommonConfig(), applicationId: 'TESTAPPID0001' };

    // ケース1: 法人番号を入力 → インボイス未登録法人のため旧 inv_no がクリアされる
    const record1: KintoneRecordLike = {
      corp_no: { type: 'SINGLE_LINE_TEXT', value: '1180301018771' },
      inv_no: { type: 'SINGLE_LINE_TEXT', value: 'T9999999999999' },
      company_name: { type: 'SINGLE_LINE_TEXT', value: '旧会社' },
      inv_status: { type: 'SINGLE_LINE_TEXT', value: '登録済' },
    };
    mockGetCurrentRecord.mockReturnValue({ record: record1 });

    const fetcher1: FetchLike = async (url) => {
      if (url.includes('invoice-kohyo.nta.go.jp')) {
        return { ok: true, status: 200, text: async () => SAMPLE_INVOICE_UNREGISTERED_JSON };
      }
      return { ok: true, status: 200, text: async () => SAMPLE_CORP_XML };
    };

    await runAsyncLookupAndApply({
      common,
      condition,
      allConditions: [condition],
      triggerFieldCode: 'corp_no',
      rawValue: '1180301018771',
      parsed: {
        ok: true,
        kind: 'corporate',
        normalized: '1180301018771',
        digits13: '1180301018771',
        isCheckDigitValid: true,
      },
      fetcher: fetcher1,
      fieldOptionsLoader: async () => ({}),
    });

    expect(record1.company_name?.value).toBe('トヨタ自動車株式会社');
    expect(record1.inv_status?.value).toBe('未登録');
    expect(record1.inv_no?.value).toBe('');
    expect(consumeSuppressedChange('cond-cross', 'inv_no', '')).toBe(true);

    // ケース2: 個人事業主のインボイス番号を入力 → 旧 corp_no がクリアされる
    const record2: KintoneRecordLike = {
      corp_no: { type: 'SINGLE_LINE_TEXT', value: '1180301018771' },
      inv_no: { type: 'SINGLE_LINE_TEXT', value: 'T9000000000001' },
      company_name: { type: 'SINGLE_LINE_TEXT', value: 'トヨタ自動車株式会社' },
      inv_status: { type: 'SINGLE_LINE_TEXT', value: '未登録' },
    };
    mockGetCurrentRecord.mockReturnValue({ record: record2 });

    const fetcher2: FetchLike = async () => ({
      ok: true,
      status: 200,
      text: async () => SAMPLE_INVOICE_INDIVIDUAL_JSON,
    });

    await runAsyncLookupAndApply({
      common,
      condition,
      allConditions: [condition],
      triggerFieldCode: 'inv_no',
      rawValue: 'T9000000000001',
      parsed: {
        ok: true,
        kind: 'invoice',
        normalized: 'T9000000000001',
        digits13: '9000000000001',
        isCheckDigitValid: false,
      },
      fetcher: fetcher2,
      fieldOptionsLoader: async () => ({}),
    });

    expect(record2.company_name?.value).toBe('山田 太郎');
    expect(record2.corp_no?.value).toBe('');
    expect(consumeSuppressedChange('cond-cross', 'corp_no', '')).toBe(true);
  });

  it('照会対象 API が 0 件のときは該当なし扱い・クリアをせずスキップ通知を出す', async () => {
    const condition = {
      ...getNewCondition(),
      id: 'cond-skip',
      corporateNumberFieldCode: 'corp_no',
      crossLookupInvoiceFromCorporate: false,
      clearOnNotFound: true,
      mappings: {
        ...getNewCondition().mappings,
        name: 'company_name',
      },
    };
    const common = {
      ...createDefaultCommonConfig(),
      applicationId: 'TESTAPPID0001',
      enableCorporateApi: false,
      enableInvoiceApi: true,
    };

    const record: KintoneRecordLike = {
      corp_no: { type: 'SINGLE_LINE_TEXT', value: '1180301018771' },
      company_name: { type: 'SINGLE_LINE_TEXT', value: '保護される社名' },
    };
    mockGetCurrentRecord.mockReturnValue({ record });

    await runAsyncLookupAndApply({
      common,
      condition,
      allConditions: [condition],
      triggerFieldCode: 'corp_no',
      rawValue: '1180301018771',
      parsed: {
        ok: true,
        kind: 'corporate',
        normalized: '1180301018771',
        digits13: '1180301018771',
        isCheckDigitValid: true,
      },
      fetcher: vi.fn(),
      fieldOptionsLoader: async () => ({}),
    });

    expect(record.company_name?.value).toBe('保護される社名');
    expect(mockSetCurrentRecord).not.toHaveBeenCalled();
    expect(mockToast.update).toHaveBeenCalledWith(
      'toast-1',
      expect.objectContaining({ type: 'info' })
    );
  });

  it('並行リクエストの順序が逆転しても古い応答が新しい結果を上書きしない', async () => {
    const condition = {
      ...getNewCondition(),
      id: 'cond-race',
      corporateNumberFieldCode: 'corp_no',
      crossLookupInvoiceFromCorporate: false,
      mappings: {
        ...getNewCondition().mappings,
        name: 'company_name',
      },
    };
    const common = {
      ...createDefaultCommonConfig(),
      applicationId: 'TESTAPPID0001',
      enableCorporateApi: true,
      enableInvoiceApi: false,
    };

    let resolveSlow!: () => void;
    const slowPromise = new Promise<void>((resolve) => {
      resolveSlow = resolve;
    });

    const record: KintoneRecordLike = {
      corp_no: { type: 'SINGLE_LINE_TEXT', value: '7000012050002' },
      company_name: { type: 'SINGLE_LINE_TEXT', value: '' },
    };
    mockGetCurrentRecord.mockReturnValue({ record });

    const fetcher: FetchLike = async (url) => {
      if (url.includes('1180301018771')) {
        await slowPromise;
        return { ok: true, status: 200, text: async () => SAMPLE_CORP_XML };
      }
      return {
        ok: true,
        status: 200,
        text: async () => `<?xml version="1.0" encoding="UTF-8"?>
<corporations><count>1</count><corporation>
  <corporateNumber>7000012050002</corporateNumber>
  <name>国税庁</name><kind>101</kind><latest>1</latest>
</corporation></corporations>`,
      };
    };

    const req1 = runAsyncLookupAndApply({
      common,
      condition,
      allConditions: [condition],
      triggerFieldCode: 'corp_no',
      rawValue: '1180301018771',
      parsed: {
        ok: true,
        kind: 'corporate',
        normalized: '1180301018771',
        digits13: '1180301018771',
        isCheckDigitValid: true,
      },
      fetcher,
      fieldOptionsLoader: async () => ({}),
    });

    const req2 = runAsyncLookupAndApply({
      common,
      condition,
      allConditions: [condition],
      triggerFieldCode: 'corp_no',
      rawValue: '7000012050002',
      parsed: {
        ok: true,
        kind: 'corporate',
        normalized: '7000012050002',
        digits13: '7000012050002',
        isCheckDigitValid: true,
      },
      fetcher,
      fieldOptionsLoader: async () => ({}),
    });

    await req2;
    expect(record.company_name?.value).toBe('国税庁');

    resolveSlow();
    await req1;
    // 遅れて返ってきた req1（トヨタ自動車）は破棄され、req2（国税庁）が維持される
    expect(record.company_name?.value).toBe('国税庁');
  });
});
