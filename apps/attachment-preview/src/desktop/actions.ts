import { css } from '@emotion/css';
import type { AttachmentPreviewOpenParams } from './integration';

export {
  ATTACHMENT_PREVIEW_API_VERSION,
  ATTACHMENT_PREVIEW_CLOSE_EVENT,
  ATTACHMENT_PREVIEW_GLOBAL_KEY,
  ATTACHMENT_PREVIEW_OPEN_EVENT,
  ATTACHMENT_PREVIEW_READY_EVENT,
  type AttachmentPreviewApi,
  type AttachmentPreviewIntegrationHandle,
  type AttachmentPreviewOpenParams,
  type AttachmentPreviewReadyEventDetail,
  type AttachmentPreviewTargetParams,
  registerAttachmentPreviewIntegration,
} from './integration';

export function createPreviewButton(
  params: AttachmentPreviewOpenParams,
  onOpen: (params: AttachmentPreviewOpenParams) => boolean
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
