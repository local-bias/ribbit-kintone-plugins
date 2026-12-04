import { css } from '@emotion/css';
import type { ZipPreviewOpenParams } from './integration';

export {
  registerZipPreviewIntegration,
  ZIP_PREVIEW_API_VERSION,
  ZIP_PREVIEW_CLOSE_EVENT,
  ZIP_PREVIEW_GLOBAL_KEY,
  ZIP_PREVIEW_OPEN_EVENT,
  ZIP_PREVIEW_READY_EVENT,
  type ZipPreviewApi,
  type ZipPreviewIntegrationHandle,
  type ZipPreviewOpenParams,
  type ZipPreviewReadyEventDetail,
  type ZipPreviewTargetParams,
} from './integration';

export function createPreviewButton(
  params: ZipPreviewOpenParams,
  onOpen: (params: ZipPreviewOpenParams) => boolean
) {
  const buttonElement = document.createElement('span');
  buttonElement.classList.add(css`
    padding: 1px 6px;
    font-size: 11px;
    border-radius: 9999px;
    cursor: pointer;
    margin-left: 4px;
    color: var(--🐸primary);
    border: 1px solid var(--🐸primary);
    transition: background-color 0.2s ease-in-out;

    &:hover {
      background-color: color-mix(in oklab, var(--🐸primary) 15%, transparent);
    }
  `);
  buttonElement.textContent = 'プレビュー';
  buttonElement.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
    onOpen(params);
  });
  return buttonElement;
}
