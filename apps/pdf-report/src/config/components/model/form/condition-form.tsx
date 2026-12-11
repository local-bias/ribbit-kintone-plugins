import {
  Alert,
  Button,
  Card,
  FormSection,
  Inline,
  rbToast,
  SelectField,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { PencilRuler, Plus, RefreshCw, Upload } from 'lucide-react';
import { type ChangeEvent, type FC, Suspense, useRef, useState } from 'react';
import { TemplateRecordCombobox } from '@/config/components/ui/kintone-combobox';
import { aiSuggestionStateAtom, designerModalAtom } from '@/config/states/designer';
import { templateListRefreshCountAtom, templateSummariesAtom } from '@/config/states/kintone';
import { commonConfigAtom, getConditionPropertyAtom } from '@/config/states/plugin';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { isTemplateAppConfigured } from '@/lib/plugin';
import { createTemplateRecord, loadTemplateAsset } from '@/lib/template-repository';
import DeleteButton from './condition-delete-button';

const nameAtom = getConditionPropertyAtom('name');
const enabledAtom = getConditionPropertyAtom('enabled');
const templateRecordIdAtom = getConditionPropertyAtom('templateRecordId');
const detailOutputAtom = getConditionPropertyAtom('detailOutput');
const indexOutputAtom = getConditionPropertyAtom('indexOutput');
const fileNameTemplateAtom = getConditionPropertyAtom('fileNameTemplate');
const zipFileNameTemplateAtom = getConditionPropertyAtom('zipFileNameTemplate');
const memoAtom = getConditionPropertyAtom('memo');

const TemplateRecordSelector: FC = () => {
  const common = useAtomValue(commonConfigAtom);
  const summaries = useAtomValue(templateSummariesAtom);
  const [templateRecordId, setTemplateRecordId] = useAtom(templateRecordIdAtom);
  const [conditionName, setConditionName] = useAtom(nameAtom);
  const setRefreshCount = useSetAtom(templateListRefreshCountAtom);
  const setDesignerModal = useSetAtom(designerModalAtom);
  const setAiState = useSetAtom(aiSuggestionStateAtom);

  const [openingDesigner, setOpeningDesigner] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newPdfFile, setNewPdfFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isTemplateAppConfigured(common)) {
    return (
      <Alert tone='warning'>
        先に「共通設定」タブでテンプレート管理アプリ（アプリID・テンプレート名・テンプレート定義JSONフィールド）を設定してください。
      </Alert>
    );
  }

  const handleOpenDesigner = async () => {
    if (!templateRecordId) return;
    setOpeningDesigner(true);
    try {
      const asset = await loadTemplateAsset({
        templateApp: common.templateApp,
        recordId: templateRecordId,
        guestSpaceId: GUEST_SPACE_ID,
      });
      setAiState({
        loading: false,
        error: null,
        response: null,
        selectedIds: [],
        applySubtablePagination: true,
        pageDimensions: [],
      });
      setDesignerModal({
        open: true,
        asset,
        draftDocument: asset.document,
        pendingBasePdf: null,
        pendingContinuationPdf: null,
        templateRevision: 0,
        dirty: false,
      });
    } catch (error) {
      rbToast.error(
        `テンプレートの読み込みに失敗しました: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      setOpeningDesigner(false);
    }
  };

  const handleCreateTemplate = async () => {
    if (!newTemplateName.trim()) {
      rbToast.error('テンプレート名を入力してください');
      return;
    }
    setCreating(true);
    try {
      const basePdf = newPdfFile
        ? { name: newPdfFile.name, bytes: new Uint8Array(await newPdfFile.arrayBuffer()) }
        : null;
      const { recordId } = await createTemplateRecord({
        templateApp: common.templateApp,
        name: newTemplateName.trim(),
        basePdf,
        guestSpaceId: GUEST_SPACE_ID,
      });
      setTemplateRecordId(recordId);
      if (!conditionName.trim()) {
        setConditionName(newTemplateName.trim());
      }
      setRefreshCount((c) => c + 1);
      setShowCreateForm(false);
      setNewTemplateName('');
      setNewPdfFile(null);
      rbToast.success('管理アプリに新しいテンプレートを作成しました');
    } catch (error) {
      rbToast.error(
        `テンプレート作成に失敗しました: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      setCreating(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setNewPdfFile(file);
    event.target.value = '';
  };

  return (
    <Stack gap='md'>
      <Inline gap='sm' align='center'>
        <TemplateRecordCombobox
          label='使用するテンプレートレコード'
          summaries={summaries}
          value={templateRecordId}
          onChange={(id, matched) => {
            setTemplateRecordId(id);
            if (matched && !conditionName.trim()) {
              setConditionName(matched.name);
            }
          }}
          width='lg'
        />

        <Button
          variant='outline'
          size='sm'
          startIcon={<RefreshCw className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={() => setRefreshCount((c) => c + 1)}
        >
          再読込
        </Button>

        <Button
          variant='outline'
          size='sm'
          startIcon={<Plus className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={() => setShowCreateForm((v) => !v)}
        >
          新規テンプレート作成
        </Button>
      </Inline>

      {showCreateForm && (
        <Card padding='md' subtle>
          <Stack gap='sm'>
            <div className='text-sm font-semibold text-fg'>管理アプリへ新規テンプレートを作成</div>
            <TextField
              label='テンプレート名'
              placeholder='例: 請求書テンプレート'
              value={newTemplateName}
              onChange={(e) => setNewTemplateName(e.target.value)}
              width='lg'
            />
            {common.templateApp.basePdfFieldCode && (
              <Inline gap='sm' align='center'>
                <input
                  ref={fileInputRef}
                  type='file'
                  accept='application/pdf'
                  className='hidden'
                  onChange={handleFileChange}
                />
                <Button
                  variant='outline'
                  size='sm'
                  startIcon={<Upload className='h-3.5 w-3.5' strokeWidth={1.75} />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  ベースPDFを選択（任意）
                </Button>
                <span className='text-xs text-fg-muted'>
                  {newPdfFile ? newPdfFile.name : '未選択（白紙A4から作成）'}
                </span>
              </Inline>
            )}
            <Inline gap='sm'>
              <Button variant='primary' size='sm' loading={creating} onClick={handleCreateTemplate}>
                作成して選択
              </Button>
              <Button variant='ghost' size='sm' onClick={() => setShowCreateForm(false)}>
                キャンセル
              </Button>
            </Inline>
          </Stack>
        </Card>
      )}

      <div>
        <Button
          variant='primary'
          startIcon={<PencilRuler className='h-4 w-4' strokeWidth={1.75} />}
          disabled={!templateRecordId}
          loading={openingDesigner}
          onClick={handleOpenDesigner}
        >
          帳票デザイナー・AIマッピングを開く
        </Button>
      </div>
    </Stack>
  );
};

export const ConditionForm: FC = () => {
  const [name, setName] = useAtom(nameAtom);
  const [enabled, setEnabled] = useAtom(enabledAtom);
  const [detailOutput, setDetailOutput] = useAtom(detailOutputAtom);
  const [indexOutput, setIndexOutput] = useAtom(indexOutputAtom);
  const [fileNameTemplate, setFileNameTemplate] = useAtom(fileNameTemplateAtom);
  const [zipFileNameTemplate, setZipFileNameTemplate] = useAtom(zipFileNameTemplateAtom);
  const [memo, setMemo] = useAtom(memoAtom);

  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.form.section.basic')}
        description={t('config.form.description.basic')}
      >
        <SwitchRow
          checked={enabled}
          onCheckedChange={setEnabled}
          label='この帳票設定を有効にする'
          description='無効にすると詳細・一覧画面の出力メニューから非表示になります。'
        />

        <Inline gap='md' align='start'>
          <TextField
            required
            label='帳票表示名'
            placeholder='例: 請求書 / 見積書'
            value={name}
            onChange={(e) => setName(e.target.value)}
            width='lg'
          />
          <TextField
            label='メモ（任意）'
            placeholder='管理用の補足メモ'
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            width='lg'
          />
        </Inline>
      </FormSection>

      <FormSection
        title={t('config.form.section.designer')}
        description={t('config.form.description.designer')}
      >
        <Suspense fallback={<Skeleton height='input' width='lg' />}>
          <TemplateRecordSelector />
        </Suspense>
      </FormSection>

      <FormSection
        title={t('config.form.section.detail')}
        description={t('config.form.description.detail')}
      >
        <SwitchRow
          checked={detailOutput.enabled}
          onCheckedChange={(checked) => setDetailOutput({ ...detailOutput, enabled: checked })}
          label='レコード詳細画面に出力ボタンを表示する'
        />

        {detailOutput.enabled && (
          <Inline gap='md' align='start'>
            <SelectField
              label='クリック時の動作'
              value={detailOutput.action}
              onChange={(e) =>
                setDetailOutput({
                  ...detailOutput,
                  action: e.target.value as 'preview' | 'download',
                })
              }
              width='md'
              options={[
                { value: 'preview', label: 'プレビュー確認後にダウンロード' },
                { value: 'download', label: '即座にPDFダウンロード' },
              ]}
            />

            <SelectField
              label='ボタン配置場所'
              value={detailOutput.placement}
              onChange={(e) =>
                setDetailOutput({
                  ...detailOutput,
                  placement: e.target.value as 'header' | 'space',
                })
              }
              width='md'
              options={[
                { value: 'header', label: 'ヘッダーメニュースペース' },
                { value: 'space', label: 'スペースフィールド' },
              ]}
            />

            {detailOutput.placement === 'space' && (
              <TextField
                label='スペース要素ID'
                value={detailOutput.spaceFieldId}
                onChange={(e) => setDetailOutput({ ...detailOutput, spaceFieldId: e.target.value })}
                width='md'
                autoComplete='off'
              />
            )}
          </Inline>
        )}
      </FormSection>

      <FormSection
        title={t('config.form.section.index')}
        description={t('config.form.description.index')}
      >
        <SwitchRow
          checked={indexOutput.enabled}
          onCheckedChange={(checked) => setIndexOutput({ ...indexOutput, enabled: checked })}
          label='レコード一覧画面に一括出力ボタンを表示する'
        />

        {indexOutput.enabled && (
          <Inline gap='md' align='start'>
            <SelectField
              label='既定の一括出力形式'
              value={indexOutput.defaultMode}
              onChange={(e) =>
                setIndexOutput({
                  ...indexOutput,
                  defaultMode: e.target.value as 'zip' | 'merged',
                })
              }
              width='lg'
              options={[
                { value: 'zip', label: 'ZIP一括（1レコード＝1PDF）' },
                { value: 'merged', label: '結合PDF（全レコードを1本に結合）' },
              ]}
            />

            <TextField
              type='number'
              label='1回の最大処理レコード数'
              value={indexOutput.maxRecords}
              min={1}
              max={1000}
              tabularNums
              width='md'
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                const safe = Number.isFinite(parsed) ? Math.min(1000, Math.max(1, parsed)) : 200;
                setIndexOutput({ ...indexOutput, maxRecords: safe });
              }}
              helperText='ブラウザメモリ保護の上限（1〜1000件）'
            />
          </Inline>
        )}
      </FormSection>

      <FormSection
        title={t('config.form.section.filename')}
        description={t('config.form.description.filename')}
      >
        <Inline gap='md' align='start'>
          <TextField
            label='単一PDFファイル名テンプレート'
            value={fileNameTemplate}
            onChange={(e) => setFileNameTemplate(e.target.value)}
            placeholder='{{$templateName}}_{{$id}}.pdf'
            width='lg'
          />
          <TextField
            label='一括ZIP/結合PDFファイル名テンプレート'
            value={zipFileNameTemplate}
            onChange={(e) => setZipFileNameTemplate(e.target.value)}
            placeholder='{{$templateName}}_{{$today}}.zip'
            width='lg'
          />
        </Inline>
      </FormSection>

      <DeleteButton />
    </Stack>
  );
};
