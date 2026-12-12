type Listener = () => void;

interface OpenDialogEntry {
  readonly token: symbol;
  readonly element: HTMLDialogElement;
}

export interface TopModalDialogSnapshot {
  readonly dialog: HTMLDialogElement | null;
  readonly revision: number;
}

const EMPTY_SNAPSHOT: TopModalDialogSnapshot = Object.freeze({ dialog: null, revision: 0 });

const openDialogs: OpenDialogEntry[] = [];
const listeners = new Set<Listener>();
let revision = 0;
let cachedSnapshot: TopModalDialogSnapshot = EMPTY_SNAPSHOT;

function pruneDisconnected(): void {
  for (let i = openDialogs.length - 1; i >= 0; i -= 1) {
    if (!openDialogs[i]?.element.isConnected) {
      openDialogs.splice(i, 1);
    }
  }
}

function refreshSnapshot(): void {
  let top: HTMLDialogElement | null = null;
  for (let i = openDialogs.length - 1; i >= 0; i -= 1) {
    const entry = openDialogs[i];
    if (entry?.element.isConnected) {
      top = entry.element;
      break;
    }
  }
  revision += 1;
  cachedSnapshot = Object.freeze({ dialog: top, revision });
}

function emit(): void {
  refreshSnapshot();
  for (const listener of listeners) {
    listener();
  }
}

/**
 * 現在 Top Layer で開いている最前面の `<dialog>` と単調増加するリビジョン番号を返す。
 * モーダル表示中は `<dialog>` 外の要素が `inert` かつ背面になるため、
 * `<ToastViewport />` はこの要素内へポータル描画して視認性と操作性を両立する。
 */
export function getTopModalDialogSnapshot(): TopModalDialogSnapshot {
  if (cachedSnapshot.dialog && !cachedSnapshot.dialog.isConnected) {
    return EMPTY_SNAPSHOT;
  }
  return cachedSnapshot;
}

export function getServerTopModalDialogSnapshot(): TopModalDialogSnapshot {
  return EMPTY_SNAPSHOT;
}

export function subscribeTopModalDialog(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function registerOpenModalDialog(el: HTMLDialogElement): () => void {
  pruneDisconnected();
  const token = Symbol('modal-dialog');
  openDialogs.push({ token, element: el });
  emit();

  let active = true;
  return () => {
    if (!active) {
      return;
    }
    active = false;
    const idx = openDialogs.findIndex((entry) => entry.token === token);
    if (idx !== -1) {
      openDialogs.splice(idx, 1);
      pruneDisconnected();
      emit();
    }
  };
}
