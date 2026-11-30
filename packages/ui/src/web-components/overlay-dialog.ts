import {
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { styleMap } from 'lit/directives/style-map.js';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import type { DialogController } from './controller';
import { defineElement } from './define-element';
import { getDeepActiveElement, trapTabFocus } from './focus-trap';
import { type FormContext, renderForm } from './form-render';
import { renderAlertIcon, renderSpinner } from './icons';
import { isTopModal, type ModalEntry, popModal, pushModal } from './modal-stack';
import { acquireScrollLock, releaseScrollLock } from './scroll-lock';
import { renderQueueList, renderStepsChrome } from './status-render';
import { nextStepIndex, prevStepIndex } from './step-utils';
import { overlayStyles } from './styles';
import { announceTopLayer, hideFromTopLayer, raiseInTopLayer, showInTopLayer } from './top-layer';
import type { DialogState } from './types';
import { createInitialState, DEFAULT_DIALOG_TEXTS, type DialogTexts } from './types';
import { DIALOG_TAG } from './version';

/** 閉じるフェードの長さ。CSS の --dialog-transition-duration (既定 280ms) より少し長く取る。 */
const CLOSE_FADE_MS = 320;

/**
 * フォーム本文の `<form>` の id。フッターの確定ボタンは本文 (スクロール領域) の外にあるので、
 * `form` 属性でこの `<form>` に結び付ける — Enter での送信 (暗黙の送信) もこのボタンを通る。
 */
const FORM_ID = 'dialog-form';

/**
 * 入力欄を離れて出たエラーを読み上げるまでの待ち時間。すぐ流すと、次の入力欄に移った
 * フォーカスの読み上げと重なって、どちらかが途切れる。
 */
const FIELD_ERROR_ANNOUNCE_DELAY_MS = 500;

/** 読み上げ文をライブ領域に残しておく時間。残し続けると、閲覧モードで古い文が拾われる。 */
const LIVE_REGION_CLEAR_MS = 3000;

const FIRST_FIELD_SELECTOR =
  'input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

export class OverlayDialog extends LitElement {
  static override styles = overlayStyles;

  static override properties: PropertyDeclarations = {
    controller: { attribute: false },
    _state: { state: true },
    _bodyKey: { state: true },
    _isClosing: { state: true },
    _liveText: { state: true },
  };

  /**
   * 状態の供給元。接続の前でも後でも渡してよく、あとから差し替えてもよい。
   * 差し替えると、新しいコントローラーの状態へ「遷移」として追随する
   * (開閉・スクロールロック・フォーカスの戻しを含む)。外すと閉じた扱いになる。
   */
  declare controller: DialogController | undefined;

  declare private _state: DialogState;
  declare private _bodyKey: number;
  declare private _isClosing: boolean;

  /** Snapshot of the most recent *open* state, rendered during the close-fade. */
  private _lastOpenState: DialogState = createInitialState();

  private _unsubscribe?: () => void;
  /** いま購読しているコントローラー。`controller` プロパティとずれたら繋ぎ直す。 */
  private _boundController?: DialogController;
  private _closeTimer?: ReturnType<typeof setTimeout>;
  private _beforeUnloadHandler = (e: BeforeUnloadEvent) => e.preventDefault();
  /**
   * Whether *this* element currently holds a share of the global scroll lock.
   * The saved overflow value lives in `scroll-lock.ts` — it belongs to the page,
   * not to any one dialog element.
   */
  private _holdsScrollLock = false;
  private _unloadGuardActive = false;
  /** Watches the scroll region so its keyboard affordance follows the content size. */
  private _bodyResizeObserver?: ResizeObserver;
  /**
   * ページ全体の「開いているダイアログ」の積み (modal-stack.ts) での自分の位置。
   * 閉じたときのフォーカスの戻り先もここに持つ (下のダイアログから引き継がれることがある)。
   */
  private _modalEntry: ModalEntry | null = null;
  private _pendingFocus = false;
  /** ライブ領域 (フォームのエラー読み上げ) に流している文。 */
  declare private _liveText: string;
  private _announceTimer?: ReturnType<typeof setTimeout>;
  private _liveClearTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    super();
    this._state = createInitialState();
    this._bodyKey = 0;
    this._isClosing = false;
    this._liveText = '';
  }

  /**
   * Only block page navigation for dialogs representing in-flight work.
   *
   * steps クロームの有無は見ない — 処理中はクロームの下に loading/queue 本文が
   * 出ているので既に該当するし、入力待ちの form/step-form 本文まで巻き込むのは
   * 「in-flight work だけ」という本来の意図から外れる。
   */
  private _isBusyDialog(s: DialogState): boolean {
    return (
      s.open && (s.dialogType === 'loading' || s.dialogType === 'queue' || s.progress !== null)
    );
  }

  private _syncUnloadGuard(s: DialogState): void {
    const shouldGuard = this._isBusyDialog(s);
    if (shouldGuard === this._unloadGuardActive) return;
    this._unloadGuardActive = shouldGuard;
    if (shouldGuard) {
      window.addEventListener('beforeunload', this._beforeUnloadHandler);
    } else {
      window.removeEventListener('beforeunload', this._beforeUnloadHandler);
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._bindController();
  }

  override willUpdate(changedProperties: PropertyValues<this>): void {
    super.willUpdate(changedProperties);
    // 接続後に渡された / 差し替えられたコントローラーに繋ぎ直す。
    // 接続前に渡されていた場合は connectedCallback で繋ぎ済みなので何もしない。
    if (changedProperties.has('controller')) this._bindController();
  }

  // ─── Controller binding ──────────────────────────────────

  private _bindController(): void {
    if (!this.isConnected) return;
    const next = this.controller;
    if (next === this._boundController) return;

    const isSwap = this._boundController !== undefined;
    this._unbindController();
    this._boundController = next;

    if (!next) {
      // 外された — 閉じたコントローラーに繋ぎ替えたのと同じに扱う。
      this._applyState(createInitialState());
      return;
    }
    if (isSwap) {
      this._applyState({ ...next.state });
    } else {
      this._adoptState({ ...next.state });
    }
    this._unsubscribe = next.subscribe((s) => this._applyState(s));
  }

  private _unbindController(): void {
    this._unsubscribe?.();
    this._unsubscribe = undefined;
    this._boundController = undefined;
  }

  /**
   * 繋いだ瞬間の状態をそのまま採る (遷移として扱わない — 閉じるフェードなどを出さない)。
   * subscribe() は即時 emit しないので、既に開いているコントローラーに後から繋がった
   * 要素 (DOM 移動による再接続を含む) はここで自分でロックを取る。
   */
  private _adoptState(s: DialogState): void {
    this._state = s;
    if (s.open) {
      this._lastOpenState = s;
      this._openModalEntry();
      this._pendingFocus = true;
      this._syncBodyScroll(true);
    }
    this._syncUnloadGuard(s);
  }

  /** コントローラーからの通知 (またはコントローラーの差し替え) を遷移として反映する。 */
  private _applyState(s: DialogState): void {
    const wasOpen = this._state.open;
    const prevDialogType = this._state.dialogType;
    const prevIndex = this._state.stepIndex;

    // 先頭で同期する — 後続の _restoreFocus() などが投げても、ロックだけは
    // 通知どおりの状態に必ず追随させるため。
    this._syncBodyScroll(s.open);

    if (s.open && !wasOpen) {
      this._isClosing = false;
      clearTimeout(this._closeTimer);
      this._openModalEntry();
      this._pendingFocus = true;
      this._enterTopLayer();
    } else if (!s.open && wasOpen) {
      this._isClosing = true;
      clearTimeout(this._closeTimer);
      // フェードが終わるまではトップレイヤーに残す — 先に降ろすと、フェード中だけ
      // ページ側の z-index の高い要素に隠れる。閉じている backdrop は inert なので操作は塞がない。
      this._closeTimer = setTimeout(() => {
        this._isClosing = false;
        this._leaveTopLayer();
      }, CLOSE_FADE_MS);
      this._restoreFocus();
      this._clearAnnouncement();
    }
    this._syncUnloadGuard(s);

    if (s.open && s.dialogType !== prevDialogType) {
      this._bodyKey++;
      // 予約済みの読み上げは、もう表示されない入力欄のもの。
      this._clearAnnouncement();
      // keyed() below discards the old body-inner subtree (and whatever had focus in
      // it), so reclaim focus on .card to keep the Escape/Tab-trap handler reachable.
      this._pendingFocus = true;
    } else if (s.open && s.dialogType === 'step-form' && s.stepIndex !== prevIndex) {
      // re-animate the body when navigating between wizard steps. The steps chrome
      // sits outside keyed() so it transitions in place instead of re-entering.
      this._bodyKey++;
      this._clearAnnouncement();
      this._pendingFocus = true;
    }

    if (s.open) this._lastOpenState = s;
    this._state = s;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._unbindController();
    this._syncBodyScroll(false);
    // 取り外しはフォーカスを戻さない (従来どおり)。積みからだけ抜ける。
    this._dropModalEntry();
    this._isClosing = false;
    this._bodyResizeObserver?.disconnect();
    this._bodyResizeObserver = undefined;
    clearTimeout(this._closeTimer);
    this._clearAnnouncement();
    window.removeEventListener('beforeunload', this._beforeUnloadHandler);
    this._unloadGuardActive = false;
  }

  override updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);
    this._observeBodyScroll();
    // 初回描画の前に開いていた場合、backdrop はここで初めて存在する。
    this._ensureInTopLayer();
    if (this._pendingFocus) {
      this._pendingFocus = false;
      // 上に別のダイアログが開いているなら、本文の差し替えや再接続でそちらからフォーカスを
      // 奪わない。上のダイアログが閉じれば、そのフォーカスの戻り先 (= このカード) へ戻る。
      if (!this._modalEntry || isTopModal(this._modalEntry)) this._focusInitial();
    }
  }

  /**
   * コントローラー未接続でも描画できるよう、既定の文言にフォールバックする。
   * 同じ major の古いコピーのコントローラーには後から増えた文言が無いので、既定と重ねる。
   */
  private get _texts(): Readonly<Required<DialogTexts>> {
    return { ...DEFAULT_DIALOG_TEXTS, ...this.controller?.texts };
  }

  // ─── Top layer ───────────────────────────────────────────

  private _backdrop(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.backdrop') ?? null;
  }

  /**
   * 開く遷移で backdrop をトップレイヤーの最前面に載せる (Popover API)。閉じるフェード中で
   * まだ載ったままなら、載せ直して最前面へ移す (その間に別のダイアログが上に載っていてもよいように)。
   * 載せたらトーストに最前面へ戻るよう知らせる。描画前なら updated() に任せる。
   */
  private _enterTopLayer(): void {
    const backdrop = this._backdrop();
    if (!backdrop) return;
    if (!showInTopLayer(backdrop)) raiseInTopLayer(backdrop);
    announceTopLayer();
  }

  /** 描画のあとで、開いているのに載っていなければ載せる (初回描画・再接続)。 */
  private _ensureInTopLayer(): void {
    const backdrop = this._backdrop();
    if (backdrop && this._state.open && showInTopLayer(backdrop)) announceTopLayer();
  }

  /** 閉じるフェードが終わったら降ろす。降りたあとは `--dialog-z-index` で重なる。 */
  private _leaveTopLayer(): void {
    const backdrop = this._backdrop();
    if (backdrop && !this._state.open) hideFromTopLayer(backdrop);
  }

  // ─── Modal stack ─────────────────────────────────────────

  private _openModalEntry(): void {
    this._dropModalEntry();
    this._modalEntry = pushModal(this, getDeepActiveElement());
  }

  private _dropModalEntry(): void {
    if (this._modalEntry) popModal(this._modalEntry);
    this._modalEntry = null;
  }

  // ─── Scrollable body ─────────────────────────────────────

  /**
   * 本文がカードに収まらないときだけ `.card-body` をフォーカス可能にする。
   * スクロール領域は自分がフォーカスを取れないとキーボードで動かせないが、
   * 常時 tabindex を置くと短いダイアログに無意味なタブ停止が増えるため。
   */
  private _syncBodyScrollability(): void {
    const body = (this.renderRoot as ShadowRoot).querySelector<HTMLElement>('.card-body');
    if (!body) return;

    if (body.scrollHeight > body.clientHeight) {
      body.setAttribute('tabindex', '0');
      body.setAttribute('data-scrollable', '');
    } else {
      body.removeAttribute('tabindex');
      body.removeAttribute('data-scrollable');
    }
  }

  /** 描画後だけでなく、画像や非同期 HTML で中身が伸びたときも追随させる。 */
  private _observeBodyScroll(): void {
    const body = (this.renderRoot as ShadowRoot).querySelector<HTMLElement>('.card-body');
    if (!body) return;

    if (!this._bodyResizeObserver && typeof ResizeObserver !== 'undefined') {
      this._bodyResizeObserver = new ResizeObserver(() => this._syncBodyScrollability());
    }
    const observer = this._bodyResizeObserver;
    if (observer) {
      observer.disconnect();
      observer.observe(body);
      // keyed() で差し替わる本文ラッパー。カード側の高さが変わらないまま
      // 中身だけ伸びるケースはこちらでしか拾えない。
      const inner = body.firstElementChild;
      if (inner) observer.observe(inner);
    }

    this._syncBodyScrollability();
  }

  /**
   * この要素ぶんのロックを取り下げ/取り直しする。実際に body を触るかどうかは
   * 参照カウントを持つ `scroll-lock.ts` の判断。同じ状態への再呼び出しで
   * カウントがずれないよう、ここで冪等にしておく。
   */
  private _syncBodyScroll(lock: boolean): void {
    if (lock === this._holdsScrollLock) return;
    this._holdsScrollLock = lock;
    if (lock) {
      acquireScrollLock();
    } else {
      releaseScrollLock();
    }
  }

  // ─── Focus management ────────────────────────────────────

  private _focusCard(): void {
    const card = (this.renderRoot as ShadowRoot).querySelector<HTMLElement>('.card');
    // カードは position: fixed の中にある。フォーカスを移すだけでページ側を動かさない。
    card?.focus({ preventScroll: true });
  }

  /**
   * 開いたとき・本文が替わったときのフォーカス先。フォーム (ウィザードの各ステップを含む) は
   * 最初の入力欄へ — 開いてすぐ入力でき、Tab を押してカードから入る手間が無い。
   * それ以外 (ローディング・アラート・確認) はカード自体に置き、ボタンを勝手に選ばない。
   */
  private _focusInitial(): void {
    const root = this.renderRoot as ShadowRoot;
    const field = root.querySelector<HTMLElement>(`#${FORM_ID} :is(${FIRST_FIELD_SELECTOR})`);
    if (field) {
      field.focus({ preventScroll: true });
      return;
    }
    this._focusCard();
  }

  /**
   * 開く前のフォーカス位置へ戻す。ただし自分が最前面のときだけ — 上にまだ別のダイアログが
   * 開いているなら、そちらからフォーカスを奪わない (戻り先は真上のダイアログに引き継がれる)。
   */
  private _restoreFocus(): void {
    const entry = this._modalEntry;
    this._modalEntry = null;
    const isTop = entry ? popModal(entry) : true;
    const el = entry?.restoreTarget ?? null;
    if (isTop && el && el.isConnected && typeof el.focus === 'function') {
      el.focus();
    }
    // 戻り先が無い (body・消えた要素・フォーカス不可) ときに、これから見えなくなる
    // カードへフォーカスを残さない。戻せていれば、フォーカスは既にこの shadow root の外。
    const active = getDeepActiveElement();
    if (active && (this.renderRoot as ShadowRoot).contains(active)) {
      active.blur();
    }
  }

  private _trapFocus(e: KeyboardEvent): void {
    const root = this.renderRoot as ShadowRoot;
    const card = root.querySelector('.card');
    if (!card) return;
    trapTabFocus(e, card, root.activeElement, () => this._focusCard());
  }

  // ─── Form submission ─────────────────────────────────────

  /**
   * 確定ボタンのクリックも、入力欄での Enter (暗黙の送信) もここに来る。検証は Zod
   * (コントローラー) が担うので `novalidate` にしてあり、ブラウザの吹き出しは出ない。
   * IME の変換確定の Enter では、ブラウザが暗黙の送信を起こさない。
   */
  private _onFormSubmit = (e: SubmitEvent): void => {
    e.preventDefault();
    if (!this._state.open) return;
    // 送信で出たエラーは、最初の無効な入力欄へフォーカスを移すことで読ませる。
    // 直前の blur で予約した読み上げと二重にならないよう取り消す。
    this._clearAnnouncement();
    const prevStepIndex = this._state.stepIndex;
    if (this._state.dialogType === 'step-form') {
      this.controller?.onStepNext();
    } else {
      this.controller?.onConfirm();
    }
    void this._focusFirstInvalidField(prevStepIndex);
  };

  /**
   * 送信ボタンのクリック (Enter による暗黙の送信もブラウザがこのクリックとして届ける) を、
   * 本文の `<form>` の送信に揃える。既定動作に任せず requestSubmit() を呼ぶのは、
   * `form` 属性による結び付けを解決しない DOM 実装でも同じ経路を通すため —
   * 既定動作は止めるので、ブラウザでも送信イベントは1回だけ。
   */
  private _onSubmitButtonClick = (e: MouseEvent): void => {
    e.preventDefault();
    const form = (this.renderRoot as ShadowRoot).querySelector<HTMLFormElement>(`#${FORM_ID}`);
    // 入力欄の name (= スキーマのキー) は <form> のプロパティを上書きしうる
    // (キーが requestSubmit だと form.requestSubmit が入力欄になる) ので、プロトタイプから呼ぶ。
    if (form) HTMLFormElement.prototype.requestSubmit.call(form);
  };

  /** 送信が検証で弾かれたら、最初の無効な入力欄 (またはフォーム全体エラー) へ移す。 */
  private async _focusFirstInvalidField(prevStepIndex: number): Promise<void> {
    await this.updateComplete;
    if (!this._state.open) return;
    // ステップフォームが次ステップへ正常遷移した場合は、遷移先に残っていた旧エラーを拾わない。
    if (this._state.dialogType === 'step-form' && this._state.stepIndex !== prevStepIndex) return;
    const root = this.renderRoot as ShadowRoot;
    const invalid = root.querySelector<HTMLElement>(`#${FORM_ID} [aria-invalid="true"]`);
    const rootErrorText = this._state.formRootError;
    if (invalid) {
      invalid.focus();
      // フィールドエラーとフォーム全体エラーが同時に出た場合も、フォーカス先の読み上げを
      // 遮らないタイミング (blur 時と同じ待ち時間) でフォーム全体エラーを読み上げる。
      if (rootErrorText) {
        clearTimeout(this._announceTimer);
        this._announceTimer = setTimeout(
          () => this._announce(rootErrorText),
          FIELD_ERROR_ANNOUNCE_DELAY_MS
        );
      }
      return;
    }
    if (rootErrorText) {
      this._announce(rootErrorText);
      root.querySelector<HTMLElement>('#form-root-error')?.focus();
    }
  }

  // ─── Field error announcements ───────────────────────────

  private _isFieldErrorShown(key: string): boolean {
    return !!this._state.formTouched[key] && !!this._state.formErrors[key];
  }

  /**
   * 入力欄を離れたときに出たエラーを、ダイアログ内の常設ライブ領域で1度だけ読ませる。
   * エラー要素そのものをライブ領域にはしない (後から挿入されたライブ領域は読まれたり
   * 読まれなかったりする)。入力中 (input) のエラーは読み上げない — 打鍵ごとに割り込むため。
   */
  private _onFieldBlur(key: string): void {
    const wasShown = this._isFieldErrorShown(key);
    this.controller?.touchFormField(key);
    if (wasShown || !this._isFieldErrorShown(key)) return;

    const field = this._state.formFields.find((f) => f.key === key);
    const text = `${field?.label ?? ''}: ${this._state.formErrors[key]}`;
    clearTimeout(this._announceTimer);
    this._announceTimer = setTimeout(() => this._announce(text), FIELD_ERROR_ANNOUNCE_DELAY_MS);
  }

  private _announce(text: string): void {
    // 同じ文をもう一度入れても DOM が変わらず読まれないので、末尾の空白で区別する。
    this._liveText = text === this._liveText ? `${text}\u00a0` : text;
    clearTimeout(this._liveClearTimer);
    this._liveClearTimer = setTimeout(() => {
      this._liveText = '';
    }, LIVE_REGION_CLEAR_MS);
  }

  private _clearAnnouncement(): void {
    clearTimeout(this._announceTimer);
    clearTimeout(this._liveClearTimer);
    this._announceTimer = undefined;
    this._liveClearTimer = undefined;
    this._liveText = '';
  }

  // ─── Event Handlers ──────────────────────────────────────

  private _onBackdropClick(e: MouseEvent): void {
    if (e.target === e.currentTarget) {
      this.controller?.onOutsideClick();
    }
  }

  /**
   * カードの外を押すと、フォーカス可能な祖先が無くフォーカスが body に落ちる。そうなると
   * Escape も Tab のトラップもカードの keydown を通らなくなる (背面を押した直後の
   * Escape が無視される)。mousedown の既定動作 (= フォーカス移動) を止めてカードに留める。
   * click は別イベントなので、`allowOutsideClick` の判定には影響しない。
   */
  private _onBackdropMouseDown(e: MouseEvent): void {
    if (e.target === e.currentTarget) {
      e.preventDefault();
    }
  }

  private _onCardKeyDown = (e: KeyboardEvent): void => {
    if (!this._state.open) return;
    if (e.key === 'Escape') {
      // モーダルが開いている間の Escape は背面の画面へ逃がさない。
      e.stopPropagation();
      // IME の変換キャンセルで押された Escape ではダイアログを閉じない
      // (Safari 等では compositionend 直前に keyCode === 229 で届くことがある)。
      if (e.isComposing || e.keyCode === 229) return;
      if (this._state.allowEscapeKey) {
        e.preventDefault();
        this.controller?.onEscapeKey();
      }
      return;
    }
    if (e.key === 'Tab') {
      this._trapFocus(e);
    }
  };

  // ─── Form Helpers ────────────────────────────────────────

  /**
   * 単発フォームでもウィザードでも同じコンテキストで足りる — コントローラーが
   * ウィザードの現在ステップを `state.form*` に射影しているため。
   */
  private _createFormContext(s: DialogState): FormContext {
    return {
      getValue: (k) => s.formValues[k],
      getError: (k) => s.formErrors[k] ?? '',
      getTouched: (k) => !!s.formTouched[k],
      onUpdate: (k, v) => this.controller?.updateFormField(k, v),
      onBlur: (k) => this._onFieldBlur(k),
      selectPlaceholder: this._texts.selectPlaceholder,
      rootError: s.formRootError ?? '',
    };
  }

  private _renderButtons(s: DialogState): TemplateResult | typeof nothing {
    if (!s.showConfirmButton && !s.showCancelButton) return nothing;

    return html`
      <div class="actions">
        ${s.showConfirmButton ? this._renderConfirmButton(s) : nothing}
        ${
          s.showCancelButton
            ? html`<button
              type="button"
              class="btn btn-cancel"
              @click=${() => this.controller?.onCancel()}
            >
              ${s.cancelButtonText}
            </button>`
            : nothing
        }
      </div>
    `;
  }

  /** フォームでは本文の `<form>` の送信ボタンになり、送信イベント経由で確定する。 */
  private _renderConfirmButton(s: DialogState): TemplateResult {
    if (s.dialogType === 'form') {
      return html`<button
        type="submit"
        form=${FORM_ID}
        class="btn btn-confirm"
        @click=${this._onSubmitButtonClick}
      >
        ${s.confirmButtonText}
      </button>`;
    }
    return html`<button
      type="button"
      class="btn btn-confirm"
      @click=${() => this.controller?.onConfirm()}
    >
      ${s.confirmButtonText}
    </button>`;
  }

  /** フォーム本文。フッターの確定ボタンが `form` 属性で結び付く。 */
  private _renderFormElement(content: TemplateResult | typeof nothing): TemplateResult {
    return html`<form id=${FORM_ID} class="dialog-form" novalidate @submit=${this._onFormSubmit}>
      ${content}
    </form>`;
  }

  // ─── Step Form Helpers ───────────────────────────────────

  private _renderStepFormButtons(s: DialogState): TemplateResult {
    const isFirst = prevStepIndex(s.steps, s.stepIndex) < 0;
    const isLast = nextStepIndex(s.steps, s.stepIndex) < 0;
    const submitText = isLast ? s.stepFormSubmitText : s.stepFormNextText;

    return html`
      <div class="actions actions-step-form">
        <button type="button" class="btn btn-cancel" @click=${() => this.controller?.onCancel()}>
          ${s.cancelButtonText}
        </button>
        <div class="step-form-nav">
          ${
            isFirst
              ? nothing
              : html`
                <button
                  type="button"
                  class="btn btn-prev"
                  @click=${() => this.controller?.onStepPrev()}
                >
                  ${s.stepFormPrevText}
                </button>
              `
          }
          <button
            type="submit"
            form=${FORM_ID}
            class="btn btn-confirm"
            @click=${this._onSubmitButtonClick}
          >
            ${submitText}
          </button>
        </div>
      </div>
    `;
  }

  /**
   * `aria-describedby` の参照先。`_renderBody` が説明を描くときだけ指す。
   * 存在しない id を指したままにしない (queue 本文は説明を描かない)。
   * html は構造を持ちうる (リスト・リンク) ので、平坦な文字列に潰される説明には含めない。
   */
  private _describedBy(s: DialogState): string | typeof nothing {
    return s.description && s.dialogType !== 'queue' ? 'dialog-description' : nothing;
  }

  private _renderBody(s: DialogState): TemplateResult {
    switch (s.dialogType) {
      case 'loading':
        return html`
          ${renderSpinner()}
          ${s.label ? html`<p class="label" id="dialog-label">${s.label}</p>` : nothing}
          ${s.html ? html`<div class="html-content">${unsafeHTML(s.html)}</div>` : nothing}
          ${
            s.description
              ? html`<p class="description" id="dialog-description">${s.description}</p>`
              : nothing
          }
        `;

      case 'alert':
      case 'confirm':
        return html`
          ${renderAlertIcon(s.icon)}
          ${s.title ? html`<p class="label" id="dialog-label">${s.title}</p>` : nothing}
          ${
            s.description
              ? html`<p class="description" id="dialog-description">${s.description}</p>`
              : nothing
          }
          ${s.html ? html`<div class="html-content">${unsafeHTML(s.html)}</div>` : nothing}
        `;

      case 'queue':
        return html`
          ${s.label ? html`<p class="label" id="dialog-label">${s.label}</p>` : nothing}
          ${renderQueueList(s.queues, this._texts)}
        `;

      case 'form': {
        const ctx = this._createFormContext(s);
        return html`
          ${s.title ? html`<p class="label" id="dialog-label">${s.title}</p>` : nothing}
          ${
            s.description
              ? html`<p class="description" id="dialog-description">${s.description}</p>`
              : nothing
          }
          <div class="form-scroll-container">
            ${this._renderFormElement(renderForm(s.formFields, s.formLayout, ctx))}
          </div>
        `;
      }

      // ステップ表示 (ドット/カウンター/ステップ名) はクロームの担当なので、
      // ここは現在ステップのフォームとナビゲーションだけを描く。
      case 'step-form': {
        if (!s.steps[s.stepIndex]) return html`${nothing}`;
        const ctx = this._createFormContext(s);

        return html`
          ${
            s.description
              ? html`<p class="description" id="dialog-description">${s.description}</p>`
              : nothing
          }
          ${
            s.formFields.length
              ? html`
                <div class="form-scroll-container">
                  ${this._renderFormElement(renderForm(s.formFields, s.formLayout, ctx))}
                </div>
              `
              : // 入力欄の無い説明だけのステップでも、「次へ」は送信ボタンなので結び先が要る。
                this._renderFormElement(nothing)
          }
        `;
      }

      default:
        return html`${nothing}`;
    }
  }

  /**
   * ボタン列はスクロールする本文 (.card-body) の外に置く。
   * 本文がビューポートを超えて伸びても、確定/キャンセルは常に見えて押せる。
   */
  private _renderFooter(s: DialogState): TemplateResult | typeof nothing {
    let buttons: TemplateResult | typeof nothing = nothing;

    switch (s.dialogType) {
      case 'alert':
      case 'confirm':
      case 'form':
        buttons = this._renderButtons(s);
        break;
      case 'step-form':
        if (s.steps[s.stepIndex]) buttons = this._renderStepFormButtons(s);
        break;
      default:
        break;
    }

    if (buttons === nothing) return nothing;
    return html`<div class="card-footer">${buttons}</div>`;
  }

  /**
   * `setProgress()` の進捗。値があるときだけ progressbar として値を伝え、無いときは
   * 幅 0 の飾りなので読み上げから外す。
   */
  private _renderProgressBar(s: DialogState): TemplateResult {
    const hasProgress = s.progress !== null;
    return html`<div
      class="progress-bar"
      role=${hasProgress ? 'progressbar' : nothing}
      aria-label=${hasProgress ? this._texts.progressLabel : nothing}
      aria-valuemin=${hasProgress ? 0 : nothing}
      aria-valuemax=${hasProgress ? 100 : nothing}
      aria-valuenow=${hasProgress ? Math.round(s.progress!) : nothing}
      aria-hidden=${hasProgress ? nothing : 'true'}
      style="width:${s.progress ?? 0}%;opacity:${hasProgress ? 1 : 0}"
    ></div>`;
  }

  /**
   * フォームのエラー読み上げ用のライブ領域。中身が変わる前から置いておく
   * (後から挿入したライブ領域は読まれないことがある)。
   */
  private _renderLiveRegion(): TemplateResult {
    return html`<div class="visually-hidden" aria-live="polite">${this._liveText}</div>`;
  }

  override render(): TemplateResult {
    const s = this._state;
    // While the close animation plays, keep rendering the last *open* state so
    // the card doesn't flash its content back to the reset ('loading') state
    // mid-fade — only the backdrop's open/closed transition uses live state.
    const displayState = this._isClosing ? this._lastOpenState : s;
    // alert/confirm/form は本文側で title を `.label` として描くので、ヘッダーには出さない。
    const showHeaderTitle =
      displayState.title &&
      displayState.dialogType !== 'alert' &&
      displayState.dialogType !== 'confirm' &&
      displayState.dialogType !== 'form';
    // Every label node (`#dialog-title` / `#dialog-step-label` / `#dialog-label`) is only
    // rendered when it has content. Fall back to a static aria-label so the dialog never
    // ends up with no accessible name at all (e.g. showLoading() with no label).
    const hasStepLabel = !!displayState.steps[displayState.stepIndex];
    const hasLabelledByTarget = !!displayState.title || !!displayState.label || hasStepLabel;

    return html`
      <div
        class="backdrop"
        popover="manual"
        ?data-open=${s.open}
        ?inert=${!s.open}
        @mousedown=${this._onBackdropMouseDown}
        @click=${this._onBackdropClick}
      >
        <div
          class="card"
          data-type=${displayState.dialogType}
          style=${styleMap(
            // 幅は型別の既定 (CSS) をインラインのカスタムプロパティで上書きする。
            // 指定なしのときは何も書かず、テーマ側の --dialog-* をそのまま活かす。
            displayState.width ? { '--dialog-width': displayState.width } : {}
          )}
          ?data-closing=${this._isClosing}
          role="dialog"
          aria-modal="true"
          aria-labelledby=${
            hasLabelledByTarget ? 'dialog-title dialog-step-label dialog-label' : nothing
          }
          aria-label=${hasLabelledByTarget ? nothing : this._texts.dialogAriaLabel}
          aria-describedby=${this._describedBy(displayState)}
          tabindex="-1"
          @keydown=${this._onCardKeyDown}
        >
          ${
            showHeaderTitle
              ? html`<p class="dialog-title" id="dialog-title">${displayState.title}</p>`
              : nothing
          }
          ${renderStepsChrome(displayState, this._texts)}
          <div class="card-body">
            ${keyed(
              this._bodyKey,
              html`<div class="body-inner">${this._renderBody(displayState)}</div>`
            )}
          </div>
          ${keyed(this._bodyKey, this._renderFooter(displayState))}
          ${this._renderProgressBar(displayState)} ${this._renderLiveRegion()}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'konomi-dialog-v8': OverlayDialog;
  }
}

defineElement(DIALOG_TAG, OverlayDialog);
