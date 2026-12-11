import { createStore, Provider } from 'jotai';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ArchiveBuildProgress } from '@/archive-writer';
import { exportProgressAtom } from '../states/wizard';
import StepProgress, { deriveStepProgressView } from './step-progress';

const baseProgress = (overrides: Partial<ArchiveBuildProgress>): ArchiveBuildProgress => ({
  phase: 'records',
  appIndex: 0,
  totalApps: 3,
  currentAppName: '顧客マスタ',
  recordsFetched: 0,
  recordsExpected: 100,
  attachmentsDone: 0,
  attachmentsTotal: 0,
  ...overrides,
});

describe('deriveStepProgressView', () => {
  it('初期状態（progress=null）でも全スロットに非空の表示データを返し詳細バーを不確定表示にする', () => {
    const view = deriveStepProgressView(null, 4);

    expect(view.phaseLabel).toBe('アーカイブ作成を準備しています...');
    expect(view.appPrefix).toBe('対象アプリ 4 件を準備しています...');
    expect(view.appName).toBeNull();
    expect(view.overallRatio).toBe(5);
    expect(view.detailBar).toEqual({
      label: '保存先と処理環境を初期化中',
      detail: '準備中',
      value: 0,
      indeterminate: true,
    });
  });

  it('records フェーズで期待件数がある場合は確定進捗を返す', () => {
    const view = deriveStepProgressView(
      baseProgress({ phase: 'records', recordsFetched: 50, recordsExpected: 200 }),
      3
    );

    expect(view.appPrefix).toBe('アプリ 1 / 3：');
    expect(view.appName).toBe('顧客マスタ');
    expect(view.detailBar).toEqual({
      label: 'レコード取得: 50 / 200 件',
      detail: '25%',
      value: 25,
      indeterminate: false,
    });
  });

  it('records フェーズで期待件数が 0 件の場合は 100% 確定進捗を返す', () => {
    const view = deriveStepProgressView(
      baseProgress({ phase: 'records', recordsFetched: 0, recordsExpected: 0 }),
      3
    );

    expect(view.detailBar).toEqual({
      label: 'レコード取得: 0 / 0 件',
      detail: '100%',
      value: 100,
      indeterminate: false,
    });
  });

  it('records フェーズで期待件数が不明（null）の場合は不確定進捗を返す', () => {
    const view = deriveStepProgressView(
      baseProgress({ phase: 'records', recordsFetched: 120, recordsExpected: null }),
      3
    );

    expect(view.detailBar).toEqual({
      label: 'レコード取得: 120 件',
      detail: '取得中',
      value: 0,
      indeterminate: true,
    });
  });

  it('非 finalizing フェーズでアプリ名が空でも完了メッセージにはならない', () => {
    const view = deriveStepProgressView(
      baseProgress({ phase: 'records', appIndex: 1, totalApps: 3, currentAppName: '' }),
      3
    );

    expect(view.appPrefix).toBe('アプリ 2 / 3 を処理中');
    expect(view.appName).toBeNull();
  });

  it('attachments フェーズでは添付件数の確定進捗を返す', () => {
    const view = deriveStepProgressView(
      baseProgress({
        phase: 'attachments',
        attachmentsDone: 3,
        attachmentsTotal: 10,
      }),
      3
    );

    expect(view.detailBar).toEqual({
      label: '添付ファイル: 3 / 10 件',
      detail: '30%',
      value: 30,
      indeterminate: false,
    });
  });

  it('sqlite / metadata / finalizing フェーズでも詳細バーとアプリ行を維持する', () => {
    const sqliteView = deriveStepProgressView(
      baseProgress({ phase: 'sqlite', recordsFetched: 1200 }),
      3
    );
    expect(sqliteView.detailBar.indeterminate).toBe(true);
    expect(sqliteView.detailBar.label).toContain('1,200');
    expect(sqliteView.detailBar.detail).toBe('処理中');

    const metadataView = deriveStepProgressView(baseProgress({ phase: 'metadata' }), 3);
    expect(metadataView.detailBar.indeterminate).toBe(true);
    expect(metadataView.detailBar.label.length).toBeGreaterThan(0);
    expect(metadataView.detailBar.detail).toBe('処理中');

    const finalizingView = deriveStepProgressView(
      baseProgress({
        phase: 'finalizing',
        appIndex: 3,
        totalApps: 3,
        currentAppName: '',
      }),
      3
    );
    expect(finalizingView.overallRatio).toBe(100);
    expect(finalizingView.appPrefix).toBe('全 3 アプリのデータ処理が完了しました');
    expect(finalizingView.appName).toBeNull();
    expect(finalizingView.detailBar.indeterminate).toBe(true);
    expect(finalizingView.detailBar.label.length).toBeGreaterThan(0);
    expect(finalizingView.detailBar.detail).toBe('仕上げ中');
  });
});

describe('StepProgress 描画構造の不変性', () => {
  it.each<Array<ArchiveBuildProgress | null>>([
    [null],
    [baseProgress({ phase: 'records', recordsFetched: 10, recordsExpected: 100 })],
    [baseProgress({ phase: 'attachments', attachmentsDone: 2, attachmentsTotal: 5 })],
    [baseProgress({ phase: 'sqlite', recordsFetched: 100 })],
    [baseProgress({ phase: 'metadata', recordsFetched: 100 })],
    [baseProgress({ phase: 'finalizing', appIndex: 3, totalApps: 3, currentAppName: '' })],
  ])('すべてのフェーズでプログレスバー2本とライブ見出しが常に描画される (%#)', (progress) => {
    const store = createStore();
    store.set(exportProgressAtom, progress);

    const html = renderToStaticMarkup(
      <Provider store={store}>
        <StepProgress />
      </Provider>
    );

    const progressBars = html.match(/role="progressbar"/g) ?? [];
    expect(progressBars).toHaveLength(2);
    expect(html).toContain('aria-live="polite"');
  });
});
