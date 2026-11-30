import { defineElement, ensureLibraryElement } from '../define-element';
import { getShared } from '../shared-global';
import { MAJOR, TOAST_TAG } from '../version';
import { ToastController } from './controller';
import { ToastContainer } from './toast-container';
import type { ToastConfig, ToastItem, ToastOptions, ToastTexts } from './types';

/**
 * 同じ major のコピーが共有するトーストの置き場。最初に要素を作ったコピーがここに置き、
 * 後から来たコピーは自分のコントローラーをその要素に繋ぐ — コンテナが1つなので、
 * 別々のコピーのトーストも同じ隅で重ならずに積み上がる。
 */
interface ToastHost {
  element: ToastContainer | null;
}

function toastHost(): ToastHost {
  return getShared<ToastHost>(`toast-host@${MAJOR}`, () => ({ element: null }));
}

class ToastSingleton {
  readonly #controller = new ToastController();
  #element: ToastContainer | null = null;
  #detach: (() => void) | null = null;

  #ensureElement(): void {
    if (this.#element?.isConnected) return;
    if (typeof document === 'undefined') return;

    this.#detach?.();
    this.#detach = null;
    this.#element = null;

    const host = toastHost();
    const shared = host.element;
    if (shared?.isConnected && typeof shared.attachController === 'function') {
      this.#detach = shared.attachController(this.#controller);
      this.#element = shared;
      return;
    }

    defineElement(TOAST_TAG, ToastContainer);
    const el = document.createElement(TOAST_TAG) as ToastContainer;
    // タグを無関係な要素に先取りされていたら、それを body に差し込まない (警告は出る)。
    if (!ensureLibraryElement(el, TOAST_TAG)) return;
    el.controller = this.#controller;
    document.body.appendChild(el);
    host.element = el;
    this.#element = el;
  }

  // ─── Configuration ──────────────────────────────────────

  configure(config: Partial<ToastConfig> & { texts?: ToastTexts }): void {
    this.#controller.configure(config);
  }

  // ─── Show Methods ───────────────────────────────────────

  show(options: ToastOptions): string {
    this.#ensureElement();
    return this.#controller.show(options);
  }

  success(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    this.#ensureElement();
    return this.#controller.success(message, options);
  }

  error(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    this.#ensureElement();
    return this.#controller.error(message, options);
  }

  warning(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    this.#ensureElement();
    return this.#controller.warning(message, options);
  }

  info(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    this.#ensureElement();
    return this.#controller.info(message, options);
  }

  loading(message: string, options?: Omit<ToastOptions, 'type' | 'message'>): string {
    this.#ensureElement();
    return this.#controller.loading(message, options);
  }

  // ─── Dismiss ────────────────────────────────────────────

  dismiss(id: string): void {
    this.#controller.dismiss(id);
  }

  dismissAll(): void {
    this.#controller.dismissAll();
  }

  // ─── Update ─────────────────────────────────────────────

  update(
    id: string,
    patch: Partial<Pick<ToastItem, 'message' | 'description' | 'type' | 'action'>> & {
      duration?: number;
    }
  ): void {
    this.#controller.update(id, patch);
  }

  // ─── Advanced ───────────────────────────────────────────

  get controller(): ToastController {
    return this.#controller;
  }
}

export const toast = new ToastSingleton();
