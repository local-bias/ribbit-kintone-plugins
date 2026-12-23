import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Button, Combobox, rbToast } from '@repo/design-system';
import { FileDown, FileText } from 'lucide-react';
import { type FC, useEffect, useMemo, useRef, useState } from 'react';
import { GUEST_SPACE_ID } from '@/lib/global';
import { resolvePdfmeFonts } from '@/lib/pdf/font-loader';
import { renderFileNameTemplate } from '@/lib/pdf/formatter';
import {
  createKintoneImageResolver,
  generateRecordPdf,
  triggerBrowserDownload,
} from '@/lib/pdf/generator';
import { resolveReferenceTablesForRecords } from '@/lib/reference-table';
import { loadTemplateAsset } from '@/lib/template-repository';
import type { PluginCommonConfig, PluginCondition } from '@/schema/plugin-config';
import { PdfPreviewModal } from './pdf-preview-modal';

type DetailExportBarProps = {
  common: PluginCommonConfig;
  conditions: PluginCondition[];
  record: kintoneAPI.RecordData;
  recordId: string;
  appId: string;
};

export const DetailExportBar: FC<DetailExportBarProps> = ({
  common,
  conditions,
  record,
  recordId,
  appId,
}) => {
  const [selectedId, setSelectedId] = useState(conditions[0]?.id ?? '');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<{ bytes: Uint8Array; fileName: string } | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const conditionOptions = useMemo(
    () =>
      conditions.map((cond) => ({
        value: cond.id,
        label: cond.name,
        meta: cond.detailOutput.action === 'preview' ? 'プレビュー後に保存' : '即ダウンロード',
        icon: <FileText className='h-4 w-4' strokeWidth={1.75} />,
      })),
    [conditions]
  );

  const selectedCondition = conditions.find((c) => c.id === selectedId) ?? conditions[0];
  if (!selectedCondition) return null;

  const handleExport = async () => {
    setLoading(true);
    try {
      const asset = await loadTemplateAsset({
        templateApp: common.templateApp,
        recordId: selectedCondition.templateRecordId,
        guestSpaceId: GUEST_SPACE_ID,
      });

      const { font, primaryFontName } = await resolvePdfmeFonts({
        fontConfig: common.fonts,
        customFontBytes: asset.customFontBytes,
        customFontName: asset.customFontName,
      });

      const [externalTableRows] = await resolveReferenceTablesForRecords({
        appId,
        document: asset.document,
        records: [record],
        guestSpaceId: GUEST_SPACE_ID,
      });

      const resolveImage = createKintoneImageResolver(GUEST_SPACE_ID);
      const now = new Date();
      const bytes = await generateRecordPdf({
        asset,
        record,
        recordId,
        appId,
        font,
        primaryFontName,
        now,
        resolveImage,
        externalTableRows,
      });

      if (!mountedRef.current) return;

      const fileName = renderFileNameTemplate({
        template: selectedCondition.fileNameTemplate,
        record,
        recordId,
        templateName: selectedCondition.name || asset.name,
        now,
        defaultExtension: '.pdf',
      });

      if (selectedCondition.detailOutput.action === 'download') {
        triggerBrowserDownload(bytes, fileName, 'application/pdf');
        rbToast.success(`${fileName} を出力しました`);
      } else {
        setPreview({ bytes, fileName });
      }
    } catch (error) {
      if (mountedRef.current) {
        rbToast.error(
          `PDF生成に失敗しました: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  return (
    <div className='inline-flex flex-wrap items-center gap-2 align-middle'>
      {conditions.length > 1 && (
        <Combobox
          label='帳票'
          size='sm'
          width='md'
          clearable={false}
          disabled={loading}
          value={selectedCondition.id}
          options={conditionOptions}
          onChange={(val) => {
            if (val) setSelectedId(val);
          }}
        />
      )}

      <Button
        variant='primary'
        size='md'
        loading={loading}
        startIcon={<FileDown className='h-4 w-4' strokeWidth={1.75} />}
        onClick={handleExport}
      >
        {conditions.length === 1 ? `${selectedCondition.name} PDF出力` : '帳票PDF出力'}
      </Button>

      {preview && (
        <PdfPreviewModal
          pdfBytes={preview.bytes}
          fileName={preview.fileName}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
};
