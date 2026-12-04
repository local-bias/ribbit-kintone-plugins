import styled from '@emotion/styled';
import { downloadFile, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { dispatchPluginIntegrationEvent } from '@repo/plugin';
import { toast } from '@repo/ui/web-components';
import type { MouseEvent } from 'react';

type Props = { files: kintoneAPI.field.File['value'] };
type LinkProps = {
  file: kintoneAPI.field.File['value'][number];
  availablePreviews: AvailableFilePreviews;
};

type FilePreviewType = 'pdf' | 'zip';

type AvailableFilePreviews = Readonly<{
  pdf: boolean;
  zip: boolean;
}>;

type FilePreviewParams = {
  fileKey: string;
  fileName: string;
  contentType?: string;
};

type FilePreviewTargetParams = {
  fileName: string;
  contentType?: string;
};

type FilePreviewWindow = Window &
  typeof globalThis & {
    ribbitKintonePdfPreview?: {
      version?: number;
      open: ((params: FilePreviewParams) => boolean | undefined) | ((fileKey: string) => void);
      canPreview?: (params: FilePreviewTargetParams) => boolean;
    };
    ribbitKintoneZipPreview?: {
      version?: number;
      open: (params: FilePreviewParams) => boolean | undefined;
      canPreview?: (params: FilePreviewTargetParams) => boolean;
    };
  };

function isPdfFile(file: kintoneAPI.field.File['value'][number]) {
  const canPreview = (window as FilePreviewWindow).ribbitKintonePdfPreview?.canPreview;
  if (typeof canPreview === 'function') {
    return canPreview({ fileName: file.name, contentType: file.contentType });
  }
  return file.contentType === 'application/pdf';
}

function isZipFile(file: kintoneAPI.field.File['value'][number]) {
  const canPreview = (window as FilePreviewWindow).ribbitKintoneZipPreview?.canPreview;
  if (typeof canPreview === 'function') {
    return canPreview({ fileName: file.name, contentType: file.contentType });
  }
  return (
    file.contentType === 'application/zip' || file.contentType === 'application/x-zip-compressed'
  );
}

function getPdfPreviewOpen() {
  const previewWindow = window as FilePreviewWindow;
  const openPreview = previewWindow.ribbitKintonePdfPreview?.open;
  return typeof openPreview === 'function' ? openPreview : null;
}

function getZipPreviewOpen() {
  const previewWindow = window as FilePreviewWindow;
  const openPreview = previewWindow.ribbitKintoneZipPreview?.open;
  return typeof openPreview === 'function' ? openPreview : null;
}

function getAvailableFilePreviews(): AvailableFilePreviews {
  return {
    pdf: Boolean(getPdfPreviewOpen()),
    zip: Boolean(getZipPreviewOpen()),
  };
}

function getFilePreviewType(
  file: kintoneAPI.field.File['value'][number],
  availablePreviews: AvailableFilePreviews
): FilePreviewType | null {
  if (availablePreviews.pdf && isPdfFile(file)) {
    return 'pdf';
  }
  if (availablePreviews.zip && isZipFile(file)) {
    return 'zip';
  }
  return null;
}

function openPdfPreview(file: kintoneAPI.field.File['value'][number]) {
  const params: FilePreviewParams = {
    fileKey: file.fileKey,
    fileName: file.name,
    contentType: file.contentType,
  };
  const api = (window as FilePreviewWindow).ribbitKintonePdfPreview;
  if (api && typeof api.open === 'function') {
    if (typeof api.version === 'number') {
      return (api.open as (input: FilePreviewParams) => boolean | undefined)(params) !== false;
    }
    (api.open as (fileKey: string) => void)(file.fileKey);
    return true;
  }

  return dispatchPluginIntegrationEvent({
    pluginKey: 'pdf-preview',
    action: 'open',
    detail: params,
  });
}

function openZipPreview(file: kintoneAPI.field.File['value'][number]) {
  const params: FilePreviewParams = {
    fileKey: file.fileKey,
    fileName: file.name,
    contentType: file.contentType,
  };
  const openPreview = getZipPreviewOpen();
  if (openPreview) {
    return openPreview(params) !== false;
  }

  return dispatchPluginIntegrationEvent({
    pluginKey: 'zip-preview',
    action: 'open',
    detail: params,
  });
}

function openFilePreview(
  file: kintoneAPI.field.File['value'][number],
  previewType: FilePreviewType
) {
  if (previewType === 'pdf') {
    return openPdfPreview(file);
  }
  return openZipPreview(file);
}

function Link({ availablePreviews, file }: LinkProps) {
  const previewType = getFilePreviewType(file, availablePreviews);

  const onClick = async (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    let fileUrl: string | null = null;
    try {
      const link = document.createElement('a');
      const blob = await downloadFile({ fileKey: file.fileKey });
      fileUrl = URL.createObjectURL(blob);
      link.download = file.name;
      link.href = fileUrl;
      link.click();
      toast.success('ファイルをダウンロードしました');
    } catch {
      toast.error('ファイルのダウンロードに失敗しました');
    } finally {
      if (fileUrl) {
        URL.revokeObjectURL(fileUrl);
      }
    }
  };

  const onPreviewClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!previewType) {
      return;
    }
    const opened = openFilePreview(file, previewType);
    if (!opened) {
      toast.warning('プレビュープラグインが有効ではありません');
    }
  };

  return (
    <FileLinkRow>
      <DownloadButton type='button' onClick={onClick}>
        {file.name}
      </DownloadButton>
      {previewType && (
        <PreviewButton type='button' onClick={onPreviewClick}>
          プレビュー
        </PreviewButton>
      )}
    </FileLinkRow>
  );
}

function Container({ className, files }: Props & { className?: string }) {
  const availablePreviews = getAvailableFilePreviews();

  return (
    <div className={className}>
      {files.map((file) => (
        <Link key={file.fileKey} availablePreviews={availablePreviews} file={file} />
      ))}
    </div>
  );
}

const StyledContainer = styled(Container)`
  display: flex;
  flex-direction: column;
`;

const FileLinkRow = styled.span`
  display: flex;
  flex-wrap: var(--ribbit-svp-file-row-wrap, wrap);
  align-items: center;
  gap: 2px 4px;
`;

const DownloadButton = styled.button`
  padding: 0;
  color: #3498db;
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font: inherit;
  white-space: inherit;
  overflow-wrap: inherit;

  &:hover {
    text-decoration: underline;
  }
`;

const PreviewButton = styled.button`
  flex-shrink: 0;
  white-space: nowrap;
  padding: 1px 6px;
  font-size: 11px;
  line-height: 1.5;
  border-radius: 9999px;
  cursor: pointer;
  color: var(--🐸primary);
  border: 1px solid var(--🐸primary);
  background: transparent;
  transition: background-color 0.2s ease-in-out;

  &:hover {
    background-color: color-mix(in oklab, var(--🐸primary) 15%, transparent);
  }
`;

export default StyledContainer;
