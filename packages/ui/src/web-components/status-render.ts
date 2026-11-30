// ─── Queue / Steps rendering ───────────────────────────────────
//
// 進行状況の描画 — 本文の Queue (縦のタスクリスト) と、上部に常駐する Steps クローム。
// 状態はアイコンと色で見せ、読み上げ用の状態文 (DialogTexts の status*Label) を添える。

import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { renderTaskIcon } from './icons';
import type { DialogState, DialogTexts, QueueItem, StepItem } from './types';

/** 状態文の文言。呼び出し側は既定値と重ねた (欠けの無い) 文言を渡す。 */
export type StatusTexts = Pick<
  Required<DialogTexts>,
  | 'statusDoneLabel'
  | 'statusActiveLabel'
  | 'statusPendingLabel'
  | 'statusSkippedLabel'
  | 'statusErrorLabel'
>;

/**
 * キューの表示グループ。完了 → 実行中 → 待機 の順に固める。
 *
 * キューは並列実行を許すので active は複数ありうる。宣言順のまま出すと、走っている
 * 項目が待機中の項目に埋もれて進行が読み取れない。段に分けておけば、active が何個
 * 残っていても「上から順に片付いている」ことがひと目で分かる。
 *
 * done/skipped/error は決着済みとして同じ段に置く (進捗カウンタの数え方と揃える)。
 * 逐次実行なら active より前は必ず決着済みなので、この並べ替えは何もしないのと同じ。
 */
const QUEUE_DISPLAY_ORDER: Record<QueueItem['status'], number> = {
  done: 0,
  skipped: 0,
  error: 0,
  active: 1,
  pending: 2,
};

/**
 * 表示順に並べ替える。`state.queues` は呼び出し側が宣言した順序のままにしておきたいので
 * 破壊せずコピーしてから並べる。`sort` は安定なので、同じ段の中では宣言順が保たれる。
 */
function sortQueueForDisplay(items: QueueItem[]): QueueItem[] {
  return [...items].sort((a, b) => QUEUE_DISPLAY_ORDER[a.status] - QUEUE_DISPLAY_ORDER[b.status]);
}

/** 並べ替え済みの配列を受け取る前提。 */
function getQueueWindow(items: QueueItem[]): { start: number; end: number } {
  const total = items.length;
  if (total <= 4) return { start: 0, end: total - 1 };

  // 並べ替え済みなので active は連続する。窓はそのブロックの中心に置く —
  // 並列実行で active が複数あっても、走っている項目が窓から外れない。
  // active がなければ最後の決着済み+1 (次の pending) = 進行の先端を中心とする。
  const firstActive = items.findIndex((i) => i.status === 'active');
  let centerIdx: number;
  if (firstActive >= 0) {
    const activeCount = items.filter((i) => i.status === 'active').length;
    centerIdx = firstActive + Math.floor((activeCount - 1) / 2);
  } else {
    const finishedStatuses = new Set<QueueItem['status']>(['done', 'skipped', 'error']);
    const lastFinishedIdx = items.reduce(
      (acc, item, i) => (finishedStatuses.has(item.status) ? i : acc),
      -1
    );
    centerIdx = lastFinishedIdx >= 0 ? Math.min(lastFinishedIdx + 1, total - 1) : 0;
  }

  // まず WINDOW=3 で両側に点々が出るかを判定する
  const s3 = Math.max(0, Math.min(centerIdx - 1, total - 3));
  const e3 = Math.min(total - 1, s3 + 2);
  const hasTop = s3 > 0;
  const hasBottom = e3 < total - 1;

  if (hasTop && hasBottom) {
    // 中間: 点々 + 3項目 + 点々 = 5行
    return { start: s3, end: e3 };
  }
  // 先頭または末尾: 点々なし側を4項目に拡張して常に 4項目 + 点々 = 5行
  if (!hasTop) {
    return { start: 0, end: 3 };
  }
  return { start: total - 4, end: total - 1 };
}

export function renderQueueList(items: QueueItem[], texts: StatusTexts): TemplateResult {
  const total = items.length;
  const ordered = sortQueueForDisplay(items);
  const { start, end } = getQueueWindow(ordered);
  const visible = ordered.slice(start, end + 1);

  const finishedStatuses = new Set<QueueItem['status']>(['done', 'skipped', 'error']);
  const doneCount = items.filter((i) => finishedStatuses.has(i.status)).length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  const topHidden = start;
  const bottomHidden = total - 1 - end;

  return html`
    <div class="queue-layout">
      <div class="queue-progress-v">
        <div class="queue-progress-track-v">
          <div class="queue-progress-fill-v" style="height: ${pct}%"></div>
        </div>
        <span class="queue-progress-count-v">${doneCount}/${total}</span>
      </div>
      <ul class="task-list">
        ${
          topHidden > 0
            ? html`<li class="queue-ellipsis" aria-hidden="true">
              <div class="queue-ellipsis-dots"><span></span><span></span><span></span></div>
              <span class="queue-ellipsis-badge">+${topHidden}</span>
            </li>`
            : nothing
        }
        ${repeat(
          visible,
          (item) => item.key,
          (item) => html`
            <li class="task-item" data-status=${item.status}>
              <span class="task-icon" aria-hidden="true">${renderTaskIcon(item.status)}</span>
              <span class="task-label" data-status=${item.status}>${item.label}</span>
              <span class="visually-hidden">${statusText(item.status, texts)}</span>
            </li>
          `
        )}
        ${
          bottomHidden > 0
            ? html`<li class="queue-ellipsis" aria-hidden="true">
              <div class="queue-ellipsis-dots"><span></span><span></span><span></span></div>
              <span class="queue-ellipsis-badge">+${bottomHidden}</span>
            </li>`
            : nothing
        }
      </ul>
    </div>
  `;
}

/**
 * ステップインジケータ。`card-body` の外 — つまり `keyed()` の外 — に描画され、
 * 本文がどう差し替わっても DOM が維持されるので、ドットとラベルは作り直されずに
 * CSS トランジションで状態だけが変化する。
 *
 * 実体は順序付きリスト。ドットは装飾なので aria-hidden にし、読み上げは
 * 各ステップのラベル + 現在位置を示す aria-current が担う。ステップ間を
 * つなぐ線は `.step-item::before` (CSS) — 等幅カラムの中心同士を結ぶ。
 */
export function renderStepsChrome(
  s: DialogState,
  texts: StatusTexts
): TemplateResult | typeof nothing {
  if (!s.steps.length) return nothing;

  const current: StepItem | undefined = s.steps[s.stepIndex];

  return html`
    <div class="steps-chrome">
      <ol class="steps-header">
        ${s.steps.map(
          (item, i) => html`
            <li
              class="step-item"
              data-status=${item.status}
              aria-current=${i === s.stepIndex ? 'step' : nothing}
            >
              <span class="step-dot" data-status=${item.status} aria-hidden="true"></span>
              <span
                class="step-label"
                id=${i === s.stepIndex ? 'dialog-step-label' : nothing}
                >${item.label}</span
              >
              ${stepStatusText(item, texts)}
            </li>
          `
        )}
      </ol>
      ${
        current
          ? html`<p class="steps-counter">${s.stepIndex + 1} / ${s.steps.length}</p>`
          : nothing
      }
    </div>
  `;
}

/** 状態はアイコンと色でしか見えないので、読み上げ用の文を添える。 */
function statusText(status: QueueItem['status'], t: StatusTexts): string {
  const labels: Record<QueueItem['status'], string> = {
    done: t.statusDoneLabel,
    active: t.statusActiveLabel,
    pending: t.statusPendingLabel,
    skipped: t.statusSkippedLabel,
    error: t.statusErrorLabel,
  };
  return labels[status];
}

/**
 * 実行中は aria-current が、未着手はその位置が伝えるので、決着した状態だけを添える。
 * 現在ステップでも決着していれば添える (failStep() は現在位置を動かさない)。状態文は
 * ラベル (#dialog-step-label、ダイアログの名前に使われる) とは別要素なので名前には混ざらない。
 */
function stepStatusText(item: StepItem, texts: StatusTexts): TemplateResult | typeof nothing {
  if (item.status === 'pending' || item.status === 'active') return nothing;
  return html`<span class="visually-hidden">${statusText(item.status, texts)}</span>`;
}
