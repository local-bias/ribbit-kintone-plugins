import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyPluginConfig, PluginCondition } from '@/schema/plugin-config';

// Both `./inline-record` and `@/lib/plugin` (via `restorePluginConfig`) transitively touch
// kintone JS API globals at module-load time, which only exist inside the real kintone
// runtime. Stub a minimal fake before importing anything that pulls them in.
globalThis.kintone = {
  $PLUGIN_ID: 'test-plugin-id',
  app: { getId: () => null },
  mobile: { app: { getId: () => null } },
  getLoginUser: () => ({ language: 'ja' }),
} as unknown as typeof kintone;

// `postParentMessage`/`installInlineCreateCancelGuard` check `window.parent === window` to
// detect "not running inside an iframe" and no-op. Simulate that (self-referencing `window`)
// so those calls short-circuit instead of throwing in this window-less Node test environment.
(globalThis as { window?: Window }).window = globalThis as unknown as Window;
(globalThis.window as unknown as { parent: unknown }).parent = globalThis.window;

const condition = {
  viewId: '1',
  initialView: 'dayGridMonth' as const,
  enablesAllDay: true,
  allDayOption: 'allDay',
  enablesNote: true,
  slotMaxTime: '24:00:00',
  slotMinTime: '0:00:00',
  colors: ['#fff'],
  calendarEvent: {
    inputTitleField: 'title',
    displayTitleField: '',
    startField: 'start',
    endField: 'end',
    allDayField: 'allDayField',
    noteField: 'note',
    categoryField: 'category',
    recurrenceField: 'recurrence',
    backgroundEventField: '',
    sortField: '',
    assigneeField: '',
  },
  id: 'condition-1',
  daysOfWeek: [1, 2, 3, 4, 5] as PluginCondition['daysOfWeek'],
  firstDay: 0,
  enablesRecurrence: true,
  editMode: 'detailed' as const,
  slotDuration: '00:30:00',
  scrollsToNow: false,
  visibleViews: [],
  enablesDragAndDrop: true,
  confirmsReschedule: false,
  preventsOverlap: false,
  showsLegend: false,
  enablesBackgroundEvent: false,
  backgroundEventOption: '',
  sortOrder: 'asc' as const,
};

const storedConfig: AnyPluginConfig = {
  version: 8,
  common: {},
  conditions: [condition],
};

vi.mock('@/lib/plugin', () => ({
  restorePluginConfig: () => ({ config: storedConfig }),
}));

const setLocation = (href: string) => {
  const url = new URL(href);
  (globalThis as { location?: Location }).location = url as unknown as Location;
};

/** `kintone.buildPageUrl`(テスト環境には存在しない)を差し替える。`undefined`で未提供の環境を再現する */
const setBuildPageUrl = (impl: ((page: string, params: object) => Promise<string>) | undefined) => {
  (globalThis.kintone as { buildPageUrl?: unknown }).buildPageUrl = impl;
};

beforeEach(() => {
  setLocation('https://example.cybozu.com/k/1/');
});

afterEach(() => {
  setBuildPageUrl(undefined);
});

const {
  buildInlineEditUrl,
  buildInlineCreateUrl,
  applyInlineCreateInitialValues,
  isInlineCreatePage,
  isInlineEditPage,
  CALENDAR_INLINE_CREATE_PARAM,
  CALENDAR_INLINE_EDIT_PARAM,
  shouldUseDetailedEditMode,
  canBuildMobilePageUrl,
  buildMobileInlineEditUrl,
  buildMobileInlineCreateUrl,
  INLINE_FRAME_NAME,
  isInlineEditFrame,
  isInlineCreateFrame,
  shouldTreatDetailShowAsEditCancel,
  shouldUseDetailViewMode,
  usesKintoneRecordScreen,
  buildInlineViewUrl,
  buildMobileInlineViewUrl,
  CALENDAR_INLINE_VIEW_PARAM,
  isInlineViewFrame,
  isInlineViewPage,
  isValidRecordId,
  INLINE_MESSAGE,
  isCancelGuardHistoryState,
  shouldTreatPopStateAsCreateCancel,
  isMobileCreateContext,
  isMobileCreateCancelTarget,
  hasCreateValidationError,
} = await import('./inline-record');

describe('isInlineEditFrame / isInlineCreateFrame', () => {
  afterEach(() => {
    window.name = '';
  });

  it('detects the frame from the marker query param on the initial URL', () => {
    setLocation('https://example.cybozu.com/k/m/1/show?record=1&calendar_inline_edit=1');
    expect(isInlineEditFrame()).toBe(true);
    expect(isInlineCreateFrame()).toBe(false);
  });

  it('keeps detecting the frame by its name after navigating to a URL without the marker', () => {
    setLocation('https://example.cybozu.com/k/m/1/show?record=1');
    expect(isInlineEditFrame()).toBe(false);

    window.name = INLINE_FRAME_NAME.edit;
    expect(isInlineEditFrame()).toBe(true);
    expect(isInlineCreateFrame()).toBe(false);

    window.name = INLINE_FRAME_NAME.create;
    expect(isInlineCreateFrame()).toBe(true);
    expect(isInlineEditFrame()).toBe(false);
  });

  it('detects the detail view frame by its marker or name, separately from the edit frame', () => {
    setLocation('https://example.cybozu.com/k/1/show?calendar_inline_view=1#record=1');
    expect(isInlineViewPage()).toBe(true);
    expect(isInlineViewFrame()).toBe(true);
    expect(isInlineEditFrame()).toBe(false);

    // 詳細画面から編集画面へ遷移した後も、詳細表示のiframe内であることを判定できる
    setLocation('https://example.cybozu.com/k/1/show#record=1&mode=edit');
    window.name = INLINE_FRAME_NAME.view;
    expect(isInlineViewPage()).toBe(false);
    expect(isInlineViewFrame()).toBe(true);
    expect(isInlineEditFrame()).toBe(false);
    expect(isInlineCreateFrame()).toBe(false);
  });
});

describe('shouldTreatDetailShowAsEditCancel', () => {
  it('ignores a detail screen shown before the edit screen on the initial URL', () => {
    expect(
      shouldTreatDetailShowAsEditCancel({ hasShownEditScreen: false, isOnInitialInlineUrl: true })
    ).toBe(false);
  });

  it('treats a detail screen after the edit screen as a cancel', () => {
    expect(
      shouldTreatDetailShowAsEditCancel({ hasShownEditScreen: true, isOnInitialInlineUrl: true })
    ).toBe(true);
  });

  it('treats a detail screen after leaving the initial URL as a cancel', () => {
    expect(
      shouldTreatDetailShowAsEditCancel({ hasShownEditScreen: false, isOnInitialInlineUrl: false })
    ).toBe(true);
  });
});

describe('shouldUseDetailedEditMode', () => {
  it('uses the detailed (iframe) edit mode on desktop when configured', () => {
    expect(
      shouldUseDetailedEditMode({
        editMode: 'detailed',
        isMobile: false,
        canBuildMobilePageUrl: false,
      })
    ).toBe(true);
  });

  it('uses the detailed edit mode on mobile when the mobile page URL can be built', () => {
    expect(
      shouldUseDetailedEditMode({
        editMode: 'detailed',
        isMobile: true,
        canBuildMobilePageUrl: true,
      })
    ).toBe(true);
  });

  it('falls back to the simple dialog on mobile when kintone.buildPageUrl is unavailable', () => {
    // PC版のURLをモバイルで開くとkintoneがCB_VA01エラーを表示するため、モバイル版のURLを
    // 組み立てられない環境では簡易編集にフォールバックする
    expect(
      shouldUseDetailedEditMode({
        editMode: 'detailed',
        isMobile: true,
        canBuildMobilePageUrl: false,
      })
    ).toBe(false);
  });

  it('never uses the detailed edit mode when simple mode or no mode is configured', () => {
    expect(
      shouldUseDetailedEditMode({ editMode: 'simple', isMobile: true, canBuildMobilePageUrl: true })
    ).toBe(false);
    expect(
      shouldUseDetailedEditMode({
        editMode: undefined,
        isMobile: false,
        canBuildMobilePageUrl: true,
      })
    ).toBe(false);
  });
});

describe('usesKintoneRecordScreen', () => {
  it('uses the kintone standard add/edit screen in both the detailed edit and detail view modes', () => {
    expect(usesKintoneRecordScreen('detailed')).toBe(true);
    expect(usesKintoneRecordScreen('detailView')).toBe(true);
    expect(usesKintoneRecordScreen('simple')).toBe(false);
    expect(usesKintoneRecordScreen(undefined)).toBe(false);
  });
});

describe('shouldUseDetailViewMode', () => {
  it('opens the detail screen on click only in the detail view mode', () => {
    expect(
      shouldUseDetailViewMode({
        editMode: 'detailView',
        isMobile: false,
        canBuildMobilePageUrl: false,
      })
    ).toBe(true);
    expect(
      shouldUseDetailViewMode({
        editMode: 'detailed',
        isMobile: false,
        canBuildMobilePageUrl: true,
      })
    ).toBe(false);
    expect(
      shouldUseDetailViewMode({ editMode: 'simple', isMobile: false, canBuildMobilePageUrl: true })
    ).toBe(false);
  });

  it('adds and edits schedules on the kintone standard screen in the detail view mode', () => {
    expect(
      shouldUseDetailedEditMode({
        editMode: 'detailView',
        isMobile: false,
        canBuildMobilePageUrl: false,
      })
    ).toBe(true);
  });

  it('falls back to the simple dialog on mobile when kintone.buildPageUrl is unavailable', () => {
    expect(
      shouldUseDetailViewMode({
        editMode: 'detailView',
        isMobile: true,
        canBuildMobilePageUrl: true,
      })
    ).toBe(true);
    expect(
      shouldUseDetailViewMode({
        editMode: 'detailView',
        isMobile: true,
        canBuildMobilePageUrl: false,
      })
    ).toBe(false);
    expect(
      shouldUseDetailedEditMode({
        editMode: 'detailView',
        isMobile: true,
        canBuildMobilePageUrl: false,
      })
    ).toBe(false);
  });
});

describe('isValidRecordId', () => {
  it('accepts only positive integer strings received via postMessage', () => {
    expect(isValidRecordId('1')).toBe(true);
    expect(isValidRecordId('123456')).toBe(true);
    expect(isValidRecordId('0')).toBe(false);
    expect(isValidRecordId('')).toBe(false);
    expect(isValidRecordId('1 or 1=1')).toBe(false);
    expect(isValidRecordId('../1')).toBe(false);
    expect(isValidRecordId(1)).toBe(false);
    expect(isValidRecordId(undefined)).toBe(false);
  });
});

describe('buildInlineViewUrl', () => {
  it('builds a pathname-relative show URL without the edit mode', () => {
    expect(buildInlineViewUrl('42')).toBe('/k/1/show?calendar_inline_view=1#record=42');
  });
});

describe('buildMobileInlineViewUrl', () => {
  it('requests the mobile detail page URL and appends the inline-view marker', async () => {
    const buildPageUrl = vi.fn(async () => 'https://example.cybozu.com/k/m/1/show?record=42');
    setBuildPageUrl(buildPageUrl);

    const url = await buildMobileInlineViewUrl({ appId: '1', recordId: '42' });

    expect(buildPageUrl).toHaveBeenCalledWith('APP_DETAIL_MOBILE', { appId: '1', recordId: '42' });
    const parsed = new URL(url);
    expect(parsed.pathname).toBe('/k/m/1/show');
    expect(parsed.searchParams.get('record')).toBe('42');
    expect(parsed.searchParams.get(CALENDAR_INLINE_VIEW_PARAM)).toBe('1');
  });

  it('rejects a URL on a different origin', async () => {
    setBuildPageUrl(async () => 'https://evil.example.com/k/m/1/show?record=42');
    await expect(buildMobileInlineViewUrl({ appId: '1', recordId: '42' })).rejects.toThrow();
  });
});

describe('canBuildMobilePageUrl', () => {
  it('reports whether kintone.buildPageUrl exists', () => {
    expect(canBuildMobilePageUrl()).toBe(false);
    setBuildPageUrl(async () => '');
    expect(canBuildMobilePageUrl()).toBe(true);
  });
});

describe('buildMobileInlineEditUrl', () => {
  it('requests the mobile edit page URL and appends the inline-edit marker', async () => {
    const buildPageUrl = vi.fn(
      async () => 'https://example.cybozu.com/k/m/1/show?record=42#mode=edit'
    );
    setBuildPageUrl(buildPageUrl);

    const url = await buildMobileInlineEditUrl({ appId: '1', recordId: '42' });

    expect(buildPageUrl).toHaveBeenCalledWith('APP_EDIT_MOBILE', { appId: '1', recordId: '42' });
    const parsed = new URL(url);
    expect(parsed.pathname).toBe('/k/m/1/show');
    expect(parsed.searchParams.get('record')).toBe('42');
    expect(parsed.searchParams.get(CALENDAR_INLINE_EDIT_PARAM)).toBe('1');
    expect(parsed.hash).toBe('#mode=edit');
  });

  it('resolves a relative URL against the current origin', async () => {
    setBuildPageUrl(async () => '/k/m/1/show?record=42#mode=edit');
    const url = await buildMobileInlineEditUrl({ appId: '1', recordId: '42' });
    expect(new URL(url).origin).toBe('https://example.cybozu.com');
  });

  it('rejects a URL on a different origin', async () => {
    setBuildPageUrl(async () => 'https://evil.example.com/k/m/1/show?record=42');
    await expect(buildMobileInlineEditUrl({ appId: '1', recordId: '42' })).rejects.toThrow();
  });

  it('rejects when kintone.buildPageUrl is unavailable', async () => {
    await expect(buildMobileInlineEditUrl({ appId: '1', recordId: '42' })).rejects.toThrow();
  });
});

describe('buildMobileInlineCreateUrl', () => {
  it('requests the mobile create page URL and carries the initial values', async () => {
    const buildPageUrl = vi.fn(async () => 'https://example.cybozu.com/k/m/1/edit');
    setBuildPageUrl(buildPageUrl);

    const url = await buildMobileInlineCreateUrl({
      appId: '1',
      condition,
      initialValues: [{ fieldCode: 'start', value: '2026-07-14' }],
    });

    expect(buildPageUrl).toHaveBeenCalledWith('APP_CREATE_MOBILE', { appId: '1' });
    const parsed = new URL(url);
    expect(parsed.pathname).toBe('/k/m/1/edit');
    expect(parsed.searchParams.get(CALENDAR_INLINE_CREATE_PARAM)).toBe('1');
    expect(parsed.searchParams.get('calendar_inline_create_condition')).toBe('condition-1');
    expect(JSON.parse(parsed.searchParams.get('calendar_inline_create_values')!)).toEqual([
      { fieldCode: 'start', value: '2026-07-14' },
    ]);
  });
});

describe('buildInlineEditUrl', () => {
  it('builds a pathname-relative show URL in edit mode with the record id in the hash', () => {
    const url = buildInlineEditUrl('42');
    expect(url).toBe('/k/1/show?calendar_inline_edit=1#record=42&mode=edit');
  });
});

describe('buildInlineCreateUrl', () => {
  it('round-trips initial values through the URL', () => {
    const url = buildInlineCreateUrl({
      condition,
      initialValues: [
        { fieldCode: 'start', value: '2026-07-14' },
        { fieldCode: 'end', value: '2026-07-15' },
      ],
    });

    expect(url.startsWith('/k/1/edit?')).toBe(true);
    const search = new URLSearchParams(url.split('?')[1]);
    expect(search.get(CALENDAR_INLINE_CREATE_PARAM)).toBe('1');
    expect(search.get('calendar_inline_create_condition')).toBe('condition-1');
    expect(JSON.parse(search.get('calendar_inline_create_values')!)).toEqual([
      { fieldCode: 'start', value: '2026-07-14' },
      { fieldCode: 'end', value: '2026-07-15' },
    ]);
  });

  it('drops the note field first when the serialized payload exceeds the URL length cap', () => {
    const longNote = 'a'.repeat(9000);
    const url = buildInlineCreateUrl({
      condition,
      initialValues: [
        { fieldCode: 'start', value: '2026-07-14' },
        { fieldCode: 'note', value: longNote },
      ],
    });

    const search = new URLSearchParams(url.split('?')[1]);
    const values = JSON.parse(search.get('calendar_inline_create_values')!);
    expect(values).toEqual([{ fieldCode: 'start', value: '2026-07-14' }]);
  });
});

describe('isInlineEditPage / isInlineCreatePage', () => {
  it('detects the marker query params', () => {
    setLocation('https://example.cybozu.com/k/1/show?calendar_inline_edit=1');
    expect(isInlineEditPage()).toBe(true);
    expect(isInlineCreatePage()).toBe(false);

    setLocation('https://example.cybozu.com/k/1/edit?calendar_inline_create=1');
    expect(isInlineCreatePage()).toBe(true);
    expect(isInlineEditPage()).toBe(false);
  });
});

describe('applyInlineCreateInitialValues', () => {
  const buildEvent = () => ({
    record: {
      title: { value: '' },
      start: { value: '' },
      end: { value: '' },
      allDayField: { value: [] },
      note: { value: '' },
      category: { value: '' },
      recurrence: { value: '' },
      other: { value: '' },
    },
  });

  it('is a no-op outside an inline-create page', () => {
    setLocation('https://example.cybozu.com/k/1/edit');
    const event = buildEvent();
    applyInlineCreateInitialValues(event);
    expect(event.record.title.value).toBe('');
  });

  it('applies only allowlisted, validated fields from the query param', () => {
    const values = [
      { fieldCode: 'title', value: 'hello' },
      { fieldCode: 'start', value: '2026-07-14' },
      { fieldCode: 'end', value: '2026-07-14T10:00:00+09:00' },
      { fieldCode: 'allDayField', value: ['allDay'] },
      { fieldCode: 'recurrence', value: '' },
      // not in the condition's field mapping at all -> must be ignored
      { fieldCode: 'other', value: 'should not apply' },
    ];
    setLocation(
      `https://example.cybozu.com/k/1/edit?calendar_inline_create=1&calendar_inline_create_condition=condition-1&calendar_inline_create_values=${encodeURIComponent(JSON.stringify(values))}`
    );

    const event = buildEvent();
    applyInlineCreateInitialValues(event);

    expect(event.record.title.value).toBe('hello');
    expect(event.record.start.value).toBe('2026-07-14');
    expect(event.record.end.value).toBe('2026-07-14T10:00:00+09:00');
    expect(event.record.allDayField.value).toEqual(['allDay']);
    expect(event.record.recurrence.value).toBe('');
    expect(event.record.other.value).toBe('');
  });

  it('rejects a malformed date value for a date field', () => {
    const values = [{ fieldCode: 'start', value: 'not-a-date' }];
    setLocation(
      `https://example.cybozu.com/k/1/edit?calendar_inline_create=1&calendar_inline_create_condition=condition-1&calendar_inline_create_values=${encodeURIComponent(JSON.stringify(values))}`
    );

    const event = buildEvent();
    applyInlineCreateInitialValues(event);
    expect(event.record.start.value).toBe('');
  });

  it('rejects an oversized values payload', () => {
    const values = [{ fieldCode: 'title', value: 'a'.repeat(9000) }];
    setLocation(
      `https://example.cybozu.com/k/1/edit?calendar_inline_create=1&calendar_inline_create_condition=condition-1&calendar_inline_create_values=${encodeURIComponent(JSON.stringify(values))}`
    );

    const event = buildEvent();
    applyInlineCreateInitialValues(event);
    expect(event.record.title.value).toBe('');
  });

  it('rejects a malformed JSON payload without throwing', () => {
    setLocation(
      'https://example.cybozu.com/k/1/edit?calendar_inline_create=1&calendar_inline_create_condition=condition-1&calendar_inline_create_values=not-json'
    );

    const event = buildEvent();
    expect(() => applyInlineCreateInitialValues(event)).not.toThrow();
    expect(event.record.title.value).toBe('');
  });
});

describe('isMobileCreateContext', () => {
  const originalMobile = globalThis.kintone.mobile;

  afterEach(() => {
    globalThis.kintone.app.getId = () => null;
    (globalThis.kintone as { mobile?: unknown }).mobile = originalMobile;
    globalThis.kintone.mobile.app.getId = () => null;
  });

  it('prefers the event type prefix when provided', () => {
    setLocation('https://example.cybozu.com/k/1/edit?calendar_inline_create=1');
    expect(isMobileCreateContext('mobile.app.record.create.show')).toBe(true);
    expect(isMobileCreateContext('app.record.create.show')).toBe(false);
  });

  it('falls back to the URL pathname and kintone mobile app id when event type is omitted', () => {
    setLocation('https://example.cybozu.com/k/m/1/edit?calendar_inline_create=1');
    expect(isMobileCreateContext()).toBe(true);

    setLocation('https://example.cybozu.com/k/guest/5/m/1/edit?calendar_inline_create=1');
    expect(isMobileCreateContext()).toBe(true);

    setLocation('https://example.cybozu.com/k/1/edit?calendar_inline_create=1');
    expect(isMobileCreateContext()).toBe(false);

    (globalThis.kintone as { mobile?: unknown }).mobile = undefined;
    expect(isMobileCreateContext()).toBe(false);

    (globalThis.kintone as { mobile?: unknown }).mobile = originalMobile;
    globalThis.kintone.mobile.app.getId = () => 1;
    expect(isMobileCreateContext()).toBe(true);
  });
});

describe('shouldTreatPopStateAsCreateCancel', () => {
  const guardHref = 'https://example.cybozu.com/k/1/edit?calendar_inline_create=1';

  it('treats popstate back to the pre-guard state on the same URL as cancel', () => {
    expect(
      shouldTreatPopStateAsCreateCancel({
        isSubmitting: false,
        historyState: null,
        currentHref: guardHref,
        guardHref,
      })
    ).toBe(true);
  });

  it('ignores popstate while the record is being submitted', () => {
    expect(
      shouldTreatPopStateAsCreateCancel({
        isSubmitting: true,
        historyState: null,
        currentHref: guardHref,
        guardHref,
      })
    ).toBe(false);
  });

  it('ignores popstate when returning to the guard state itself', () => {
    const guardState = { calendarInlineCreateCancelGuard: true };
    expect(isCancelGuardHistoryState(guardState)).toBe(true);
    expect(
      shouldTreatPopStateAsCreateCancel({
        isSubmitting: false,
        historyState: guardState,
        currentHref: guardHref,
        guardHref,
      })
    ).toBe(false);
  });

  it('ignores popstate caused by a hash or URL change', () => {
    expect(
      shouldTreatPopStateAsCreateCancel({
        isSubmitting: false,
        historyState: null,
        currentHref: `${guardHref}#hash`,
        guardHref,
      })
    ).toBe(false);
  });
});

describe('hasCreateValidationError', () => {
  it('detects record-level, field-level, and subtable-row validation errors', () => {
    expect(hasCreateValidationError({ error: 'error', record: {} })).toBe(true);
    expect(hasCreateValidationError({ record: { title: { error: 'required' } } })).toBe(true);
    expect(
      hasCreateValidationError({
        record: {
          items: {
            type: 'SUBTABLE',
            value: [{ value: { col: { value: '', error: 'invalid row' } } }],
          },
        },
      })
    ).toBe(true);
    expect(
      hasCreateValidationError({
        record: {
          items: {
            type: 'SUBTABLE',
            value: [{ value: { col: { value: 'ok', error: null } } }],
          },
        },
      })
    ).toBe(false);
    expect(hasCreateValidationError({ record: { title: { error: null } } })).toBe(false);
    expect(hasCreateValidationError({})).toBe(false);
  });
});

describe('isMobileCreateCancelTarget', () => {
  const fakeElement = (matchedSelectors: string[]) => ({
    closest: (selector: string) =>
      selector
        .split(',')
        .map((s) => s.trim())
        .some((s) => matchedSelectors.includes(s))
        ? {}
        : null,
  });

  it('matches mobile record edit toolbar cancel buttons and their child nodes', () => {
    const cancelButton = fakeElement(['.gaia-mobile-v2-app-record-edittoolbar-cancel']);
    expect(isMobileCreateCancelTarget(cancelButton as unknown as EventTarget)).toBe(true);
    expect(
      isMobileCreateCancelTarget({ parentElement: cancelButton } as unknown as EventTarget)
    ).toBe(true);
    expect(
      isMobileCreateCancelTarget(
        fakeElement(['.gaia-mobile-v2-app-record-cancel']) as unknown as EventTarget
      )
    ).toBe(true);
  });

  it('does not match save buttons or bottomsheet cancel buttons', () => {
    expect(
      isMobileCreateCancelTarget(
        fakeElement(['.gaia-mobile-v2-app-record-save']) as unknown as EventTarget
      )
    ).toBe(false);
    expect(
      isMobileCreateCancelTarget(
        fakeElement(['.gaia-mobile-v2-bottomsheet-cancel']) as unknown as EventTarget
      )
    ).toBe(false);
    expect(isMobileCreateCancelTarget(null)).toBe(false);
  });
});

describe('inline create cancel guard integration (mobile vs desktop)', () => {
  const originalParent = window.parent;
  const originalHistory = globalThis.history;
  const originalAddEventListener = window.addEventListener;

  let listeners: Map<string, Array<(event: unknown) => void>>;
  let postMessage: ReturnType<typeof vi.fn>;
  let pushState: ReturnType<typeof vi.fn>;
  let currentHistoryState: unknown;

  const dispatchWindowEvent = (type: string, event: unknown) => {
    for (const handler of listeners.get(type) ?? []) {
      handler(event);
    }
  };

  beforeEach(() => {
    vi.resetModules();
    listeners = new Map();
    postMessage = vi.fn();
    currentHistoryState = null;
    pushState = vi.fn((state: unknown) => {
      currentHistoryState = state;
    });

    (window as unknown as { parent: unknown }).parent = { postMessage };
    (window as unknown as { addEventListener: unknown }).addEventListener = (
      type: string,
      handler: (event: unknown) => void
    ) => {
      const list = listeners.get(type) ?? [];
      list.push(handler);
      listeners.set(type, list);
    };
    (globalThis as { history?: unknown }).history = {
      get state() {
        return currentHistoryState;
      },
      pushState,
    };
  });

  afterEach(() => {
    (window as unknown as { parent: unknown }).parent = originalParent;
    (window as unknown as { addEventListener: unknown }).addEventListener =
      originalAddEventListener;
    (globalThis as { history?: unknown }).history = originalHistory;
  });

  it('on mobile, does not pushState or close on popstate, and closes only on mobile cancel button click', async () => {
    setLocation('https://example.cybozu.com/k/m/1/edit?calendar_inline_create=1');
    const mod = await import('./inline-record');

    mod.applyInlineCreateInitialValues({
      type: 'mobile.app.record.create.show',
      record: { title: { value: '' } },
    });

    expect(pushState).not.toHaveBeenCalled();

    // Even if kintone mobile triggers popstate while saving, the dialog must not be cancelled.
    dispatchWindowEvent('popstate', { state: null });
    expect(postMessage).not.toHaveBeenCalled();

    // Clicking the save button must not cancel the dialog.
    const saveClick = {
      target: { closest: () => null },
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      stopImmediatePropagation: vi.fn(),
    };
    dispatchWindowEvent('click', saveClick);
    expect(saveClick.preventDefault).not.toHaveBeenCalled();
    expect(postMessage).not.toHaveBeenCalled();

    // Clicking the mobile toolbar cancel button consumes the event and notifies the parent.
    const cancelClick = {
      target: {
        closest: (selector: string) =>
          selector.includes('.gaia-mobile-v2-app-record-edittoolbar-cancel') ? {} : null,
      },
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      stopImmediatePropagation: vi.fn(),
    };
    dispatchWindowEvent('click', cancelClick);
    expect(cancelClick.preventDefault).toHaveBeenCalledTimes(1);
    expect(cancelClick.stopPropagation).toHaveBeenCalledTimes(1);
    expect(cancelClick.stopImmediatePropagation).toHaveBeenCalledTimes(1);
    expect(postMessage).toHaveBeenCalledWith(
      { type: INLINE_MESSAGE.createCancelled, recordId: undefined, appId: undefined },
      'https://example.cybozu.com'
    );
  });

  it('on desktop, ignores popstate while submitting and allows cancel otherwise', async () => {
    setLocation('https://example.cybozu.com/k/1/edit?calendar_inline_create=1');
    const mod = await import('./inline-record');

    mod.applyInlineCreateInitialValues({
      type: 'app.record.create.show',
      record: { title: { value: '' } },
    });

    expect(pushState).toHaveBeenCalledTimes(1);

    // Submitting suppresses popstate cancellation while re-pushing the guard entry.
    mod.markInlineCreateSubmitting({ record: { title: { error: null } } });
    dispatchWindowEvent('popstate', { state: null });
    expect(postMessage).not.toHaveBeenCalled();
    expect(pushState).toHaveBeenCalledTimes(2);

    // Clicking desktop cancel button clears the submitting guard so the subsequent popstate cancels.
    dispatchWindowEvent('click', {
      target: {
        closest: (selector: string) =>
          selector.includes('.gaia-ui-actionmenu-cancel') ? {} : null,
      },
    });
    dispatchWindowEvent('popstate', { state: null });
    expect(postMessage).toHaveBeenCalledWith(
      { type: INLINE_MESSAGE.createCancelled, recordId: undefined, appId: undefined },
      'https://example.cybozu.com'
    );
  });

  it('on desktop, does not suppress cancel when create.submit has a validation error', async () => {
    setLocation('https://example.cybozu.com/k/1/edit?calendar_inline_create=1');
    const mod = await import('./inline-record');

    mod.applyInlineCreateInitialValues({
      type: 'app.record.create.show',
      record: { title: { value: '' } },
    });

    mod.markInlineCreateSubmitting({ error: 'validation failed' });
    dispatchWindowEvent('popstate', { state: null });
    expect(postMessage).toHaveBeenCalledTimes(1);
  });
});
