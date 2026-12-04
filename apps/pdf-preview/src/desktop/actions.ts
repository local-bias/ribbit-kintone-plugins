import { css } from '@emotion/css';
import type { PdfPreviewOpenParams } from './integration';

export {
  PDF_PREVIEW_API_VERSION,
  PDF_PREVIEW_CLOSE_EVENT,
  PDF_PREVIEW_GLOBAL_KEY,
  PDF_PREVIEW_OPEN_EVENT,
  PDF_PREVIEW_READY_EVENT,
  type PdfPreviewApi,
  type PdfPreviewIntegrationHandle,
  type PdfPreviewOpenParams,
  type PdfPreviewReadyEventDetail,
  type PdfPreviewTargetParams,
  registerPdfPreviewIntegration,
} from './integration';

export function createPreviewButton(
  params: PdfPreviewOpenParams,
  onOpen: (params: PdfPreviewOpenParams) => boolean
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
