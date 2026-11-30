import {
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { repeat } from 'lit/directives/repeat.js';
import { defineElement } from '../define-element';
import { raiseInTopLayer, showInTopLayer, TOP_LAYER_EVENT } from '../top-layer';
import { TOAST_TAG } from '../version';
import type { ToastController } from './controller';
import { toastStyles } from './styles';
import type { ToastItem, ToastPosition, ToastState, ToastTexts, ToastType } from './types';
import { DEFAULT_TOAST_TEXTS } from './types';

/** 1つのコントローラーとの繋がり。 */
interface Binding {
  /** 同じ id (`toast-1` …) を複数のコントローラーが使うので、描画キーの接頭辞にする。 */
  uid: number;
  state: ToastState;
  unsubscribe: () => void;
}

/** 描画する1枚。どのコントローラーのトーストかを持ち回る。 */
interface Entry {
  key: string;
  item: ToastItem;
  controller: ToastController;
  position: ToastPosition;
}

type LiveRegion = 'polite' | 'assertive';

/**
 * ライブ領域が DOM に入ってから、最初の読み上げ文を流し込むまでの待ち時間。
 * 領域は中身が変わる *前から* アクセシビリティツリーにある必要があり、挿入と同時に
 * 文を入れると、読み上げるかどうかがスクリーンリーダーによってまちまちになる。
 */
const LIVE_REGION_SETTLE_MS = 100;

/**
 * 読み上げ文を領域に残しておく時間。残し続けると、トーストが消えたあとも
 * ブラウズモードで古い文が拾われる。消すこと自体は読み上げられない。
 */
const LIVE_REGION_CLEAR_MS = 3000;

/**
 * ライブ領域に流す1件ぶんの読み上げ文。見えている文だけを読み、ボタンの名前は混ぜない。
 * アクションがあるときだけ、操作できることを末尾で知らせる。
 */
function announcementOf(item: ToastItem, actionsAvailable: string): string {
  const text = item.description ? `${item.message} ${item.description}` : item.message;
  return item.action && actionsAvailable ? `${text} ${actionsAvailable}` : text;
}

/** 内容が変わったかどうかの判定用 (loading → success の update() も読み上げるため)。 */
function signatureOf(item: ToastItem): string {
  return `${item.type}\u0000${item.message}\u0000${item.description}`;
}

/**
 * 同じ文をもう一度入れても DOM が変わらず読み上げられないので、末尾の空白で区別する。
 */
function freshText(next: string, current: string): string {
  return next === current ? `${next}\u00a0` : next;
}

/**
 * トーストの描画層。
 *
 * 1つの要素で複数のコントローラーのトーストを並べられる。ページに載った同じ major の
 * コピーは、それぞれのシングルトンのコントローラーをこの1つの要素に繋ぐ
 * (`attachController()`) — コピーごとにコンテナを作ると同じ隅で重なってしまうため。
 * 位置 (`position`) はコントローラーごとの設定で、同じ位置のトーストは表示順 (`seq`) で混ぜる。
 */
export class ToastContainer extends LitElement {
  static override styles = toastStyles;

  static override properties: PropertyDeclarations = {
    controller: { attribute: false },
    _revision: { state: true },
    _politeText: { state: true },
    _assertiveText: { state: true },
  };

  /**
   * 主のコントローラー。接続の前でも後でも渡してよく、あとから差し替えてもよい。
   * ほかのコントローラーは `attachController()` で足す。
   */
  declare controller: ToastController | undefined;

  /** 購読しているコントローラーの状態が変わるたびに進める (再描画の合図)。 */
  declare private _revision: number;
  declare private _politeText: string;
  declare private _assertiveText: string;

  constructor() {
    super();
    this._revision = 0;
    this._politeText = '';
    this._assertiveText = '';
  }

  private _attached: ToastController[] = [];
  private _bindings = new Map<ToastController, Binding>();
  /** コントローラーごとの描画キーの接頭辞。繋ぎ直しても変えない (読み上げ済みの記録を保つため)。 */
  private _uids = new WeakMap<ToastController, number>();
  private _nextUid = 0;
  /** ライブ領域が読み上げを受け付けられる状態か (DOM に入ってから少し経ったか)。 */
  private _regionsReady = false;
  private _settleTimer?: ReturnType<typeof setTimeout>;
  private _pendingAnnouncements: Record<LiveRegion, string[]> = { polite: [], assertive: [] };
  private _clearTimers: Partial<Record<LiveRegion, ReturnType<typeof setTimeout>>> = {};
  /** 読み上げ済みの内容 (Entry.key → signature)。 */
  private _announced = new Map<string, string>();
  /** ホバー中 / フォーカス中の Entry.key。どちらかに入っている間はタイマーを止める。 */
  private _hovered = new Set<string>();
  private _focused = new Set<string>();
  private _shownCount = 0;
  private _needsRaise = false;
  /**
   * キーボードでトーストに入る直前のフォーカス位置。フォーカス中のトーストを閉じて
   * 移る先のトーストが無いとき、ここへ戻す (body に落とさない)。
   */
  private _returnFocus: HTMLElement | null = null;
  /**
   * 直前にフォーカスが離れた要素 (open Shadow DOM の内側を含む)。
   * `focusin` の `relatedTarget` は Shadow DOM 境界で host に丸められるため、
   * 元の内側要素へ戻せるよう `focusout` の `composedPath()[0]` で補完する。
   */
  private _lastFocusOut: HTMLElement | null = null;

  private _onTopLayerChange = (): void => this._raise();
  private _onDocumentFocusOut = (e: FocusEvent): void => {
    // トースト側へフォーカスが移る瞬間だけ直前要素を保持し、通常のページ操作では強参照を残さない。
    if (!(e.relatedTarget instanceof Node) || !this._isInsideToasts(e.relatedTarget)) {
      this._lastFocusOut = null;
      return;
    }
    const origin = e.composedPath()[0];
    this._lastFocusOut =
      origin instanceof HTMLElement && !this._isInsideToasts(origin) ? origin : null;
  };

  // ─── Lifecycle ──────────────────────────────────────────

  override connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener(TOP_LAYER_EVENT, this._onTopLayerChange);
    document.addEventListener('focusout', this._onDocumentFocusOut, true);
    this._syncBindings();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener(TOP_LAYER_EVENT, this._onTopLayerChange);
    document.removeEventListener('focusout', this._onDocumentFocusOut, true);
    // ホバー/フォーカスで止めていたタイマーは、要素切断時に再開させておく。
    const pausedByUs = this._entries().filter(
      (entry) => this._hovered.has(entry.key) || this._focused.has(entry.key)
    );
    for (const binding of this._bindings.values()) binding.unsubscribe();
    this._bindings = new Map();
    for (const entry of pausedByUs) {
      entry.controller.resumeTimer(entry.item.id);
    }
    // _announced は残す — DOM を移動して繋ぎ直したときに、表示中のトーストを読み直さない。
    clearTimeout(this._settleTimer);
    this._settleTimer = undefined;
    clearTimeout(this._clearTimers.polite);
    clearTimeout(this._clearTimers.assertive);
    this._clearTimers = {};
    this._pendingAnnouncements = { polite: [], assertive: [] };
    this._politeText = '';
    this._assertiveText = '';
    this._regionsReady = false;
    this._hovered = new Set();
    this._focused = new Set();
    this._shownCount = 0;
    this._returnFocus = null;
    this._lastFocusOut = null;
  }

  override willUpdate(changedProperties: PropertyValues<this>): void {
    super.willUpdate(changedProperties);
    if (changedProperties.has('controller')) this._syncBindings();
  }

  override updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);
    this._syncTopLayer();
    this._scheduleRegionsReady();
  }

  // ─── Controllers ────────────────────────────────────────

  /**
   * コントローラーを追加で繋ぐ。返り値の関数で外す。
   * 同じ major の別コピーのシングルトンが、この要素を共有するのに使う (コピー間の取り決め)。
   */
  attachController(controller: ToastController): () => void {
    if (!this._attached.includes(controller)) {
      this._attached = [...this._attached, controller];
      this._syncBindings();
    }
    return () => {
      this._attached = this._attached.filter((c) => c !== controller);
      this._syncBindings();
    };
  }

  private _wantedControllers(): ToastController[] {
    const wanted = this.controller ? [this.controller] : [];
    return [...wanted, ...this._attached.filter((c) => c !== this.controller)];
  }

  /** `controller` と `attachController()` の集合に、購読を揃える。 */
  private _syncBindings(): void {
    if (!this.isConnected) return;
    const wanted = this._wantedControllers();

    const next = new Map<ToastController, Binding>();
    const removedPaused: { controller: ToastController; id: string }[] = [];
    for (const [controller, binding] of this._bindings) {
      if (wanted.includes(controller)) {
        next.set(controller, binding);
      } else {
        for (const item of binding.state.items) {
          const key = `${binding.uid}:${item.id}`;
          if (this._hovered.has(key) || this._focused.has(key)) {
            removedPaused.push({ controller, id: item.id });
          }
        }
        binding.unsubscribe();
      }
    }
    for (const controller of wanted) {
      if (next.has(controller)) continue;
      const binding: Binding = {
        uid: this._uidOf(controller),
        state: { ...controller.state },
        unsubscribe: () => {},
      };
      binding.unsubscribe = controller.subscribe((s) => {
        const current = this._bindings.get(controller);
        if (!current) return;
        this._bindings = new Map(this._bindings).set(controller, { ...current, state: s });
        this._onStatesChanged();
      });
      next.set(controller, binding);
    }
    // 購読の差し替えで外れたコントローラーのトーストも、ここで描画から消える。
    this._bindings = next;
    for (const { controller, id } of removedPaused) {
      controller.resumeTimer(id);
    }
    this._onStatesChanged();
  }

  // ─── Derived entries ────────────────────────────────────

  private _uidOf(controller: ToastController): number {
    let uid = this._uids.get(controller);
    if (uid === undefined) {
      uid = this._nextUid++;
      this._uids.set(controller, uid);
    }
    return uid;
  }

  private _entries(): Entry[] {
    const entries: Entry[] = [];
    for (const [controller, binding] of this._bindings) {
      for (const item of binding.state.items) {
        entries.push({
          key: `${binding.uid}:${item.id}`,
          item,
          controller,
          position: binding.state.position,
        });
      }
    }
    return entries;
  }

  /** 位置ごとの列。繋いでいるコントローラーの位置は、トーストが無くても列として出す。 */
  private _columns(): Map<ToastPosition, Entry[]> {
    const columns = new Map<ToastPosition, Entry[]>();
    for (const binding of this._bindings.values()) columns.set(binding.state.position, []);
    for (const entry of this._entries()) columns.get(entry.position)!.push(entry);
    for (const [position, column] of columns) {
      columns.set(
        position,
        [...column].sort((a, b) => a.item.seq - b.item.seq)
      );
    }
    return columns;
  }

  private _onStatesChanged(): void {
    const entries = this._entries();
    this._announceChanges(entries);
    this._forgetGone(entries);

    // ホバー / フォーカス中のトースト (loading 等) が update() で自動消去タイマーを
    // 開始した場合、そのまま消えないよう即座に一時停止を同期する。
    for (const entry of entries) {
      if (
        (this._hovered.has(entry.key) || this._focused.has(entry.key)) &&
        !entry.item.paused &&
        !entry.item.dismissing &&
        entry.item.duration > 0
      ) {
        entry.controller.pauseTimer(entry.item.id);
      }
    }

    const shown = entries.filter((e) => !e.item.dismissing).length;
    if (shown > this._shownCount) this._needsRaise = true;
    this._shownCount = shown;
    this._revision++;
  }

  // ─── Announcements (persistent live regions) ────────────
  //
  // ライブ領域は、中身が変わる *前から* DOM にある必要がある。role="status" を持つ要素を
  // 中身ごと後から挿入すると、読み上げるかどうかがスクリーンリーダーによってまちまちになる。
  // そこで常設の領域を2つ (polite / assertive) 置き、新しいトーストの文をそこへ流し込む。

  private _announceChanges(entries: Entry[]): void {
    const polite: string[] = [];
    const assertive: string[] = [];
    for (const { key, item, controller } of entries) {
      if (item.dismissing) continue;
      const signature = signatureOf(item);
      if (this._announced.get(key) === signature) continue;
      this._announced.set(key, signature);
      const text = announcementOf(item, this._textsOf(controller).actionsAvailable);
      (item.type === 'error' ? assertive : polite).push(text);
    }
    if (polite.length) this._announce('polite', polite);
    if (assertive.length) this._announce('assertive', assertive);
  }

  private _announce(region: LiveRegion, texts: string[]): void {
    if (!this._regionsReady) {
      this._pendingAnnouncements = {
        ...this._pendingAnnouncements,
        [region]: [...this._pendingAnnouncements[region], ...texts],
      };
      return;
    }
    const text = texts.join(' ');
    if (region === 'polite') this._politeText = freshText(text, this._politeText);
    else this._assertiveText = freshText(text, this._assertiveText);

    clearTimeout(this._clearTimers[region]);
    this._clearTimers = {
      ...this._clearTimers,
      [region]: setTimeout(() => {
        if (region === 'polite') this._politeText = '';
        else this._assertiveText = '';
      }, LIVE_REGION_CLEAR_MS),
    };
  }

  /** 描画のたびに呼ぶ。領域が DOM に入ってから少し待って、溜めていた文を流す。 */
  private _scheduleRegionsReady(): void {
    if (this._regionsReady || this._settleTimer !== undefined) return;
    this._settleTimer = setTimeout(() => {
      this._settleTimer = undefined;
      if (!this.isConnected) return;
      this._regionsReady = true;
      const pending = this._pendingAnnouncements;
      this._pendingAnnouncements = { polite: [], assertive: [] };
      if (pending.polite.length) this._announce('polite', pending.polite);
      if (pending.assertive.length) this._announce('assertive', pending.assertive);
    }, LIVE_REGION_SETTLE_MS);
  }

  private _forgetGone(entries: Entry[]): void {
    const alive = new Set(entries.map((e) => e.key));
    for (const key of this._announced.keys()) {
      if (!alive.has(key)) this._announced.delete(key);
    }
    this._hovered = new Set([...this._hovered].filter((k) => alive.has(k)));
    this._focused = new Set([...this._focused].filter((k) => alive.has(k)));
  }

  // ─── Pause while hovered or focused ─────────────────────
  //
  // ホバーだけで止めると、キーボードで閉じるボタンやアクションに移ったあいだに
  // トーストが消えてしまう (WCAG 2.2.1 Timing Adjustable)。

  private _setHovered(entry: Entry, on: boolean): void {
    this._hovered = this._toggled(this._hovered, entry.key, on);
    this._syncPause(entry);
  }

  private _onFocusIn(entry: Entry, e: FocusEvent): void {
    // トーストの外から入ってきたときだけ記録する (トースト間の移動では元の位置を保つ)。
    // 何も無いところ (body) から入ってきたら、戻す先は無い。
    const from = e.relatedTarget;
    if (!(from instanceof Node) || !this._isInsideToasts(from)) {
      this._returnFocus = this._resolveReturnFocus(from);
    }
    this._lastFocusOut = null;
    this._focused = this._toggled(this._focused, entry.key, true);
    this._syncPause(entry);
  }

  /**
   * `relatedTarget` が Shadow DOM の host に丸められていた場合、直前の `focusout` の
   * `composedPath()[0]` から取得した実際の内側要素を優先して返す。
   */
  private _resolveReturnFocus(from: EventTarget | null): HTMLElement | null {
    if (!(from instanceof HTMLElement)) return null;
    const deep = this._lastFocusOut;
    if (deep && deep.isConnected && this._isInsideHost(deep, from)) {
      return deep;
    }
    return from;
  }

  private _isInsideHost(node: Node, host: Element): boolean {
    let current: Node | null = node;
    while (current) {
      if (current === host) return true;
      const root = current.getRootNode();
      current = current.parentNode ?? (root instanceof ShadowRoot ? root.host : null);
    }
    return false;
  }

  private _onFocusOut(entry: Entry, e: FocusEvent): void {
    const card = e.currentTarget as HTMLElement;
    // カードの中でボタン間を移っただけなら止めたままにする。
    if (e.relatedTarget instanceof Node && card.contains(e.relatedTarget)) return;
    this._focused = this._toggled(this._focused, entry.key, false);
    this._syncPause(entry);
  }

  // ─── Focus after a user dismissal ───────────────────────
  //
  // フォーカスを持っているトーストを閉じると、ボタンごと DOM から消えてフォーカスが
  // body に落ち、キーボード利用者は位置を見失う。同じ列の隣のトーストへ移し、
  // 残っていなければトーストに入る前の位置へ戻す。

  private _isInsideToasts(node: Node): boolean {
    return node === this || (this.renderRoot as ShadowRoot).contains(node);
  }

  private _cardOf(key: string): HTMLElement | null {
    const cards = this.renderRoot.querySelectorAll<HTMLElement>('.toast-card');
    return [...cards].find((card) => card.dataset.key === key) ?? null;
  }

  /** 同じ列で、閉じた1枚の次 (無ければ前) に残るトースト。 */
  private _neighbourOf(entry: Entry): Entry | null {
    const column = (this._columns().get(entry.position) ?? []).filter(
      (e) => e.key === entry.key || !e.item.dismissing
    );
    const index = column.findIndex((e) => e.key === entry.key);
    if (index < 0) return null;
    return column[index + 1] ?? column[index - 1] ?? null;
  }

  /**
   * 閉じるボタン・アクションボタンから閉じる。キーボードで押した (`detail === 0`) ときだけ、
   * フォーカスの行き先を決める。マウスのクリックでもボタンにフォーカスが入るブラウザ
   * (Chrome など) で隣へ移すと、隣のトーストがフォーカス中として一時停止したまま消えなくなる。
   */
  private _dismissByUser(entry: Entry, e: MouseEvent): void {
    const card = this._cardOf(entry.key);
    const active = (this.renderRoot as ShadowRoot).activeElement;
    const byKeyboard = e.detail === 0;
    const hadFocus = byKeyboard && !!card && !!active && card.contains(active);
    const neighbour = hadFocus ? this._neighbourOf(entry) : null;

    entry.controller.dismiss(entry.item.id);
    if (!hadFocus) return;

    const next = neighbour
      ? this._cardOf(neighbour.key)?.querySelector<HTMLElement>('.toast-close')
      : null;
    if (next) {
      next.focus();
      return;
    }
    const back = this._returnFocus;
    this._returnFocus = null;
    if (back?.isConnected) back.focus();
  }

  private _toggled(set: Set<string>, key: string, on: boolean): Set<string> {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    return next;
  }

  private _syncPause({ key, item, controller }: Entry): void {
    if (this._hovered.has(key) || this._focused.has(key)) controller.pauseTimer(item.id);
    else controller.resumeTimer(item.id);
  }

  // ─── Top layer ──────────────────────────────────────────

  private _columnElements(): HTMLElement[] {
    return [...(this.renderRoot?.querySelectorAll<HTMLElement>('.container') ?? [])];
  }

  /**
   * トーストの列をトップレイヤーの最前面へ載せ直す。新しいトーストが出たときと、
   * ダイアログがトップレイヤーに載ったとき — トーストは常にダイアログより上に出す。
   */
  private _raise(): void {
    for (const column of this._columnElements()) raiseInTopLayer(column);
  }

  /**
   * 描画のあとで呼ぶ。新しく作られた列 (位置の変更・別コントローラーの追加) は
   * まだトップレイヤーに載っていないので載せる。トーストが増えていれば全列を載せ直す。
   */
  private _syncTopLayer(): void {
    if (this._needsRaise) {
      this._needsRaise = false;
      this._raise();
      return;
    }
    for (const column of this._columnElements()) showInTopLayer(column);
  }

  /** 同じ major の古いコピーのコントローラーには後から増えた文言が無いので、既定と重ねる。 */
  private _textsOf(controller: ToastController | undefined): Readonly<Required<ToastTexts>> {
    return { ...DEFAULT_TOAST_TEXTS, ...controller?.texts };
  }

  // ─── Icon Rendering ─────────────────────────────────────

  private _renderIcon(type: ToastType): TemplateResult {
    switch (type) {
      case 'success':
        return html`<svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <polyline points="9,12 11,14 15,10" />
        </svg>`;
      case 'error':
        return html`<svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="15" y1="9" x2="9" y2="15" />
          <line x1="9" y1="9" x2="15" y2="15" />
        </svg>`;
      case 'warning':
        return html`<svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
          />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>`;
      case 'info':
        return html`<svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>`;
      case 'loading':
        return html`
          <div class="toast-spinner">
            <div class="toast-spinner-half">
              <div class="toast-spinner-inner"></div>
            </div>
          </div>
        `;
    }
  }

  // ─── Toast Rendering ────────────────────────────────────

  private _renderToast(entry: Entry): TemplateResult {
    const { item, controller } = entry;
    return html`
      <div class="toast-slot" ?data-dismissing=${item.dismissing}>
        <div
          class="toast-card"
          data-key=${entry.key}
          data-type=${item.type}
          ?data-dismissing=${item.dismissing}
          ?data-paused=${item.paused}
          @mouseenter=${() => this._setHovered(entry, true)}
          @mouseleave=${() => this._setHovered(entry, false)}
          @focusin=${(e: FocusEvent) => this._onFocusIn(entry, e)}
          @focusout=${(e: FocusEvent) => this._onFocusOut(entry, e)}
        >
          <div class="toast-body">
            <span class="toast-icon icon-${item.type}" aria-hidden="true">
              ${this._renderIcon(item.type)}
            </span>
            <div class="toast-text">
              <p class="toast-message" ?data-titled=${!!item.description}>${item.message}</p>
              ${
                item.description
                  ? html`<p class="toast-description">${item.description}</p>`
                  : nothing
              }
              ${
                item.action
                  ? html`<button
                    type="button"
                    class="toast-action-btn"
                    @click=${(e: MouseEvent) => {
                      item.action!.onClick();
                      // onClick() がフォーカスを別の場所 (開いたダイアログなど) へ移していたら、
                      // _dismissByUser() はそれを奪わない (カードがフォーカスを持っていない)。
                      this._dismissByUser(entry, e);
                    }}
                  >
                    ${item.action.label}
                  </button>`
                  : nothing
              }
            </div>
            <div class="toast-close-wrap">
              ${
                item.duration > 0 && item.type !== 'loading'
                  ? keyed(
                      item.timerGeneration ?? 0,
                      html`<svg class="toast-timer-ring" viewBox="0 0 24 24" aria-hidden="true">
                      <circle class="toast-timer-track" cx="12" cy="12" r="10" />
                      <circle
                        class="toast-timer-fill"
                        cx="12"
                        cy="12"
                        r="10"
                        style="animation-duration:${item.duration}ms"
                      />
                    </svg>`
                    )
                  : nothing
              }
              <button
                type="button"
                class="toast-close"
                @click=${(e: MouseEvent) => this._dismissByUser(entry, e)}
                aria-label=${this._textsOf(controller).closeLabel}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ─── Main Render ────────────────────────────────────────

  override render(): TemplateResult {
    const regionLabel = this._textsOf(this.controller ?? this._attached[0]).regionLabel;

    return html`
      ${repeat(
        [...this._columns()],
        ([position]) => position,
        ([position, column]) => html`
          <div
            class="container"
            popover="manual"
            data-position=${position}
            role="region"
            aria-label=${regionLabel}
          >
            ${repeat(
              column,
              (entry) => entry.key,
              (entry) => this._renderToast(entry)
            )}
          </div>
        `
      )}
      ${this._renderLiveRegions()}
    `;
  }

  /**
   * 読み上げはこの常設の2領域が担う (カード自身はライブ領域にしない — 入れ子の
   * ライブ領域は二重読み上げの原因になる)。トーストが無い間も DOM に置いておく。
   */
  private _renderLiveRegions(): TemplateResult {
    return html`
      <div class="visually-hidden" role="status">${this._politeText}</div>
      <div class="visually-hidden" role="alert">${this._assertiveText}</div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'konomi-toast-v8': ToastContainer;
  }
}

defineElement(TOAST_TAG, ToastContainer);
