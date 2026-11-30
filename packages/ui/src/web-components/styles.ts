import { css } from 'lit';

export const overlayStyles = css`
  :host {
    /* ─── Customizable CSS Variables ─── */
    --dialog-font-family:
      'Yu Gothic Medium', '游ゴシック', YuGothic, 'メイリオ', 'Hiragino Kaku Gothic ProN', Meiryo,
      sans-serif;
    --dialog-text-color: #356;
    --dialog-font-size: 15px;
    --dialog-font-size-desktop: 17px;
    --dialog-z-index: 1000;
    --dialog-backdrop-color: rgb(255 255 255 / 0.73);
    --dialog-backdrop-blur: 4px;
    --dialog-transition-duration: 280ms;

    /* Card */
    --dialog-card-bg: #fff;
    --dialog-card-border: #f3f4f6;
    --dialog-card-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);
    --dialog-card-radius: 4px;
    --dialog-card-width: 400px;
    --dialog-alert-width: 480px;
    /* 幅トークン (sm / md / lg / xl / full) の実寸 */
    --dialog-width-sm: 320px;
    --dialog-width-md: 400px;
    --dialog-width-lg: 500px;
    --dialog-width-xl: 720px;
    --dialog-width-full: 100%;
    --dialog-card-min-height: 200px;
    /* ビューポートに対するカードの上限高さ (backdrop = 表示領域の 100%)。 */
    --dialog-card-max-height: 100%;
    /* 640px 以上でカードとビューポート端の間に確保する余白。 */
    --dialog-viewport-gutter: 16px;
    --dialog-card-padding: 24px;
    --dialog-card-padding-desktop: 32px;
    /*
     * カード内のネイティブ UI (select の一覧・日付ピッカー・スクロールバー) の配色。
     * カードの配色は既定でライトなので、ページがダークでも揃える。カードをダークに
     * テーマするときは dark にする。
     */
    --dialog-color-scheme: light;

    /* Colors */
    --dialog-primary: #3b82f6;
    --dialog-primary-hover: #2563eb;
    --dialog-success: #22c55e;
    --dialog-error: #ef4444;
    --dialog-warning: #f59e0b;
    --dialog-info: #3b82f6;
    --dialog-title-color: #1f2937;
    --dialog-label-color: #111827;
    --dialog-alert-label-color: #0f172a;
    --dialog-description-color: #4b5563;
    --dialog-muted-color: #6b7280;
    --dialog-subtle-color: #9ca3af;
    --dialog-task-pending-color: #d1d5db;

    /* Progress */
    --dialog-progress-height: 2px;
    --dialog-progress-color: var(--dialog-primary-hover);
    --dialog-progress-transition: all 350ms ease;

    /* Button */
    --dialog-btn-radius: 6px;
    --dialog-btn-padding: 8px 24px;
    --dialog-btn-font-size: 15px;
    --dialog-btn-confirm-color: #fff;
    --dialog-btn-cancel-bg: #f3f4f6;
    --dialog-btn-cancel-color: #374151;
    --dialog-btn-cancel-hover-bg: #e5e7eb;
    --dialog-btn-prev-hover-bg: #f9fafb;
    --dialog-btn-prev-hover-border: #9ca3af;

    /* Steps */
    --dialog-step-label-size: 12px;
    --dialog-step-label-color: var(--dialog-muted-color);
    --dialog-step-line-color: #e5e7eb;
    --dialog-step-dot-color: #d1d5db;

    /* Spinner */
    --dialog-spinner-size: 60px;
    --dialog-spinner-track: rgb(59 130 246 / 0.2);
    --dialog-spinner-arc: var(--dialog-primary);

    /* Form */
    --dialog-form-width: 500px;
    --dialog-form-max-height: 60vh;
    --dialog-form-gap: 16px;
    --dialog-form-columns: 1;
    --dialog-form-label-color: #374151;
    --dialog-form-label-size: 14px;
    --dialog-form-label-weight: 500;
    --dialog-form-input-bg: #fff;
    --dialog-form-input-border: #d1d5db;
    --dialog-form-input-border-focus: var(--dialog-primary);
    --dialog-form-input-radius: 6px;
    --dialog-form-input-padding: 8px 12px;
    --dialog-form-input-font-size: 15px;
    --dialog-form-error-color: var(--dialog-error);
    --dialog-form-root-error-bg: rgb(239 68 68 / 0.08);
    --dialog-form-root-error-border: rgb(239 68 68 / 0.3);
    --dialog-form-hint-color: #9ca3af;
    --dialog-form-required-color: var(--dialog-error);

    display: contents;
    font-family: var(--dialog-font-family);
    color: var(--dialog-text-color);
    font-size: var(--dialog-font-size);
  }

  /* ─── Backdrop ─── */

  .backdrop {
    /*
     * backdrop は popover="manual" で、開いている間はトップレイヤーに載る。
     * popover の UA 既定 (中央寄せの fit-content・枠線・余白・Canvas 配色) を打ち消し、
     * 閉じている間 (= :popover-open でない) も display: none にさせない —
     * 閉じた状態のフェードと visibility の切り替えは従来どおりこの要素自身が担う。
     */
    margin: 0;
    padding: 0;
    border: 0;
    width: auto;
    max-width: none;
    max-height: none;
    color: inherit;
    position: fixed;
    inset: 0;
    /* dvh はモバイルのアドレスバー分を除いた実表示領域。非対応環境は vh に落ちる。 */
    height: 100vh;
    height: 100dvh;
    display: grid;
    place-items: end stretch;
    z-index: var(--dialog-z-index);
    overflow: hidden;
    /*
     * 背面へのスクロールの連鎖を止める (overflow: hidden の backdrop はスクロールしない
     * スクロールコンテナなので、対応ブラウザではこれだけで背面が動かない)。
     * 未対応ブラウザのために <html> のスクロールロック (scroll-lock.ts) も併用する。
     */
    overscroll-behavior: contain;
    background-color: var(--dialog-backdrop-color);
    backdrop-filter: blur(var(--dialog-backdrop-blur));
    box-sizing: border-box;
    opacity: 0;
    pointer-events: none;
    /*
     * 閉じている間は opacity: 0 だけでなく visibility: hidden にする。opacity だけだと
     * role="dialog" aria-modal="true" のカードがアクセシビリティツリーに残り続け、
     * 読み上げ側が背面のページを「モーダルの外」として隠しうる。タブ順にも残る。
     * フェードアウトが終わってから hidden に切り替える (visibility は離散的に遷移する)。
     */
    visibility: hidden;
    transition:
      opacity var(--dialog-transition-duration) ease,
      visibility 0s linear var(--dialog-transition-duration);
  }

  .backdrop[data-open] {
    opacity: 1;
    pointer-events: all;
    /*
     * 開くときは visibility を遷移対象から外し、待たずに即座に見える状態へ。開いた直後に
     * フォーカスを移すので、遷移を挟まず確実に visible にしておく。visibility を遷移させて
     * いた版では、reduced-motion (duration が 0.01ms に上書きされる) でフェードアウト中に
     * 開き直すと focus() が効かないことがあった。
     */
    visibility: visible;
    transition: opacity var(--dialog-transition-duration) ease;
  }

  @media (min-width: 640px) {
    :host {
      font-size: var(--dialog-font-size-desktop);
    }
    .backdrop {
      place-items: center;
      padding: var(--dialog-viewport-gutter);
    }
  }

  /* ─── Card ─── */

  .card {
    /*
     * 型ごとの既定幅。実際に width へ流し込むのは下のメディアクエリ1箇所だけで、
     * 呼び出し側の指定 (--dialog-width) はこの上にインラインで載って優先される。
     */
    --_card-width: var(--dialog-card-width);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    gap: 0;
    box-sizing: border-box;
    padding: var(--dialog-card-padding);
    background-color: var(--dialog-card-bg);
    color-scheme: var(--dialog-color-scheme);
    border-radius: 0;
    box-shadow: var(--dialog-card-shadow);
    border: 1px solid var(--dialog-card-border);
    /* 画面が低いときは min-height より収まりを優先する (min-height は max-height に勝つため)。 */
    min-height: min(var(--dialog-card-min-height), 100%);
    max-height: var(--dialog-card-max-height);
    position: relative;
    overflow: hidden;
  }

  /*
   * 640px 未満のカードは画面下端に付くシート。ホームインジケータなどのシステム UI に
   * ボタンが重ならないよう、下端の余白にセーフエリアを足す
   * (ページが viewport-fit=cover のときだけ 0 より大きくなる)。
   */
  @media (max-width: 639px) {
    .card {
      padding-bottom: max(var(--dialog-card-padding), env(safe-area-inset-bottom, 0px));
    }
  }

  /*
   * .card は tabindex="-1" で、開いた瞬間にスクリプトが focus() するだけのコンテナ。
   * Tab では止まらず、操作対象でもない。:focus-visible はスクリプト経由の focus() でも
   * 直前の入力手段 (キーボード操作後・ページ読み込み直後・タイマーや非同期完了での表示)
   * しだいで一致するので、リングを描く規則を置くとカードの外側に縁が出てしまう。
   * 実際に操作する子要素 (ボタン・入力欄・スクロール領域) のリングは各要素が持つ。
   */
  .card:focus {
    outline: none;
  }

  @media (min-width: 640px) {
    .card {
      width: var(--dialog-width, var(--_card-width));
      max-width: 90vw;
      border-radius: var(--dialog-card-radius);
      padding: var(--dialog-card-padding-desktop);
      transition: width 360ms cubic-bezier(0.16, 1, 0.3, 1);
    }
  }

  /* ─── Alert / Confirm specific sizing ─── */

  .card[data-type='alert'],
  .card[data-type='confirm'] {
    --_card-width: var(--dialog-alert-width);
  }

  .card[data-type='alert'] .label,
  .card[data-type='confirm'] .label {
    font-size: 22px;
    font-weight: 700;
    color: var(--dialog-alert-label-color);
    letter-spacing: -0.01em;
  }

  /* ─── Card Open / Close Animations ─── */

  @keyframes card-enter {
    from {
      opacity: 0;
      transform: translateY(28px) scale(0.96);
      filter: blur(6px);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
      filter: blur(0);
    }
  }

  @keyframes card-exit {
    from {
      opacity: 1;
      transform: translateY(0) scale(1);
      filter: blur(0);
    }
    to {
      opacity: 0;
      transform: translateY(14px) scale(0.97);
      filter: blur(4px);
    }
  }

  .backdrop[data-open] .card {
    animation: card-enter 420ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .card[data-closing] {
    animation: card-exit 300ms cubic-bezier(0.4, 0, 1, 1) both;
    pointer-events: none;
  }

  /* ─── Card Body ─── */

  .card-body {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    /* 中央寄せは .body-inner の auto マージンが担う。ここを center にすると
       あふれたとき上端が掴めなくなる (flex の中央寄せ + overflow の既知の罠)。 */
    justify-content: flex-start;
    width: 100%;
    /* flex アイテムの既定 min-height:auto を外さないとスクロールが効かない。 */
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  /* あふれている間だけ .card-body はフォーカス可能 (キーボードスクロール用)。 */
  .card-body[data-scrollable]:focus-visible {
    outline: 2px solid var(--dialog-primary);
    outline-offset: -2px;
    border-radius: 4px;
  }

  /* ─── Body Inner (animated content wrapper) ─── */

  @keyframes body-enter {
    from {
      opacity: 0;
      transform: translateY(10px);
      filter: blur(3px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
      filter: blur(0);
    }
  }

  .body-inner {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    width: 100%;
    /* 余白があれば中央、あふれたら先頭から。 */
    margin-block: auto;
    animation: body-enter 380ms 60ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  /* ─── Spinner ─── */

  @keyframes spinner-enter {
    from {
      opacity: 0;
      transform: scale(0.5);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  .spinner-wrap {
    font-size: var(--dialog-spinner-size);
    width: 1em;
    height: 1em;
    animation: spinner-enter 450ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .spinner {
    width: 1em;
    height: 1em;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--dialog-spinner-track);
    position: relative;
    animation: spin 1.2s infinite linear;
  }

  .spinner-half {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 0.5em;
    height: 1em;
    margin-left: -0.5em;
    margin-top: -0.5em;
    overflow: hidden;
    transform-origin: 0.5em 0.5em;
    mask-image: linear-gradient(to bottom, #000f, #0000);
    -webkit-mask-image: linear-gradient(to bottom, #000f, #0000);
  }

  .spinner-inner {
    width: 1em;
    height: 1em;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--dialog-spinner-arc);
  }

  @keyframes spin {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }

  /* ─── Icon ─── */

  @keyframes icon-enter {
    from {
      opacity: 0;
      transform: scale(0.4) rotate(-12deg);
      filter: blur(4px);
    }
    to {
      opacity: 1;
      transform: scale(1) rotate(0deg);
      filter: blur(0);
    }
  }

  .icon-container {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    animation: icon-enter 500ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .icon-container svg {
    width: 36px;
    height: 36px;
  }

  .icon-success {
    background-color: rgb(34 197 94 / 0.1);
    color: var(--dialog-success);
  }

  .icon-error {
    background-color: rgb(239 68 68 / 0.1);
    color: var(--dialog-error);
  }

  .icon-warning {
    background-color: rgb(245 158 11 / 0.1);
    color: var(--dialog-warning);
  }

  .icon-info {
    background-color: rgb(59 130 246 / 0.1);
    color: var(--dialog-info);
  }

  /* ─── Check Animation ─── */

  .check-circle {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    stroke-width: 2;
    stroke: var(--dialog-success);
    fill: none;
    stroke-dasharray: 200;
    stroke-dashoffset: 200;
    animation: check-circle-draw 0.6s ease forwards;
  }

  .check-mark {
    stroke: var(--dialog-success);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
    fill: none;
    stroke-dasharray: 50;
    stroke-dashoffset: 50;
    animation: check-mark-draw 0.4s 0.4s ease forwards;
  }

  @keyframes check-circle-draw {
    to {
      stroke-dashoffset: 0;
    }
  }

  @keyframes check-mark-draw {
    to {
      stroke-dashoffset: 0;
    }
  }

  /* ─── Text ─── */

  .dialog-title {
    text-wrap: balance;
    font-size: 20px;
    font-weight: 600;
    color: var(--dialog-title-color);
    text-align: center;
    margin: 0 0 16px;
    overflow-wrap: anywhere;
    width: 100%;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--dialog-card-border);
  }

  .label {
    text-wrap: balance;
    font-size: 17px;
    font-weight: 500;
    color: var(--dialog-label-color);
    text-align: center;
    margin: 0;
    overflow-wrap: anywhere;
  }

  .description {
    text-wrap: pretty;
    font-size: 15px;
    color: var(--dialog-description-color);
    text-align: center;
    margin: 0;
    overflow-wrap: anywhere;
    line-height: 1.65;
  }

  .html-content {
    font-size: 15px;
    color: var(--dialog-description-color);
    text-align: center;
    overflow-wrap: anywhere;
    line-height: 1.65;
    width: 100%;
  }

  /* 読み上げ専用 (状態の補足・ライブ領域)。見た目には出さないが、アクセシビリティツリーには残す。 */
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    border: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* ─── Progress ─── */

  .progress-bar {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 0%;
    height: var(--dialog-progress-height);
    background-color: var(--dialog-progress-color);
    transition: var(--dialog-progress-transition);
  }

  /* ─── Card Footer (スクロール領域の外に固定されるボタン列) ─── */

  .card-footer {
    width: 100%;
    flex-shrink: 0;
    margin-top: 16px;
  }

  /* ─── Buttons ─── */

  .actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    margin-top: 8px;
    animation: body-enter 320ms 160ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  @media (min-width: 640px) {
    .actions {
      flex-direction: row;
      justify-content: center;
    }
  }

  .btn {
    padding: var(--dialog-btn-padding);
    font-size: var(--dialog-btn-font-size);
    font-family: inherit;
    border: none;
    border-radius: var(--dialog-btn-radius);
    cursor: pointer;
    font-weight: 500;
    transition:
      background-color 150ms ease,
      transform 80ms ease,
      box-shadow 150ms ease;
    min-width: 100px;
    text-align: center;
  }

  .btn:active {
    transform: scale(0.97);
  }

  .btn:focus-visible,
  .btn-prev:focus-visible {
    outline: 2px solid var(--dialog-primary);
    outline-offset: 2px;
  }

  .btn-confirm {
    background-color: var(--dialog-primary);
    color: var(--dialog-btn-confirm-color);
  }

  /* タッチ端末ではタップ後に :hover が残り続けるので、ホバーできる端末だけに付ける。 */
  @media (hover: hover) {
    .btn-confirm:hover {
      background-color: var(--dialog-primary-hover);
      box-shadow: 0 4px 12px rgb(59 130 246 / 0.35);
    }
  }

  .btn-cancel {
    background-color: var(--dialog-btn-cancel-bg);
    color: var(--dialog-btn-cancel-color);
  }

  @media (hover: hover) {
    .btn-cancel:hover {
      background-color: var(--dialog-btn-cancel-hover-bg);
    }
  }

  /* ─── Queue / Steps list ─── */

  .task-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  @keyframes task-item-enter {
    from {
      opacity: 0;
      transform: translateX(-8px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  .task-item {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 15px;
    border-radius: 6px;
    transition: background 200ms ease;
    animation: task-item-enter 300ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .task-item[data-status='active'] {
  }

  @keyframes task-item-enter-below {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  /* Queue items slide in from below (steps keep the left-slide default) */
  .task-item[data-status] {
    animation-name: task-item-enter-below;
  }

  .task-item:nth-child(1) {
    animation-delay: 40ms;
  }
  .task-item:nth-child(2) {
    animation-delay: 80ms;
  }
  .task-item:nth-child(3) {
    animation-delay: 120ms;
  }
  .task-item:nth-child(4) {
    animation-delay: 160ms;
  }
  .task-item:nth-child(5) {
    animation-delay: 200ms;
  }
  .task-item:nth-child(6) {
    animation-delay: 240ms;
  }
  .task-item:nth-child(7) {
    animation-delay: 280ms;
  }
  .task-item:nth-child(8) {
    animation-delay: 320ms;
  }

  .task-icon {
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .task-icon svg {
    width: 20px;
    height: 20px;
  }

  .task-icon .mini-spinner {
    font-size: 20px;
    width: 1em;
    height: 1em;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--dialog-spinner-track);
    position: relative;
    animation: spin 1.2s infinite linear;
  }

  .task-icon .mini-spinner-half {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 0.5em;
    height: 1em;
    margin-left: -0.5em;
    margin-top: -0.5em;
    overflow: hidden;
    transform-origin: 0.5em 0.5em;
    mask-image: linear-gradient(to bottom, #000f, #0000);
    -webkit-mask-image: linear-gradient(to bottom, #000f, #0000);
  }

  .task-icon .mini-spinner-inner {
    width: 1em;
    height: 1em;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--dialog-spinner-arc);
  }

  @keyframes task-icon-pop {
    from {
      transform: scale(0.4);
      opacity: 0;
    }
    to {
      transform: scale(1);
      opacity: 1;
    }
  }

  .task-item[data-status='done'] .task-icon {
    color: var(--dialog-success);
  }

  .task-item[data-status='error'] .task-icon {
    color: var(--dialog-error);
  }

  .task-item[data-status='skipped'] .task-icon {
    color: var(--dialog-subtle-color);
  }

  .task-item[data-status='pending'] .task-icon {
    color: var(--dialog-task-pending-color);
  }

  .task-item[data-status='done'] .task-icon svg,
  .task-item[data-status='error'] .task-icon svg,
  .task-item[data-status='skipped'] .task-icon svg {
    animation: task-icon-pop 400ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .task-label {
    color: var(--dialog-muted-color);
    transition: color 250ms ease;
  }

  .task-label[data-status='active'] {
    color: var(--dialog-text-color);
    font-weight: 500;
  }

  @keyframes task-done-flash {
    0% {
      transform: translateX(0);
    }
    30% {
      transform: translateX(4px);
    }
    100% {
      transform: translateX(0);
    }
  }

  .task-label[data-status='done'] {
    color: var(--dialog-success);
    animation: task-done-flash 350ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .task-label[data-status='error'] {
    color: var(--dialog-error);
  }

  .task-label[data-status='skipped'] {
    color: var(--dialog-subtle-color);
  }

  /* ─── Queue layout & progress ─── */

  .queue-layout {
    display: flex;
    align-items: stretch;
    gap: 10px;
    width: 100%;
  }

  .queue-layout .task-list {
    flex: 1;
  }

  .queue-progress-v {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex-shrink: 0;
    width: 14px;
    animation: task-item-enter 300ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .queue-progress-track-v {
    flex: 1;
    width: 2px;
    background: rgba(156, 163, 175, 0.2);
    border-radius: 1px;
    position: relative;
    overflow: hidden;
  }

  .queue-progress-fill-v {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    background: var(--dialog-accent, var(--dialog-primary));
    border-radius: 1px;
    transition: height 600ms cubic-bezier(0.4, 0, 0.2, 1);
  }

  .queue-progress-count-v {
    font-size: 10px;
    font-weight: 500;
    color: var(--dialog-subtle-color);
    margin-top: 5px;
    writing-mode: vertical-rl;
    letter-spacing: 0.04em;
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }

  /* ─── Queue ellipsis ─── */

  .queue-ellipsis {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 8px;
    list-style: none;
  }

  .queue-ellipsis-dots {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    width: 24px;
    padding: 4px 0;
    flex-shrink: 0;
  }

  .queue-ellipsis-dots span {
    display: block;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background-color: var(--dialog-task-pending-color);
  }

  .queue-ellipsis-badge {
    font-size: 11px;
    font-weight: 500;
    color: var(--dialog-subtle-color);
    background: rgba(156, 163, 175, 0.12);
    border-radius: 10px;
    padding: 2px 7px;
    letter-spacing: 0.01em;
  }

  /* ─── Steps chrome (card-body の外に常駐するインジケータ) ─── */

  .steps-chrome {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: 100%;
    margin-bottom: 16px;
  }

  .steps-counter {
    font-size: 13px;
    color: var(--dialog-form-hint-color);
    text-align: center;
    margin: 0;
  }

  /* 等幅カラムのリスト。gap を 0 にしているのは、ステップ間の線を
     .step-item::before で「隣のカラム中心まで」引いているため —
     gap があるとその分だけ線が届かなくなる。間隔はラベル側の padding で作る。 */
  .steps-header {
    display: flex;
    align-items: flex-start;
    gap: 0;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .step-item {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  /* 前のステップの中心から自分の中心まで引く連結線。
     top はドット (8px) の垂直中心 - 線の太さの半分。 */
  .step-item:not(:first-child)::before {
    content: '';
    position: absolute;
    top: 3px;
    right: 50%;
    left: -50%;
    height: 2px;
    background-color: var(--dialog-step-line-color);
    transition: background-color 400ms ease;
  }

  .step-item[data-status='done']::before,
  .step-item[data-status='active']::before {
    background-color: var(--dialog-primary);
  }

  .step-label {
    font-size: var(--dialog-step-label-size);
    line-height: 1.3;
    color: var(--dialog-step-label-color);
    text-align: center;
    padding: 0 4px;
    overflow-wrap: anywhere;
    transition: color 250ms ease;
  }

  .step-item[data-status='active'] .step-label {
    color: var(--dialog-primary);
    font-weight: 600;
  }

  .step-item[data-status='done'] .step-label {
    color: var(--dialog-success);
  }

  .step-item[data-status='error'] .step-label {
    color: var(--dialog-error);
  }

  .step-item[data-status='skipped'] .step-label {
    color: var(--dialog-subtle-color);
    text-decoration: line-through;
  }

  @keyframes step-dot-enter {
    from {
      opacity: 0;
      transform: scale(0.4);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  @keyframes step-pulse {
    0% {
      box-shadow:
        0 0 0 0 rgb(59 130 246 / 0.5),
        0 0 0 3px rgb(59 130 246 / 0.2);
    }
    70% {
      box-shadow:
        0 0 0 7px rgb(59 130 246 / 0),
        0 0 0 3px rgb(59 130 246 / 0.2);
    }
    100% {
      box-shadow:
        0 0 0 0 rgb(59 130 246 / 0),
        0 0 0 3px rgb(59 130 246 / 0.2);
    }
  }

  .step-dot {
    /* position/z-index は、カラム間を結ぶ ::before の線の上に載せるため。 */
    position: relative;
    z-index: 1;
    display: block;
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: var(--dialog-step-dot-color);
    transition:
      background-color 250ms ease,
      transform 250ms cubic-bezier(0.34, 1.56, 0.64, 1),
      width 250ms cubic-bezier(0.34, 1.56, 0.64, 1);
    animation: step-dot-enter 400ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .step-dot[data-status='active'] {
    background-color: var(--dialog-primary);
    width: 20px;
    border-radius: 4px;
    animation:
      step-dot-enter 400ms cubic-bezier(0.34, 1.56, 0.64, 1) both,
      step-pulse 2s 400ms infinite;
  }

  .step-dot[data-status='done'] {
    background-color: var(--dialog-success);
  }

  .step-dot[data-status='error'] {
    background-color: var(--dialog-error);
  }

  .step-dot[data-status='skipped'] {
    background-color: var(--dialog-subtle-color);
  }

  /* ─── Form ─── */

  .card[data-type='form'],
  .card[data-type='step-form'] {
    --_card-width: var(--dialog-form-width);
  }

  .form-scroll-container {
    /* 列数の切り替えはビューポートではなく、フォームに使える幅で決める (下の @container)。 */
    container: dialog-form / inline-size;
    max-height: var(--dialog-form-max-height);
    overflow-y: auto;
    width: 100%;
    padding: 4px 0;
  }

  .dialog-form {
    width: 100%;
    margin: 0;
  }

  .form-grid {
    display: grid;
    grid-template-columns: repeat(var(--dialog-form-columns, 1), 1fr);
    gap: var(--dialog-form-gap);
    width: 100%;
  }

  /*
   * 狭いときは1列にする。カード幅を sm/md に絞ったデスクトップでも、640px 前後の
   * タブレットでも、フォームの実際の幅で判断する。!important は、列数がインラインの
   * カスタムプロパティで渡されるため。
   */
  @container dialog-form (max-width: 399px) {
    .form-grid {
      grid-template-columns: 1fr !important;
    }
  }

  .form-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    text-align: left;
  }

  .form-field[data-type='checkbox'] {
    grid-column: 1 / -1;
  }

  .form-label {
    font-size: var(--dialog-form-label-size);
    font-weight: var(--dialog-form-label-weight);
    color: var(--dialog-form-label-color);
  }

  .form-required {
    color: var(--dialog-form-required-color);
    margin-left: 2px;
  }

  .form-input,
  .form-select {
    padding: var(--dialog-form-input-padding);
    font-size: var(--dialog-form-input-font-size);
    font-family: inherit;
    background: var(--dialog-form-input-bg);
    border: 1px solid var(--dialog-form-input-border);
    border-radius: var(--dialog-form-input-radius);
    color: var(--dialog-text-color);
    outline: none;
    transition:
      border-color 150ms ease,
      box-shadow 150ms ease;
    width: 100%;
    box-sizing: border-box;
  }

  /* iOS は 16px 未満の入力欄にフォーカスするとページを拡大する。タッチ端末では下限を設ける。 */
  @media (pointer: coarse) {
    .form-input,
    .form-select {
      /* iOS が見るのは計算後の 16px。rem はページの root 次第 (62.5% 指定で 10px) なので px で書く。 */
      font-size: max(16px, var(--dialog-form-input-font-size));
    }
  }

  .form-input:focus,
  .form-select:focus {
    border-color: var(--dialog-form-input-border-focus);
    /* forced-colors (ハイコントラスト) でもフォーカス中の欄だけ枠が出るよう :focus 側で transparent を指定する。 */
    outline: 2px solid transparent;
    outline-offset: -2px;
    box-shadow: 0 0 0 3px rgb(59 130 246 / 0.1);
  }

  .form-field[data-error] .form-input,
  .form-field[data-error] .form-select {
    border-color: var(--dialog-form-error-color);
  }

  .form-field[data-error] .form-input:focus,
  .form-field[data-error] .form-select:focus {
    box-shadow: 0 0 0 3px rgb(239 68 68 / 0.1);
  }

  .form-error {
    font-size: 13px;
    color: var(--dialog-form-error-color);
    min-height: 1em;
  }

  .form-root-error {
    margin: 0 0 12px;
    padding: 8px 12px;
    font-size: 13px;
    color: var(--dialog-form-error-color);
    background: var(--dialog-form-root-error-bg);
    border: 1px solid var(--dialog-form-root-error-border);
    border-radius: var(--dialog-form-input-radius);
    text-align: left;
  }

  .form-root-error:focus {
    outline: none;
  }

  .form-hint {
    font-size: 13px;
    color: var(--dialog-form-hint-color);
  }

  .form-checkbox {
    width: 18px;
    height: 18px;
    accent-color: var(--dialog-primary);
    cursor: pointer;
    flex-shrink: 0;
  }

  .form-checkbox-label {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    font-size: var(--dialog-form-input-font-size);
    color: var(--dialog-form-label-color);
  }

  .form-checkbox-text {
    font-size: var(--dialog-form-label-size);
    font-weight: var(--dialog-form-label-weight);
    color: var(--dialog-form-label-color);
  }

  .form-group {
    border: 1px solid var(--dialog-card-border);
    border-radius: var(--dialog-form-input-radius);
    padding: 16px;
    margin: 0 0 8px;
    width: 100%;
    box-sizing: border-box;
  }

  .form-group-label {
    font-size: var(--dialog-form-label-size);
    font-weight: 600;
    color: var(--dialog-form-label-color);
    padding: 0 4px;
  }

  /* ─── Step Form ─── */

  .actions-step-form {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-top: 20px;
    width: 100%;
  }

  .step-form-nav {
    display: flex;
    flex-direction: row;
    gap: 8px;
    align-items: center;
  }

  .btn-prev {
    padding: var(--dialog-btn-padding);
    font-size: var(--dialog-btn-font-size);
    font-family: inherit;
    font-weight: 500;
    border-radius: var(--dialog-btn-radius);
    cursor: pointer;
    border: 1px solid var(--dialog-form-input-border);
    background: transparent;
    color: var(--dialog-text-color);
    transition:
      background-color 120ms ease,
      border-color 120ms ease;
  }

  @media (hover: hover) {
    .btn-prev:hover {
      background: var(--dialog-btn-prev-hover-bg);
      border-color: var(--dialog-btn-prev-hover-border);
    }
  }

  .btn-prev:active {
    transform: scale(0.98);
  }

  @media (max-width: 639px) {
    .actions-step-form {
      flex-direction: column-reverse;
    }

    .step-form-nav {
      width: 100%;
      justify-content: flex-end;
    }
  }

  /*
   * 動きを減らす設定。すべてを 0.01ms に縮めると出入りが一瞬で切り替わって却って
   * ちらつくので、個別に扱う:
   * - 移動・拡大縮小・回転・ぼかしを伴う出入りは、同じ長さのフェードに置き換える
   *   (後に定義した同名の @keyframes が勝つ)
   * - 飾りだけの動き (完了時の揺れ・現在ステップの脈動・押下時の縮み) はやめる
   * - 幅の変化は即時にする
   * - 色や不透明度の遷移、チェックの描画は残す (空間的な動きではない)
   * - スピナーは処理中であることを伝えるので、止めずにゆっくり回す
   */
  @media (prefers-reduced-motion: reduce) {
    @keyframes card-enter {
      from {
        opacity: 0;
      }
    }
    @keyframes card-exit {
      to {
        opacity: 0;
      }
    }
    @keyframes body-enter {
      from {
        opacity: 0;
      }
    }
    @keyframes spinner-enter {
      from {
        opacity: 0;
      }
    }
    @keyframes icon-enter {
      from {
        opacity: 0;
      }
    }
    @keyframes task-item-enter {
      from {
        opacity: 0;
      }
    }
    @keyframes task-item-enter-below {
      from {
        opacity: 0;
      }
    }
    @keyframes task-icon-pop {
      from {
        opacity: 0;
      }
    }
    @keyframes step-dot-enter {
      from {
        opacity: 0;
      }
    }
    @keyframes task-done-flash {
    }

    .step-dot[data-status='active'] {
      animation: step-dot-enter 400ms ease both;
    }

    .card,
    .step-dot {
      transition-property: background-color, color, opacity;
    }

    .btn:active,
    .btn-prev:active {
      transform: none;
    }

    .spinner,
    .task-icon .mini-spinner {
      animation-duration: 3s;
    }
  }
`;
