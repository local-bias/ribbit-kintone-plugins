import type { Transition } from '@/schema/plugin-config';

export type TransitionUrlContext = {
  appId: string | number | null | undefined;
  guestSpaceId?: string | null;
};

/**
 * 遷移先定義から kintone 内の遷移先 URL を解決する。
 * `default`（保存したレコード詳細画面）または不正な設定の場合は `null` を返す。
 */
export const resolveTransitionUrl = (
  transition: Transition | undefined,
  context: TransitionUrlContext
): string | null => {
  if (!transition) {
    return null;
  }

  const guestPath = context.guestSpaceId ? `guest/${context.guestSpaceId}/` : '';
  const baseUrl = `/k/${guestPath}`;

  switch (transition.type) {
    case 'app': {
      const value = transition.value.trim();
      return value ? `${baseUrl}${value}` : null;
    }
    case 'space': {
      const value = transition.value.trim();
      return value ? `${baseUrl}#/space/${value}` : null;
    }
    case 'create': {
      if (context.appId === null || context.appId === undefined || context.appId === '') {
        return null;
      }
      return `${baseUrl}${context.appId}/edit`;
    }
    case 'portal':
      return baseUrl;
    case 'custom': {
      const value = transition.value.trim();
      return value || null;
    }
    case 'default':
    default:
      return null;
  }
};
