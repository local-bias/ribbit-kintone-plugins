import { css } from '@emotion/css';
import { store } from '@repo/jotai';
import { manager } from '@/lib/event-manager';
import { pluginConfigAtom } from '../public-state';

manager.add(['app.record.index.show'], (event) => {
  const config = store.get(pluginConfigAtom);
  const { viewId } = config.common;

  if (event.viewId !== Number(viewId)) {
    return event;
  }

  document.body.classList.add(css`
    .gaia-mobile-v2-viewpanel-footer,
    .goog-tab {
      display: none !important;
      z-index: -1 !important;
    }
  `);

  return event;
});
