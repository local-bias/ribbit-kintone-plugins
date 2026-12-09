import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Inline,
  Loader,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  CheckCircle2,
  Database,
  Link2,
  Lock,
  Paperclip,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { DiscoveredAppNode, DiscoveredRelationEdge } from '@/relation-engine';
import {
  abortActiveOperation,
  applySelectionPresetAtom,
  changeRootScopeModeAtom,
  desktopContextAtom,
  discoveredGraphAtom,
  discoveryErrorAtom,
  discoveryProgressAtom,
  discoveryStatusAtom,
  includeAttachmentsAtom,
  maxAppsInputAtom,
  maxDepthInputAtom,
  rootFilteredCountAtom,
  rootFilteredCountLoadingAtom,
  rootScopeModeAtom,
  runDiscoveryAtom,
  selectedAppIdsAtom,
  toggleSelectedAppAtom,
} from '../states/wizard';

const RELATION_LABEL: Record<DiscoveredRelationEdge['type'], string> = {
  reference: '参照',
  lookup: 'ルックアップ',
  relatedRecords: '関連レコード',
  action: 'アプリアクション',
};

const getIncomingRelationLabels = (
  appId: string,
  edges: readonly DiscoveredRelationEdge[]
): string[] => {
  const types = new Set<string>();
  for (const edge of edges) {
    if (edge.targetAppId === appId) {
      types.add(RELATION_LABEL[edge.type]);
    }
  }
  return [...types];
};

function AppNodeRow({
  node,
  checked,
  relationLabels,
  onToggle,
}: {
  node: DiscoveredAppNode;
  checked: boolean;
  relationLabels: string[];
  onToggle: () => void;
}) {
  const disabled = node.isRoot || !node.accessible;

  return (
    <div
      className={`border border-hairline border-l-2 p-3.5 transition-colors duration-150 ${
        !node.accessible
          ? 'border-l-transparent bg-bg-subtle text-fg-muted'
          : checked
            ? 'border-l-primary bg-primary-wash'
            : 'border-l-transparent bg-surface hover:bg-surface-subtle'
      }`}
    >
      <div className='flex items-start gap-3'>
        <Checkbox checked={checked} disabled={disabled} onCheckedChange={() => onToggle()} />
        <div className='min-w-0 flex-1'>
          <Inline gap='xs'>
            <span className='truncate text-[13.5px] font-semibold text-fg'>{node.appName}</span>
            <span className='font-mono text-[11.5px] text-fg-subtle tabular-nums'>
              ID: {node.sourceAppId}
            </span>
            {node.isRoot && <Badge tone='primary'>起点</Badge>}
            {node.isDirectDataReference && <Badge tone='success'>推奨候補（直接参照）</Badge>}
            {node.isActionOnlyReference && <Badge tone='neutral'>アクション参照のみ</Badge>}
            {relationLabels.map((label) => (
              <Badge
                key={label}
                tone='highlight'
                icon={<Link2 className='h-3 w-3' strokeWidth={1.75} />}
              >
                {label}
              </Badge>
            ))}
          </Inline>

          <div className='mt-1.5 flex flex-wrap items-center gap-3 text-[12px] text-fg-muted tabular-nums'>
            {node.accessible ? (
              <>
                <span className='inline-flex items-center gap-1'>
                  <Database className='h-3.5 w-3.5 text-fg-subtle' strokeWidth={1.6} />
                  {node.expectedRecordCount !== null
                    ? `${node.expectedRecordCount.toLocaleString()} 件`
                    : '件数不明'}
                </span>
                {node.isAppAdmin ? (
                  <span className='inline-flex items-center gap-1 text-success-fg'>
                    <ShieldCheck className='h-3.5 w-3.5' strokeWidth={1.75} />
                    アプリ管理者
                  </span>
                ) : (
                  <span className='inline-flex items-center gap-1 text-warning-fg'>
                    <ShieldAlert className='h-3.5 w-3.5' strokeWidth={1.75} />
                    非管理者（権限欠落の可能性）
                  </span>
                )}
                {node.depth > 0 && <span className='text-fg-subtle'>深度 {node.depth}</span>}
              </>
            ) : (
              <span className='inline-flex items-center gap-1 text-warning-fg'>
                <Lock className='h-3.5 w-3.5' strokeWidth={1.75} />
                {node.truncatedReason === 'depth_limit'
                  ? '探索深度上限により未探索'
                  : node.truncatedReason === 'node_limit'
                    ? '探索アプリ数上限により未探索'
                    : `アクセス不可（${node.inaccessibleReason ?? '権限不足または削除済み'}）`}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StepSelect() {
  const ctx = useAtomValue(desktopContextAtom);
  const status = useAtomValue(discoveryStatusAtom);
  const graph = useAtomValue(discoveredGraphAtom);
  const error = useAtomValue(discoveryErrorAtom);
  const progress = useAtomValue(discoveryProgressAtom);
  const selectedIds = useAtomValue(selectedAppIdsAtom);
  const rootScopeMode = useAtomValue(rootScopeModeAtom);
  const rootFilteredCount = useAtomValue(rootFilteredCountAtom);
  const rootFilteredCountLoading = useAtomValue(rootFilteredCountLoadingAtom);
  const [includeAttachments, setIncludeAttachments] = useAtom(includeAttachmentsAtom);
  const [maxDepth, setMaxDepth] = useAtom(maxDepthInputAtom);
  const [maxApps, setMaxApps] = useAtom(maxAppsInputAtom);

  const runDiscovery = useSetAtom(runDiscoveryAtom);
  const applyPreset = useSetAtom(applySelectionPresetAtom);
  const toggleApp = useSetAtom(toggleSelectedAppAtom);
  const changeRootScopeMode = useSetAtom(changeRootScopeModeAtom);

  if (status === 'loading') {
    return (
      <div className='flex flex-col items-center py-6 text-center'>
        <Loader label='起点アプリと関連アプリの定義を探索しています...' />
        {progress && (
          <p className='m-0 text-[12px] text-fg-muted tabular-nums'>
            検査済み {progress.visitedCount} アプリ / 待機 {progress.queuedCount} アプリ（現在 ID:{' '}
            {progress.currentAppId}）
          </p>
        )}
        <div className='mt-5'>
          <Button variant='outline' size='sm' onClick={() => abortActiveOperation()}>
            探索を中止
          </Button>
        </div>
      </div>
    );
  }

  if (status === 'error' || !graph) {
    return (
      <Alert
        tone='destructive'
        title='アプリ定義の探索に失敗しました'
        action={
          <Button
            variant='destructive'
            size='sm'
            startIcon={<RefreshCw className='h-3.5 w-3.5' strokeWidth={1.75} />}
            onClick={() => void runDiscovery()}
          >
            再探索する
          </Button>
        }
      >
        <p className='m-0 break-all text-[12.5px]'>
          {error ?? '探索が中断されました。再度お試しください。'}
        </p>
      </Alert>
    );
  }

  const hasCurrentQuery = Boolean(ctx?.queryCondition && ctx.queryCondition.trim().length > 0);
  const accessibleCount = graph.nodes.filter((n) => n.accessible).length;

  return (
    <Stack gap='lg'>
      {/* 起点アプリの取得範囲 & 添付オプション */}
      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <Card elevation={1} padding='sm' subtle>
          <Stack gap='sm'>
            <p className='m-0 text-[12.5px] font-semibold text-fg'>起点アプリのレコード範囲</p>
            <RadioGroup
              value={rootScopeMode}
              onValueChange={(value) => void changeRootScopeMode(value as 'all' | 'current-query')}
              aria-label='起点アプリのレコード範囲'
            >
              <Radio value='all' label='全件を取得（推奨）' />
              <Radio
                value='current-query'
                disabled={!hasCurrentQuery}
                label='現在表示中の一覧の絞り込み条件のみ'
                description={
                  hasCurrentQuery ? (
                    <span className='font-mono break-all'>
                      {ctx?.queryCondition}
                      {rootScopeMode === 'current-query' && (
                        <span className='ml-1.5 font-sans text-primary tabular-nums'>
                          {rootFilteredCountLoading
                            ? '(件数確認中...)'
                            : rootFilteredCount !== null
                              ? `(${rootFilteredCount.toLocaleString()}件)`
                              : ''}
                        </span>
                      )}
                    </span>
                  ) : (
                    '（現在の一覧に絞り込み条件はありません）'
                  )
                }
              />
            </RadioGroup>
            <p className='m-0 text-[11.5px] text-fg-muted'>
              ※ 関連アプリは参照解決のため全件取得されます。
            </p>
          </Stack>
        </Card>

        <Card elevation={1} padding='sm' subtle>
          <Stack gap='md'>
            <Stack gap='sm'>
              <p className='m-0 text-[12.5px] font-semibold text-fg'>添付ファイル・探索設定</p>
              <Checkbox
                checked={includeAttachments}
                onCheckedChange={setIncludeAttachments}
                label={
                  <span className='inline-flex items-center gap-1.5'>
                    <Paperclip className='h-3.5 w-3.5 text-fg-muted' strokeWidth={1.75} />
                    添付ファイルもアーカイブに収録する
                  </span>
                }
              />
            </Stack>

            <div className='border-t border-hairline pt-4'>
              <Inline gap='sm' align='end'>
                <TextField
                  type='number'
                  label='最大深度'
                  min={0}
                  max={10}
                  width='xs'
                  tabularNums
                  value={maxDepth}
                  onChange={(e) =>
                    setMaxDepth(Math.max(0, Math.min(10, Number.parseInt(e.target.value, 10) || 0)))
                  }
                />
                <TextField
                  type='number'
                  label='上限アプリ数'
                  min={1}
                  max={50}
                  width='xs'
                  tabularNums
                  value={maxApps}
                  onChange={(e) =>
                    setMaxApps(Math.max(1, Math.min(50, Number.parseInt(e.target.value, 10) || 1)))
                  }
                />
                <Button
                  variant='outline'
                  size='sm'
                  startIcon={<RefreshCw className='h-3.5 w-3.5' strokeWidth={1.75} />}
                  onClick={() => void runDiscovery()}
                >
                  再探索
                </Button>
              </Inline>
            </div>
          </Stack>
        </Card>
      </div>

      {/* 上限到達アラート */}
      {(graph.truncatedByDepth || graph.truncatedByLimit) && (
        <Alert tone='warning'>
          探索上限（
          {graph.truncatedByDepth ? `最大深度 ${graph.appliedMaxDepth}` : ''}
          {graph.truncatedByDepth && graph.truncatedByLimit ? '・' : ''}
          {graph.truncatedByLimit ? `最大 ${graph.appliedMaxApps} アプリ` : ''}
          ）に達したため、さらに先の関連アプリは未探索です。必要に応じて上限を上げて再探索してください。
        </Alert>
      )}

      {/* 収録対象アプリ選択 */}
      <Stack gap='sm'>
        <Inline justify='between' gap='sm'>
          <Inline gap='xs'>
            <h3 className='m-0 text-[14px] font-semibold text-fg'>収録対象アプリ</h3>
            <Badge tone='primary' icon={<CheckCircle2 className='h-3 w-3' strokeWidth={2} />}>
              {selectedIds.size} / {accessibleCount} 選択中
            </Badge>
          </Inline>

          <Inline gap='xs'>
            <Button variant='outline' size='sm' onClick={() => applyPreset('root-only')}>
              起点のみ
            </Button>
            <Button variant='primary-outline' size='sm' onClick={() => applyPreset('direct-refs')}>
              直接参照（推奨）
            </Button>
            <Button variant='outline' size='sm' onClick={() => applyPreset('all-discovered')}>
              検出した全候補
            </Button>
          </Inline>
        </Inline>

        <div className='flex max-h-72 flex-col gap-1.5 overflow-y-auto pr-1'>
          {graph.nodes.map((node) => (
            <AppNodeRow
              key={node.nodeKey}
              node={node}
              checked={node.isRoot || selectedIds.has(node.sourceAppId)}
              relationLabels={getIncomingRelationLabels(node.sourceAppId, graph.edges)}
              onToggle={() => toggleApp(node.sourceAppId)}
            />
          ))}
        </div>

        <p className='m-0 text-[11.5px] leading-[1.6] text-fg-muted'>
          ※
          収録対象外とした関連アプリも、参照定義（ルックアップ・関連レコード・アプリアクション）自体は
          relations.json に保存されます。JS
          カスタマイズ・他プラグインによる暗黙連携は自動検出対象外です。
        </p>
      </Stack>
    </Stack>
  );
}
