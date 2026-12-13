import { LAUNCHER_Z_INDEX, NOTICE_ROOT_ID } from '@/lib/constants';
import { whenBodyReady } from './dom';

/**
 * 画面右下に出す最小限の通知（Shadow Root 隔離）
 *
 * セーフモードのように、ランチャーを開かなくても気づいてほしい状態を知らせる。
 * ランチャーの描画に失敗しても出せるよう、Reactを使わずネイティブの Shadow DOM のみで描画する。
 * 文字列は全て`textContent`で入れる。
 */

export type NoticeLevel = 'info' | 'warning' | 'error';

export type NoticeContent = {
  level: NoticeLevel;
  message: string;
  actions: { label: string; href: string }[];
};

export type Notice = {
  show: (content: NoticeContent) => void;
};

const LEVEL_RANK: Record<NoticeLevel, number> = { info: 0, warning: 1, error: 2 };

const NOTICE_STYLES = `
:host {
  all: initial;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Yu Gothic UI", sans-serif;
}
.notice {
  position: fixed;
  right: 96px;
  bottom: 24px;
  z-index: ${LAUNCHER_Z_INDEX};
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  max-width: min(460px, calc(100vw - 32px));
  margin: 0;
  padding: 12px 16px;
  border: 1px solid oklch(0.18 0.02 258 / 0.12);
  border-left: 2px solid oklch(0.46 0.122 246);
  background: oklch(1 0 0);
  color: oklch(0.24 0.022 260);
  box-shadow: 0 2px 4px oklch(0.16 0.04 260 / 0.08), 0 8px 20px -4px oklch(0.16 0.04 260 / 0.1);
  font-size: 13.5px;
  line-height: 1.6;
  text-align: left;
}
.notice[data-level="warning"] {
  border-left-color: oklch(0.6 0.115 74);
}
.notice[data-level="error"] {
  border-left-color: oklch(0.49 0.145 24);
}
.notice p {
  flex: 1 1 100%;
  margin: 0;
  padding: 0;
  color: inherit;
  font-size: inherit;
}
.notice a,
.notice button {
  box-sizing: border-box;
  min-height: 32px;
  margin: 0;
  padding: 4px 10px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: oklch(0.46 0.122 246);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
}
.notice a:hover {
  background: oklch(0.92 0.028 244 / 0.42);
}
.notice button {
  margin-left: auto;
  color: oklch(0.54 0.018 258);
}
.notice button:hover {
  background: oklch(0.964 0.008 255);
  color: oklch(0.24 0.022 260);
}
.notice a:focus-visible,
.notice button:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px oklch(0.46 0.122 246 / 0.2);
}
@media (max-width: 480px) {
  .notice {
    right: 16px;
    bottom: 84px;
    left: 16px;
    max-width: none;
  }
}
`;

/**
 * 利用者が閉じた後に、新しい通知を出すか判定します
 *
 * 閉じたものと同じか軽い通知は出さない(何度も出ると邪魔になる)。
 * より重い通知は出す(警告を閉じた後に起きた読み込み失敗などを、黙って隠さない)。
 *
 * @param dismissedLevel 閉じた通知の重要度。まだ閉じていなければ`null`
 */
export const shouldShowAfterDismiss = (
  dismissedLevel: NoticeLevel | null,
  level: NoticeLevel
): boolean => dismissedLevel === null || LEVEL_RANK[level] > LEVEL_RANK[dismissedLevel];

export const createNotice = (dismissLabel: string): Notice => {
  let host: HTMLElement | null = null;
  let box: HTMLElement | null = null;
  let current: NoticeLevel | null = null;
  let dismissedLevel: NoticeLevel | null = null;

  const ensureBox = (): HTMLElement => {
    if (host && box) {
      return box;
    }
    host = document.createElement('div');
    host.id = NOTICE_ROOT_ID;
    if (typeof host.attachShadow === 'function') {
      box = document.createElement('div');
      box.className = 'notice';
      const shadow = host.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = NOTICE_STYLES;
      shadow.append(style, box);
    } else {
      box = host;
    }
    return box;
  };

  const render = (content: NoticeContent) => {
    const target = ensureBox();
    target.dataset.level = content.level;
    target.setAttribute('role', content.level === 'error' ? 'alert' : 'status');

    const message = document.createElement('p');
    message.textContent = content.message;

    const actions = content.actions.map(({ label, href }) => {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      return link;
    });

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.textContent = dismissLabel;
    dismiss.addEventListener('click', () => {
      dismissedLevel = current;
      host?.remove();
    });

    current = content.level;
    target.replaceChildren(message, ...actions, dismiss);
    if (host && !host.isConnected) {
      document.body.appendChild(host);
    }
  };

  return {
    show: (content) => {
      if (!shouldShowAfterDismiss(dismissedLevel, content.level)) {
        return;
      }
      whenBodyReady(() => render(content));
    },
  };
};
