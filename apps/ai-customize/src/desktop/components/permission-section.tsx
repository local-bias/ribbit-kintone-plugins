import { Alert, Card, SegmentedControl, Stack, Switch, Tooltip } from '@repo/design-system';
import { clsx } from 'clsx';
import { useAtomValue, useSetAtom } from 'jotai';
import { AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AssetAccess } from '@/lib/asset-access';
import {
  type ExternalMode,
  externalModeOf,
  type SwitchPermission,
  widensPermissions,
  withExternalMode,
  withPermission,
} from '@/lib/asset-grants';
import {
  type AssetUsage,
  findUnregisteredTargets,
  type PermissionUsage,
  summarizePermissionUsage,
} from '@/lib/asset-usage';
import { t } from '@/lib/i18n';
import type { Asset, AssetPatch, AssetPermission } from '@/schema/asset';
import { saveAssetAtom } from '../states/asset-edit';
import { servicesAtom } from '../states/launcher';
import { formatLines } from './asset-labels';
import { useConfirm } from './confirm-dialog';
import { ExternalUrlEditor } from './external-url-editor';
import { useEditAction } from './use-edit-action';

export const PERMISSIONS_SECTION_ID = 'ai-customize-permissions';

const SWITCH_KEYS: Record<SwitchPermission, Parameters<typeof t>[0]> = {
  post: 'desktop.perm.post',
  put: 'desktop.perm.put',
  delete: 'desktop.perm.delete',
  unrestricted: 'desktop.perm.unrestricted',
};

const describeUsage = (usage: PermissionUsage): string =>
  [
    usage.lines.length > 0 ? t('desktop.perm.used', formatLines(usage.lines)) : '',
    usage.dynamicLines.length > 0 ? t('desktop.perm.dynamic', formatLines(usage.dynamicLines)) : '',
  ]
    .filter(Boolean)
    .join(' / ') || t('desktop.perm.unused');

/** 付与の確認ダイアログの本文。その権限を使う行(使っていなければその旨)と、付与の重みを示す */
const grantBody = (params: {
  asset: Asset;
  usage: PermissionUsage;
  permission: SwitchPermission | 'external-listed' | 'external-all';
}): ReactNode => {
  const { asset, usage, permission } = params;
  const paragraphs = [
    usage.lines.length > 0
      ? t('desktop.perm.grantUsed', formatLines(usage.lines))
      : t('desktop.perm.grantUnused'),
    usage.dynamicLines.length > 0
      ? t('desktop.perm.grantDynamic', formatLines(usage.dynamicLines))
      : '',
    permission === 'unrestricted' ? t('desktop.perm.grantUnrestricted') : '',
    permission === 'external-all' ? t('desktop.perm.grantExternalAll') : '',
    asset.scope === 'public' ? t('desktop.perm.grantPublic') : '',
  ].filter(Boolean);
  return paragraphs.map((text) => (
    <p key={text} className='m-0'>
      {text}
    </p>
  ));
};

/**
 * カスタマイズ単位の権限(スイッチ・外部通信の3択・通信先)
 *
 * - 付与(できることが増える変更)は、その権限を使う行を示して確認してから保存する
 * - 取り消しは安全側なので確認しない。このタブのファサードには保存後すぐに効く
 *
 * @see docs/06-ui.md 5章「権限(カスタマイズ単位)」、docs/13-launch-gate-and-permissions.md 3-6章
 */
export function PermissionSection(props: {
  asset: Asset;
  access: AssetAccess;
  usage: readonly AssetUsage[];
}) {
  const { asset, access, usage } = props;
  const services = useAtomValue(servicesAtom);
  const save = useSetAtom(saveAssetAtom);
  const [confirm, dialog] = useConfirm();
  const [busy, run] = useEditAction();

  const summary = summarizePermissionUsage(usage);
  const mode = externalModeOf(asset.permissions);
  const urlsMapped = (services?.common.externalUrlsFieldCode ?? '') !== '';
  const editable = access.canEditPermissions && !busy;

  const submit = async (patch: AssetPatch): Promise<boolean> =>
    (await run(() => save({ asset, patch })))?.variant === 'success';

  const change = async (
    next: AssetPermission[],
    permission: SwitchPermission | 'external-listed' | 'external-all',
    label: string
  ) => {
    if (widensPermissions(asset.permissions, next)) {
      const usageOf =
        permission === 'external-listed' || permission === 'external-all'
          ? summary.external
          : summary[permission];
      const confirmed = await confirm({
        title: t('desktop.perm.grantTitle', label),
        body: grantBody({ asset, usage: usageOf, permission }),
        confirmLabel: t('desktop.perm.grant'),
        danger: permission === 'unrestricted' || permission === 'external-all',
      });
      if (!confirmed) return;
    }
    await submit({ permissions: next });
  };

  const withTooltip = (control: ReactNode, enabled: boolean) =>
    enabled ? (
      control
    ) : (
      <Tooltip content={t('desktop.perm.noPermission')} placement='top'>
        {control}
      </Tooltip>
    );

  const switchRow = (permission: SwitchPermission) => {
    const label = t(SWITCH_KEYS[permission]);
    const granted = asset.permissions.includes(permission);
    const usageOf = summary[permission];
    const unused = usageOf.lines.length === 0 && usageOf.dynamicLines.length === 0;
    const isDangerBypass = permission === 'unrestricted' && !unused;
    return (
      <div key={permission} className='contents'>
        <span className='text-sm font-medium text-fg'>{label}</span>
        <div>
          {withTooltip(
            <Switch
              size='sm'
              checked={granted}
              disabled={!editable}
              onCheckedChange={(checked) =>
                void change(
                  withPermission(asset.permissions, permission, checked),
                  permission,
                  label
                )
              }
              aria-label={label}
            />,
            access.canEditPermissions
          )}
        </div>
        <span
          className={clsx(
            'text-xs',
            isDangerBypass
              ? 'inline-flex items-center gap-1 font-semibold text-destructive-fg-soft'
              : unused
                ? 'text-fg-subtle'
                : 'text-fg-muted'
          )}
        >
          {isDangerBypass ? (
            <>
              <AlertTriangle className='size-3.5 shrink-0' strokeWidth={2} aria-hidden='true' />
              <span>{t('desktop.perm.bypassLines', formatLines(usageOf.lines))}</span>
            </>
          ) : (
            describeUsage(usageOf)
          )}
        </span>
      </div>
    );
  };

  const externalLabel = (value: ExternalMode) => t(`desktop.perm.external.${value}`);

  return (
    <section id={PERMISSIONS_SECTION_ID} aria-label={t('desktop.perm.title')}>
      <Stack gap='sm'>
        <Card padding='sm' elevation={0}>
          <div className='grid grid-cols-[minmax(8em,max-content)_auto_1fr] items-center gap-x-3 gap-y-2.5'>
            <span className='text-sm font-medium text-fg'>{t('desktop.perm.read')}</span>
            <span />
            <span className='text-xs text-fg-muted'>{t('desktop.perm.readAlways')}</span>

            {(['post', 'put', 'delete'] as const).map(switchRow)}

            <span className='text-sm font-medium text-fg'>{t('desktop.perm.external')}</span>
            <div className='col-span-2 flex flex-wrap items-center gap-2'>
              {withTooltip(
                <SegmentedControl<ExternalMode>
                  aria-label={t('desktop.perm.external')}
                  value={mode}
                  disabled={!editable}
                  onValueChange={(value) => {
                    if (value === mode) return;
                    const permission = value === 'all' ? 'external-all' : 'external-listed';
                    void change(
                      withExternalMode(asset.permissions, value),
                      permission,
                      `${t('desktop.perm.external')}(${externalLabel(value)})`
                    );
                  }}
                  options={(['none', 'listed', 'all'] as const).map((value) => ({
                    value,
                    label: externalLabel(value),
                    content:
                      value === 'all' ? (
                        <span className='inline-flex items-center gap-1'>
                          <AlertTriangle className='size-3.5 text-warning-fg' strokeWidth={2} />
                          <span>{externalLabel(value)}</span>
                        </span>
                      ) : (
                        externalLabel(value)
                      ),
                  }))}
                />,
                access.canEditPermissions
              )}
              <span className='text-xs text-fg-muted'>{describeUsage(summary.external)}</span>
            </div>

            <div className='col-span-3 pt-1'>
              {urlsMapped ? (
                <ExternalUrlEditor
                  asset={asset}
                  usage={usage}
                  unregistered={
                    mode === 'all' ? [] : findUnregisteredTargets(usage, asset.externalUrls)
                  }
                  editable={access.canEditExternalUrls}
                  inactive={mode !== 'listed'}
                  busy={busy}
                  save={(externalUrlsText) => submit({ externalUrlsText })}
                  confirm={confirm}
                />
              ) : (
                <Alert tone='info' compact>
                  {t('desktop.urls.notMapped')}
                </Alert>
              )}
            </div>

            {switchRow('unrestricted')}
          </div>
        </Card>

        <Alert tone='info' compact>
          {t('desktop.perm.notice')}
        </Alert>
        {dialog}
      </Stack>
    </section>
  );
}
