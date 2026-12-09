import { Alert, Badge, Card, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  apiEstimateAtom,
  archivePlanAtom,
  exportErrorAtom,
  includeAttachmentsAtom,
  rootScopeModeAtom,
} from '../states/wizard';

export default function StepConfirm() {
  const plan = useAtomValue(archivePlanAtom);
  const estimate = useAtomValue(apiEstimateAtom);
  const includeAttachments = useAtomValue(includeAttachmentsAtom);
  const rootScopeMode = useAtomValue(rootScopeModeAtom);
  const exportError = useAtomValue(exportErrorAtom);

  if (!plan || !estimate) return null;

  const nonAdminApps = plan.selectedNodes.filter((n) => !n.isAppAdmin);
  const exceedsLimitApps = estimate.perApp.filter((a) => a.exceedsDailyLimit);

  return (
    <Stack gap='md'>
      {exportError && (
        <Alert tone='destructive' title='前回の実行が完了しませんでした'>
          <p className='m-0 break-all text-[12.5px]'>{exportError}</p>
        </Alert>
      )}

      {/* 収録対象サマリー表 */}
      <Card elevation={1} padding='none'>
        <div className='flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-bg-subtle px-4 py-2.5'>
          <span className='text-[12.5px] font-semibold text-fg tabular-nums'>
            収録対象アプリ（{plan.selectedNodes.length} 件）
          </span>
          <span className='text-[12px] text-fg-muted'>
            添付ファイル:{' '}
            <strong className='text-fg'>{includeAttachments ? '収録する' : '収録しない'}</strong>
          </span>
        </div>
        <div className='overflow-x-auto'>
          <table className='w-full border-collapse text-left text-[12.5px]'>
            <thead className='border-b border-hairline bg-surface-subtle text-fg-muted'>
              <tr>
                <th className='px-3.5 py-2.5 font-medium'>内部ID</th>
                <th className='px-3.5 py-2.5 font-medium'>アプリ名</th>
                <th className='px-3.5 py-2.5 text-right font-medium'>推定件数</th>
                <th className='px-3.5 py-2.5 text-right font-medium'>推定API回数</th>
                <th className='px-3.5 py-2.5 font-medium'>管理者権限</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-hairline'>
              {plan.selectedNodes.map((node) => {
                const archiveId = plan.archiveCollectionIdBySourceId.get(node.sourceAppId) ?? '-';
                const appEst = estimate.perApp.find((p) => p.sourceAppId === node.sourceAppId);
                return (
                  <tr key={node.nodeKey} className='bg-surface hover:bg-surface-subtle'>
                    <td className='px-3.5 py-2.5 font-mono text-fg-muted'>{archiveId}</td>
                    <td className='px-3.5 py-2.5 font-medium text-fg'>
                      <span className='mr-1.5'>{node.appName}</span>
                      <span className='mr-1.5 text-[11px] font-normal text-fg-subtle tabular-nums'>
                        (ID:{node.sourceAppId})
                      </span>
                      {node.isRoot && rootScopeMode === 'current-query' && (
                        <Badge tone='primary'>一覧絞り込み適用</Badge>
                      )}
                    </td>
                    <td className='px-3.5 py-2.5 text-right text-fg-body tabular-nums'>
                      {appEst?.expectedRecordCount !== null &&
                      appEst?.expectedRecordCount !== undefined
                        ? `${appEst.expectedRecordCount.toLocaleString()} 件`
                        : '不明'}
                    </td>
                    <td className='px-3.5 py-2.5 text-right font-mono text-fg-body tabular-nums'>
                      約 {appEst?.estimatedRecordApiCalls.toLocaleString() ?? '-'} 回
                      {appEst?.hasAttachmentFields && (
                        <span className='text-[10.5px] text-fg-subtle'> +添付</span>
                      )}
                    </td>
                    <td className='px-3.5 py-2.5'>
                      {node.isAppAdmin ? (
                        <span className='inline-flex items-center gap-1 text-success-fg'>
                          <ShieldCheck className='h-3.5 w-3.5' strokeWidth={1.75} />
                          管理者
                        </span>
                      ) : (
                        <span className='inline-flex items-center gap-1 font-medium text-warning-fg'>
                          <ShieldAlert className='h-3.5 w-3.5' strokeWidth={1.75} />
                          非管理者
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 各種警告 */}
      {nonAdminApps.length > 0 && (
        <Alert
          tone='warning'
          title={`非管理者権限で実行されるアプリがあります（${nonAdminApps.map((a) => a.appName).join('、')}）`}
        >
          レコード・フィールドのアクセス権で見えないデータは API
          の結果から欠落し、件数照合では検出できません。出力は許可されますが、manifest.json には{' '}
          <code className='font-mono'>partial</code>
          （権限による欠落の可能性あり）として記録されます。
        </Alert>
      )}

      {exceedsLimitApps.length > 0 && (
        <Alert
          tone='destructive'
          title={`推定 API リクエスト数が日次上限目安（${estimate.dailyLimitPerApp.toLocaleString()} 回/日）を超えています`}
        >
          対象：{exceedsLimitApps.map((a) => a.appName).join('、')}
          。上限超過時はストア管理者へ警告メールが届く場合があります。絞り込み条件の利用や取得時期の分散をご検討ください。
        </Alert>
      )}

      {plan.excludedCollections.length > 0 && (
        <Alert
          tone='info'
          title={`未収録の関連アプリが ${plan.excludedCollections.length} 件あります`}
        >
          未収録の参照先（
          {plan.excludedCollections
            .slice(0, 5)
            .map((e) => e.name ?? `ID:${e.sourceCollectionId}`)
            .join('、')}
          {plan.excludedCollections.length > 5 ? ' ほか' : ''}
          ）のルックアップ遷移や関連レコード一覧は、ビューアー上で「未収録 /
          アクセス不可」として表示されます。コピー済みルックアップ値自体は保持されます。
        </Alert>
      )}
    </Stack>
  );
}
