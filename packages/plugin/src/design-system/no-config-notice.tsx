import { EmptyState } from '@repo/design-system';

const CheckCircleIcon = () => (
  <svg
    className='size-6'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth={1.75}
    strokeLinecap='round'
    strokeLinejoin='round'
    aria-hidden='true'
  >
    <circle cx='12' cy='12' r='10' />
    <path d='m9 12 2 2 4-4' />
  </svg>
);

export interface DesignSystemNoConfigNoticeProps {
  /** プラグイン表示名 */
  pluginName?: string;
  /** プラグイン説明文 */
  pluginDescription?: string;
  /** 案内見出し（既定: `'このプラグインは設定不要です。'`） */
  title?: string;
  /** 補足説明（既定: `'プラグインを追加してアプリを更新するだけでそのままご利用いただけます。'`） */
  description?: string;
}

/**
 * 設定項目を持たないプラグイン（プレビュー系・テーマ系など）の共通案内ビュー。
 */
export function DesignSystemNoConfigNotice({
  pluginName,
  pluginDescription,
  title = 'このプラグインは設定不要です。',
  description = 'プラグインを追加してアプリを更新するだけでそのままご利用いただけます。',
}: DesignSystemNoConfigNoticeProps) {
  return (
    <div className='flex min-h-96 flex-col items-center justify-center py-8'>
      <EmptyState
        icon={<CheckCircleIcon />}
        title={title}
        description={
          <div className='flex flex-col items-center gap-2'>
            <p className='m-0 text-sm text-fg-muted'>{description}</p>
            {(pluginName || pluginDescription) && (
              <div className='mt-2 flex max-w-lg flex-col gap-1 border-t border-hairline pt-3 text-center'>
                {pluginName && <p className='m-0 text-sm font-semibold text-fg'>{pluginName}</p>}
                {pluginDescription && (
                  <p className='m-0 text-xs leading-5 text-fg-muted'>{pluginDescription}</p>
                )}
              </div>
            )}
          </div>
        }
      />
    </div>
  );
}
