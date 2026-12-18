import { Alert, Button, Dialog, Inline, Stack, TextField } from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { PlusCircle } from 'lucide-react';
import { type FC, useState } from 'react';
import { provisioningTemplateAppAtom, provisionTemplateAppErrorAtom } from '@/config/states/plugin';
import { provisionTemplateAppAtom } from '@/config/states/template-app-actions';
import { TEMPLATE_APP_FIELD_DEFINITIONS } from '@/lib/template-app-schema';

export const TemplateAppProvisionButton: FC = () => {
  const [open, setOpen] = useState(false);
  const [appName, setAppName] = useState('レコードテンプレート管理');
  const provisioning = useAtomValue(provisioningTemplateAppAtom);
  const [error, setError] = useAtom(provisionTemplateAppErrorAtom);
  const provision = useSetAtom(provisionTemplateAppAtom);

  const handleOpen = () => {
    setError(null);
    setOpen(true);
  };

  const handleClose = () => {
    if (provisioning) return;
    setError(null);
    setOpen(false);
  };

  const handleSubmit = async () => {
    const ok = await provision(appName);
    if (ok) {
      setError(null);
      setOpen(false);
    }
  };

  return (
    <>
      <Button variant='outline' size='sm' onClick={handleOpen} startIcon={<PlusCircle size={16} />}>
        テンプレート管理アプリを自動作成
      </Button>

      <Dialog.Root open={open} onClose={handleClose} dismissible={!provisioning} size='md'>
        <Dialog.Header>
          <Dialog.Title>テンプレート管理アプリを自動作成</Dialog.Title>
          <Dialog.Description>
            kintone REST API
            を使用してテンプレート保存用の専用アプリを新規作成し、各フィールドを自動設定します。
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Body>
          <Stack gap='md'>
            <TextField
              label='新しいアプリ名'
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              disabled={provisioning}
              width='full'
              placeholder='例: レコードテンプレート管理'
            />

            <div className='rounded-surface border border-border bg-surface-subtle p-3'>
              <div className='text-xs font-semibold text-fg'>自動作成される標準フィールド</div>
              <ul className='mt-2 space-y-1 text-xs text-fg-muted'>
                {TEMPLATE_APP_FIELD_DEFINITIONS.map((def) => (
                  <li key={def.code}>
                    <span className='font-medium text-fg'>{def.label}</span>（
                    <code>{def.code}</code> /{' '}
                    {def.type === 'SINGLE_LINE_TEXT' ? '文字列(1行)' : '文字列(複数行)'}
                    {def.required ? '・必須' : ''}）
                  </li>
                ))}
              </ul>
            </div>

            {error && <Alert tone='destructive'>{error}</Alert>}
          </Stack>
        </Dialog.Body>
        <Dialog.Footer>
          <Inline gap='sm' justify='end'>
            <Button variant='ghost' disabled={provisioning} onClick={handleClose}>
              キャンセル
            </Button>
            <Button
              variant='primary'
              loading={provisioning}
              disabled={!appName.trim()}
              onClick={() => {
                void handleSubmit();
              }}
            >
              作成して自動設定する
            </Button>
          </Inline>
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
};
