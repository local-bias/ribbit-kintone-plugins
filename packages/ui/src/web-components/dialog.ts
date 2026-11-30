import { DialogController } from './controller';
import { defineElement, ensureLibraryElement } from './define-element';
import { OverlayDialog } from './overlay-dialog';
import type {
  AlertOptions,
  ConfirmOptions,
  DialogConfig,
  DialogResult,
  DialogWidth,
  FormOptions,
  QueueOptions,
  ShowOptions,
  StepFormOptions,
  StepFormStepInput,
  StepsOptions,
  TaskItemInput,
} from './types';
import { DIALOG_TAG } from './version';

class DialogSingleton {
  readonly #controller = new DialogController();
  #element: OverlayDialog | null = null;

  #ensureElement(): void {
    if (this.#element?.isConnected) return;
    if (typeof document === 'undefined') return;

    defineElement(DIALOG_TAG, OverlayDialog);
    const el = document.createElement(DIALOG_TAG) as OverlayDialog;
    // タグを無関係な要素に先取りされていたら、それを body に差し込まない (警告は出る)。
    if (!ensureLibraryElement(el, DIALOG_TAG)) return;
    el.controller = this.#controller;
    document.body.appendChild(el);
    this.#element = el;
  }

  // ─── Configuration ───────────────────────────────────────

  configure(config: DialogConfig): void {
    this.#controller.configure(config);
  }

  // ─── Core ────────────────────────────────────────────────

  show(options?: ShowOptions): void {
    this.#ensureElement();
    this.#controller.show(options);
  }

  hide(): void {
    this.#controller.hide();
  }

  // ─── Alert / Confirm ─────────────────────────────────────

  alert(optionsOrLabel: string | AlertOptions): Promise<DialogResult> {
    this.#ensureElement();
    return this.#controller.alert(optionsOrLabel);
  }

  confirm(optionsOrLabel: string | ConfirmOptions): Promise<boolean> {
    this.#ensureElement();
    return this.#controller.confirm(optionsOrLabel);
  }

  // ─── Form ──────────────────────────────────────────────────

  form<TSchema extends { _output: unknown; safeParse: (data: unknown) => any; _def: any }>(
    schema: TSchema,
    options?: FormOptions<TSchema['_output']>
  ): Promise<TSchema['_output'] | null> {
    this.#ensureElement();
    return this.#controller.form(schema, options);
  }

  // ─── Step Form ─────────────────────────────────────────────

  showStepForm(
    steps: StepFormStepInput[],
    options?: StepFormOptions
  ): Promise<Record<string, unknown> | null> {
    this.#ensureElement();
    return this.#controller.showStepForm(steps, options);
  }

  onStepNext(): void {
    this.#controller.onStepNext();
  }

  onStepPrev(): void {
    this.#controller.onStepPrev();
  }

  // ─── Form field updates (単発フォーム / ウィザード共通) ────

  updateFormField(fieldKey: string, value: unknown): void {
    this.#controller.updateFormField(fieldKey, value);
  }

  touchFormField(fieldKey: string): void {
    this.#controller.touchFormField(fieldKey);
  }

  // ─── Loading helpers ─────────────────────────────────────

  showLoading(label?: string): void {
    this.#ensureElement();
    this.#controller.showLoading(label);
  }

  setProgress(percent: number): void {
    this.#controller.setProgress(percent);
  }

  setLabel(label: string): void {
    this.#controller.setLabel(label);
  }

  setDescription(description: string): void {
    this.#controller.setDescription(description);
  }

  setHtml(html: string): void {
    this.#controller.setHtml(html);
  }

  setWidth(width: DialogWidth | null): void {
    this.#controller.setWidth(width);
  }

  // ─── Queue ───────────────────────────────────────────────

  setQueueItems(items: TaskItemInput[]): void {
    this.#controller.setQueueItems(items);
  }

  showQueue(items: TaskItemInput[], titleOrOptions?: string | QueueOptions): void {
    this.#ensureElement();
    this.#controller.showQueue(items, titleOrOptions);
  }

  activateQueue(key: string): void {
    this.#controller.activateQueue(key);
  }

  completeQueue(key: string): void {
    this.#controller.completeQueue(key);
  }

  skipQueue(key: string): void {
    this.#controller.skipQueue(key);
  }

  failQueue(key: string): void {
    this.#controller.failQueue(key);
  }

  setTitle(title: string): void {
    this.#controller.setTitle(title);
  }

  clearQueue(): void {
    this.#controller.clearQueue();
  }

  // ─── Steps (常駐クローム) ─────────────────────────────────

  setStepItems(items: TaskItemInput[]): void {
    this.#controller.setStepItems(items);
  }

  showSteps(items: TaskItemInput[], options?: StepsOptions): void {
    this.#ensureElement();
    this.#controller.showSteps(items, options);
  }

  activateStep(key: string): void {
    this.#controller.activateStep(key);
  }

  completeStep(key: string): void {
    this.#controller.completeStep(key);
  }

  skipStep(key: string): void {
    this.#controller.skipStep(key);
  }

  failStep(key: string): void {
    this.#controller.failStep(key);
  }

  clearSteps(): void {
    this.#controller.clearSteps();
  }

  // ─── Advanced ────────────────────────────────────────────

  get controller(): DialogController {
    return this.#controller;
  }
}

export const dialog = new DialogSingleton();
