import { getShared } from '../shared-global';
import {
  createInitialToastState,
  DEFAULT_TOAST_TEXTS,
  type ToastConfig,
  type ToastItem,
  type ToastOptions,
  type ToastState,
  type ToastTexts,
} from './types';

type Listener = (state: ToastState) => void;

/** コピー間で共有する通し番号 (ToastItem.seq)。プロトコルなので鍵の `@1` は上げない。 */
function nextToastSeq(): number {
  const counter = getShared('toast-seq@1', () => ({ value: 0 }));
  counter.value++;
  return counter.value;
}

/** dismiss アニメーション完了までの待ち時間 (ms) */
const DISMISS_ANIMATION_MS = 400;

export class ToastController {
  #state: ToastState;
  #listeners = new Set<Listener>();

  // ─── Per-toast timer management ─────────────────────────
  #timers = new Map<string, ReturnType<typeof setTimeout>>();
  #timerStartedAt = new Map<string, number>();
  #nextId = 0;
  #texts: Required<ToastTexts> = { ...DEFAULT_TOAST_TEXTS };

  constructor() {
    this.#state = createInitialToastState();
  }

  // ─── Observable ─────────────────────────────────────────

  get state(): Readonly<ToastState> {
    return this.#state;
  }

  subscribe(fn: Listener): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  #emitVersion = 0;

  #emit(): void {
    const version = ++this.#emitVersion;
    const snapshot: ToastState = { ...this.#state, items: [...this.#state.items] };
    for (const fn of this.#listeners) {
      fn(snapshot);
      // リスナーが同期的に状態を進めた場合、入れ子の #emit が最新の状態を配り終えている。
      if (this.#emitVersion !== version) return;
    }
  }

  #update(patch: Partial<ToastState>): void {
    Object.assign(this.#state, patch);
    this.#emit();
  }

  // ─── Configuration ──────────────────────────────────────

  configure(config: Partial<ToastConfig> & { texts?: ToastTexts }): void {
    const patch: Partial<ToastState> = {};
    if (config.position != null) patch.position = config.position;
    if (config.maxVisible != null) patch.maxVisible = config.maxVisible;
    if (config.defaultDuration != null) patch.defaultDuration = config.defaultDuration;
    if (config.texts) this.#texts = { ...this.#texts, ...config.texts };
    if (Object.keys(patch).length > 0) {
      this.#update(patch);
    } else if (config.texts) {
      this.#emit();
    }
  }

  /** Current effective default texts (built-ins merged with any `configure({ texts })` override). */
  get texts(): Readonly<Required<ToastTexts>> {
    return this.#texts;
  }

  // ─── Show ───────────────────────────────────────────────

  show(options: ToastOptions): string {
    const id = `toast-${++this.#nextId}`;
    const duration = options.duration ?? this.#state.defaultDuration;

    const item: ToastItem = {
      id,
      type: options.type ?? 'info',
      message: options.message,
      description: options.description ?? '',
      action: options.action ?? null,
      duration,
      remainingMs: duration,
      paused: false,
      dismissing: false,
      seq: nextToastSeq(),
      timerGeneration: 0,
    };

    const items = [...this.#state.items, item];
    this.#update({ items });

    if (duration > 0) {
      this.#startTimer(id, duration);
    }

    this.#enforceMaxVisible();
    return id;
  }

  success(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    return this.show({ ...options, type: 'success', message });
  }

  error(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    return this.show({ ...options, type: 'error', message });
  }

  warning(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    return this.show({ ...options, type: 'warning', message });
  }

  info(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    return this.show({ ...options, type: 'info', message });
  }

  loading(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    // loading は duration: 0 がデフォルト (明示的に指定した場合のみ上書き)
    return this.show({ duration: 0, ...options, type: 'loading', message });
  }

  // ─── Dismiss ────────────────────────────────────────────

  dismiss(id: string): void {
    const item = this.#findItem(id);
    if (!item || item.dismissing) return;
    this.#beginDismiss(id);
  }

  dismissAll(): void {
    const targets = new Set<string>();
    for (const item of this.#state.items) {
      this.#clearTimer(item.id);
      this.#timerStartedAt.delete(item.id);
      if (!item.dismissing) {
        targets.add(item.id);
      }
    }

    if (targets.size === 0) return;

    const items = this.#state.items.map((item) =>
      targets.has(item.id) ? { ...item, dismissing: true, paused: true } : item
    );
    this.#update({ items });

    // この呼び出しで対象にした ID だけを退出アニメーション後に取り除く。
    // 直後に新しく表示され、さらに個別 dismiss() された別トーストを途中で巻き込まない。
    setTimeout(() => {
      const remaining = this.#state.items.filter((i) => !targets.has(i.id));
      this.#update({ items: remaining });
    }, DISMISS_ANIMATION_MS);
  }

  // ─── Update ─────────────────────────────────────────────

  update(
    id: string,
    patch: Partial<Pick<ToastItem, 'message' | 'description' | 'type' | 'action'>> & {
      /** duration を変更する場合に指定。loading→非loading 遷移時は省略で defaultDuration を自動適用 */
      duration?: number;
    }
  ): void {
    const item = this.#findItem(id);
    if (!item || item.dismissing) return;

    const { duration: newDuration, ...rest } = patch;
    const isLeavingLoading =
      item.type === 'loading' && rest.type != null && rest.type !== 'loading';

    const nextDuration =
      newDuration !== undefined
        ? newDuration
        : isLeavingLoading
          ? this.#state.defaultDuration
          : undefined;

    if (nextDuration !== undefined) {
      // 明示的な duration 変更、または loading → 非loading 遷移:
      // 既存タイマーを必ず解除し、一時停止中なら新しい残り時間だけ反映して停止状態を維持する。
      const keepPaused = item.paused && nextDuration > 0;
      this.#clearTimer(id);
      this.#timerStartedAt.delete(id);
      // 購読リスナー (ホバー/フォーカス中の一時停止同期) が同期的に pauseTimer() を
      // 呼べるよう、#updateItem() より先にタイマーを起動しておく。
      if (nextDuration > 0 && !keepPaused) {
        this.#startTimer(id, nextDuration);
      }
      this.#updateItem(id, {
        ...rest,
        duration: nextDuration,
        remainingMs: nextDuration,
        paused: keepPaused,
        timerGeneration: (item.timerGeneration ?? 0) + 1,
      });
    } else {
      this.#updateItem(id, rest);
    }
  }

  // ─── Timer control (called from component) ─────────────

  pauseTimer(id: string): void {
    const item = this.#findItem(id);
    if (!item || item.paused || item.dismissing || item.duration <= 0) return;

    const startedAt = this.#timerStartedAt.get(id);
    if (startedAt == null) return;

    this.#clearTimer(id);
    const elapsed = Date.now() - startedAt;
    const remainingMs = Math.max(0, item.remainingMs - elapsed);
    this.#timerStartedAt.delete(id);

    this.#updateItem(id, { paused: true, remainingMs });
  }

  resumeTimer(id: string): void {
    const item = this.#findItem(id);
    if (!item || !item.paused || item.dismissing || item.duration <= 0) return;

    // 一時停止した時点で残り時間が 0 に達していたら、タイマーを再起動せず即座に閉じる。
    if (item.remainingMs <= 0) {
      this.#beginDismiss(id);
      return;
    }

    this.#updateItem(id, { paused: false });

    const updated = this.#findItem(id);
    if (updated && !updated.paused && !updated.dismissing && updated.remainingMs > 0) {
      this.#startTimer(id, updated.remainingMs);
    }
  }

  // ─── Internal ───────────────────────────────────────────

  #startTimer(id: string, durationMs: number): void {
    this.#clearTimer(id);
    this.#timerStartedAt.set(id, Date.now());
    this.#timers.set(
      id,
      setTimeout(() => {
        this.#timers.delete(id);
        this.#timerStartedAt.delete(id);
        this.#beginDismiss(id);
      }, durationMs)
    );
  }

  #clearTimer(id: string): void {
    const timer = this.#timers.get(id);
    if (timer != null) {
      clearTimeout(timer);
      this.#timers.delete(id);
    }
  }

  #beginDismiss(id: string): void {
    this.#clearTimer(id);
    this.#timerStartedAt.delete(id);

    const item = this.#findItem(id);
    if (!item || item.dismissing) return;

    this.#updateItem(id, { dismissing: true, paused: true });

    setTimeout(() => {
      this.#removeItem(id);
    }, DISMISS_ANIMATION_MS);
  }

  #removeItem(id: string): void {
    const items = this.#state.items.filter((i) => i.id !== id);
    this.#update({ items });
  }

  #updateItem(id: string, patch: Partial<ToastItem>): void {
    const items = this.#state.items.map((item) => (item.id === id ? { ...item, ...patch } : item));
    this.#update({ items });
  }

  #findItem(id: string): ToastItem | undefined {
    return this.#state.items.find((i) => i.id === id);
  }

  #enforceMaxVisible(): void {
    const active = this.#state.items.filter((i) => !i.dismissing);
    const excess = active.length - this.#state.maxVisible;
    if (excess <= 0) return;

    for (let i = 0; i < excess; i++) {
      const item = active[i];
      if (item) this.#beginDismiss(item.id);
    }
  }
}
