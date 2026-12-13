import { Alert, Badge, Button, Card, Inline, LinkButton, Stack } from '@repo/design-system';
import { useShadowRootContext } from '@repo/design-system/shadow';
import { loadable } from '@repo/jotai/utils';
import { useAtomValue, useSetAtom } from 'jotai';
import { ArrowLeft, ExternalLink, Sparkles } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { NO_ACCESS } from '@/lib/asset-access';
import { type AssetUsage, listAssetUsage, listUrlLiterals } from '@/lib/asset-usage';
import { groupDenials } from '@/lib/diagnostics';
import { t } from '@/lib/i18n';
import type { Asset, AssetScreen } from '@/schema/asset';
import { describeDiagnostic, describeOperation } from '../diagnostic-text';
import { chatAvailableAtom, chatStateAtom, consultAssetAtom } from '../states/chat';
import {
  panelAccessAtom,
  panelAssetsAtom,
  runtimeViewAtom,
  servicesAtom,
} from '../states/launcher';
import { AssetActions } from './asset-actions';
import { assetTitle } from './asset-labels';
import { CodeEditor } from './code-editor';
import { CodeView } from './code-view';
import { useConfirm } from './confirm-dialog';
import { PERMISSIONS_SECTION_ID, PermissionSection } from './permission-section';
import { ScopeControl } from './scope-control';
import { isTrustedEvent } from './use-edit-action';
import { useUnsavedGuard } from './use-unsaved-guard';

const chatAllowedAtom = loadable(chatAvailableAtom);

const SCREEN_KEYS: Record<AssetScreen, Parameters<typeof t>[0]> = {
  index: 'desktop.detail.screen.index',
  detail: 'desktop.detail.screen.detail',
  create: 'desktop.detail.screen.create',
  edit: 'desktop.detail.screen.edit',
};

const describeUsage = (usage: AssetUsage): string => {
  switch (usage.type) {
    case 'api':
      return usage.requirements === null || usage.method === 'unknown'
        ? t('desktop.detail.usage.apiUnknown', String(usage.line))
        : t('desktop.detail.usage.api', usage.method, String(usage.line));
    case 'proxy':
      return t(
        'desktop.detail.usage.proxy',
        usage.target ?? t('desktop.detail.usage.dynamic'),
        String(usage.line)
      );
    case 'resource':
      return t(
        'desktop.detail.usage.resource',
        usage.target ?? t('desktop.detail.usage.dynamic'),
        String(usage.line)
      );
    case 'bypass':
      return t('desktop.detail.usage.bypass', usage.pattern, String(usage.line));
  }
};

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className='flex flex-col gap-2.5'>
      <h4 className='m-0 text-xs font-semibold tracking-[0.02em] text-fg-muted uppercase'>
        {title}
      </h4>
      {children}
    </section>
  );
}

/** アセットの定義(説明・影響範囲・実行順・適用画面) */
function Definition(props: { asset: Asset; scope: ReactNode }) {
  const { asset } = props;
  const rows: [string, ReactNode][] = [
    [t('desktop.detail.description'), asset.description || '—'],
    [t('desktop.detail.scope'), props.scope],
    [t('desktop.detail.order'), String(asset.order)],
    [
      t('desktop.detail.screens'),
      asset.screens.length === 0
        ? t('desktop.detail.screens.all')
        : asset.screens.map((screen) => t(SCREEN_KEYS[screen])).join(', '),
    ],
  ];
  return (
    <Card padding='sm' elevation={0} subtle>
      <dl className='m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 text-sm'>
        {rows.map(([label, value]) => (
          <div key={label} className='contents'>
            <dt className='font-medium text-fg-muted'>{label}</dt>
            <dd className='m-0 whitespace-pre-line text-fg wrap-anywhere'>{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** 管理アプリ側の設定の不備(無効な通信先など) */
function ConfigurationWarnings(props: { asset: Asset }) {
  const { asset } = props;
  const messages = [
    ...asset.invalidExternalUrls.map(({ line, reason }) =>
      t('desktop.detail.invalidExternal', String(line), t(`desktop.urls.error.${reason}`))
    ),
    ...asset.externalUrlWarnings.map(({ line }) =>
      t('desktop.detail.insecureExternal', String(line))
    ),
    ...asset.configurationIssues.map(() => t('desktop.detail.conflictingExternal')),
  ];
  return messages.length === 0 ? null : (
    <Alert tone='warning'>
      <div className='flex flex-col gap-1'>
        {messages.map((message) => (
          <div key={message}>{message}</div>
        ))}
      </div>
    </Alert>
  );
}

/** このページで起きたこと(止めた操作は同じ内容をまとめて件数にする) */
function Problems(props: { assetId: string; canEditPermissions: boolean }) {
  const shadow = useShadowRootContext();
  const view = useAtomValue(runtimeViewAtom);
  const denials = groupDenials(view.diagnostics, props.assetId);
  const others = view.diagnostics
    .filter(
      (entry) =>
        'assetId' in entry && entry.assetId === props.assetId && entry.kind !== 'slow-evaluation'
    )
    .map(describeDiagnostic)
    .filter((message): message is string => message !== null);
  const messages = [
    ...new Set(others),
    ...denials.map(({ denial, count }) =>
      t('desktop.detail.denied', describeOperation(denial), String(count))
    ),
  ];
  if (messages.length === 0) return null;

  const focusPermissions = () => {
    const root: Document | ShadowRoot = shadow?.shadowRoot ?? document;
    const section = root.getElementById(PERMISSIONS_SECTION_ID);
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    section?.querySelector<HTMLElement>('input:not([disabled]), button:not([disabled])')?.focus({
      preventScroll: true,
    });
  };

  return (
    <DetailSection title={t('desktop.detail.problems')}>
      <Alert
        tone='destructive'
        action={
          // 拒否をきっかけにコードを見ずに許可する流れを作らないよう、その場では付与せず権限の欄へ移るだけ
          props.canEditPermissions && denials.length > 0 ? (
            <Button variant='outline' size='sm' onClick={focusPermissions}>
              {t('desktop.detail.checkPermissions')}
            </Button>
          ) : undefined
        }
      >
        <ul className='m-0 pl-4'>
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      </Alert>
    </DetailSection>
  );
}

/**
 * アセットの詳細(定義・権限・コードの中の使用箇所・このページで起きたこと・コード)
 *
 * 操作はUI要素ごとに、書き込むフィールドのアクセス権で活性を決める(docs/06-ui.md 5章の表)
 *
 * @see docs/06-ui.md 5章「詳細(コード表示)」「権限(カスタマイズ単位)」
 */
export function AssetDetail(props: { assetId: string; onBack: () => void }) {
  const assets = useAtomValue(panelAssetsAtom);
  const accessMap = useAtomValue(panelAccessAtom);
  const services = useAtomValue(servicesAtom);
  const allowed = useAtomValue(chatAllowedAtom);
  const chat = useAtomValue(chatStateAtom);
  const consult = useSetAtom(consultAssetAtom);
  const guardUnsaved = useUnsavedGuard();
  const [confirm, dialog] = useConfirm();
  const asset = assets.find((item) => item.asset.id === props.assetId)?.asset;
  const usage = useMemo(() => (asset ? listAssetUsage(asset, location.origin) : []), [asset]);
  const urlLiterals = useMemo(() => (asset ? listUrlLiterals(asset) : []), [asset]);

  if (services === null) {
    return null;
  }
  if (asset === undefined) {
    // 他の人が削除した・見えなくなった
    return (
      <div className='p-6'>
        <Stack gap='md'>
          <Alert tone='warning'>{t('desktop.detail.notFound')}</Alert>
          <div>
            <Button
              variant='outline'
              size='sm'
              startIcon={<ArrowLeft className='size-3.5' strokeWidth={1.75} />}
              onClick={() => guardUnsaved() && props.onBack()}
            >
              {t('desktop.detail.back')}
            </Button>
          </div>
        </Stack>
      </div>
    );
  }
  const access = accessMap.get(asset.id) ?? NO_ACCESS;

  const handleConsult = async () => {
    if (chat.messages.length > 0) {
      const ok = await confirm({
        title: t('conversation.consult'),
        body: t('conversation.replace'),
        confirmLabel: t('conversation.consult'),
      });
      if (!ok) return;
    }
    void consult(asset);
  };

  return (
    <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain p-6'>
      <Stack gap='lg'>
        <Inline justify='between' gap='sm'>
          <Button
            variant='ghost'
            size='sm'
            startIcon={<ArrowLeft className='size-4' strokeWidth={1.75} />}
            onClick={() => guardUnsaved() && props.onBack()}
          >
            {t('desktop.detail.back')}
          </Button>
          <Inline gap='xs'>
            {allowed.state === 'hasData' && allowed.data && (
              <Button
                variant='primary-outline'
                size='sm'
                disabled={chat.status === 'generating'}
                startIcon={<Sparkles className='size-3.5' strokeWidth={1.75} />}
                onClick={(event) => {
                  if (!isTrustedEvent(event) || !guardUnsaved()) return;
                  void handleConsult();
                }}
              >
                {t('conversation.consult')}
              </Button>
            )}
            <LinkButton
              variant='outline'
              size='sm'
              href={services.recordPath(asset.id)}
              target='_blank'
              rel='noopener noreferrer'
              endIcon={<ExternalLink className='size-3.5' strokeWidth={1.75} />}
            >
              {t('desktop.detail.openRecord')}
            </LinkButton>
          </Inline>
        </Inline>

        <div className='flex flex-wrap items-center gap-2.5'>
          <h3 className='m-0 text-lg font-semibold text-fg wrap-anywhere'>{assetTitle(asset)}</h3>
          <Badge tone='neutral' mono>
            #{asset.id}
          </Badge>
        </div>

        <Definition
          asset={asset}
          scope={<ScopeControl asset={asset} access={access} usage={usage} />}
        />
        <ConfigurationWarnings asset={asset} />
        <Problems assetId={asset.id} canEditPermissions={access.canEditPermissions} />

        <DetailSection title={t('desktop.perm.title')}>
          <PermissionSection asset={asset} access={access} usage={usage} />
        </DetailSection>

        <DetailSection title={t('desktop.detail.usage')}>
          {usage.length === 0 ? (
            <p className='m-0 text-sm text-fg-muted'>{t('desktop.detail.usage.none')}</p>
          ) : (
            <ul className='m-0 flex flex-col gap-1 pl-5 text-sm text-fg-body'>
              {usage.map((item, index) => (
                // 同じ行に同じ呼び出しが並ぶこともあるため、並び順で識別する(並べ替えない)
                // biome-ignore lint/suspicious/noArrayIndexKey: 行番号順に並べた一覧で、並びは変わらない
                <li key={index}>{describeUsage(item)}</li>
              ))}
            </ul>
          )}
        </DetailSection>

        {urlLiterals.length > 0 && (
          <DetailSection title={t('desktop.detail.urlLiterals')}>
            <p className='m-0 text-xs text-fg-muted'>{t('desktop.detail.urlLiteralsNote')}</p>
            <ul className='m-0 flex flex-col gap-1 pl-5 text-sm text-fg-body'>
              {urlLiterals.map(({ url, line }, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: 行番号順に並べた一覧で、並びは変わらない
                <li key={index} className='font-mono text-xs wrap-anywhere'>
                  {t('desktop.detail.urlLiteral', url, String(line))}
                </li>
              ))}
            </ul>
          </DetailSection>
        )}

        <DetailSection title={t('desktop.detail.code')}>
          {access.canEditCode ? (
            <CodeEditor asset={asset} label={t('desktop.detail.code')} />
          ) : (
            <Stack gap='xs'>
              <CodeView code={asset.code} label={t('desktop.detail.code')} />
              <p className='m-0 text-xs text-fg-muted'>{t('desktop.detail.readOnly')}</p>
            </Stack>
          )}
        </DetailSection>

        <div className='border-t border-hairline pt-4'>
          <AssetActions asset={asset} access={access} />
        </div>
      </Stack>
      {dialog}
    </div>
  );
}
