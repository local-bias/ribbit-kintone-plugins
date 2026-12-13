import { Button, Inline, Tooltip } from '@repo/design-system';
import { useSetAtom } from 'jotai';
import { Copy, Trash2 } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { AssetAccess } from '@/lib/asset-access';
import { t } from '@/lib/i18n';
import type { Asset } from '@/schema/asset';
import { deleteAssetAtom, duplicateAssetAtom } from '../states/asset-edit';
import { assetTitle } from './asset-labels';
import { useConfirm } from './confirm-dialog';
import { isTrustedEvent, useEditAction } from './use-edit-action';
import { useUnsavedGuard } from './use-unsaved-guard';

/**
 * 詳細画面の「複製」「削除」
 *
 * @see docs/06-ui.md 5章「詳細(コード表示)」
 */
export function AssetActions(props: { asset: Asset; access: AssetAccess }) {
  const { asset, access } = props;
  const duplicate = useSetAtom(duplicateAssetAtom);
  const remove = useSetAtom(deleteAssetAtom);
  const [confirm, dialog] = useConfirm();
  const guardUnsaved = useUnsavedGuard();
  const [busy, run] = useEditAction();

  const handleDuplicate = (event: MouseEvent) => {
    if (!isTrustedEvent(event)) return;
    // 複製は保存済みのコードで作り、複製したものを開く。編集中の変更は先に片付けてもらう
    if (!guardUnsaved()) return;
    void run(() => duplicate(asset));
  };

  const handleDelete = async () => {
    const confirmed = await confirm({
      title: t('desktop.detail.deleteTitle', assetTitle(asset)),
      body: (
        <>
          <p className='m-0'>{t('desktop.detail.deleteBody')}</p>
          {asset.kind === 'js' && <p className='m-0'>{t('desktop.detail.deleteBodyJs')}</p>}
        </>
      ),
      confirmLabel: t('desktop.detail.delete'),
      danger: true,
    });
    if (confirmed) await run(() => remove(asset));
  };

  return (
    <Inline justify='end' gap='xs'>
      <Button
        variant='outline'
        size='sm'
        disabled={busy}
        startIcon={<Copy className='size-3.5' strokeWidth={1.75} />}
        onClick={handleDuplicate}
      >
        {t('desktop.detail.duplicate')}
      </Button>
      <Tooltip content={access.canDelete ? '' : t('desktop.detail.noDelete')} placement='top'>
        <Button
          variant='destructive-outline'
          size='sm'
          disabled={busy || !access.canDelete}
          startIcon={<Trash2 className='size-3.5' strokeWidth={1.75} />}
          onClick={() => void handleDelete()}
        >
          {t('desktop.detail.delete')}
        </Button>
      </Tooltip>
      {dialog}
    </Inline>
  );
}
