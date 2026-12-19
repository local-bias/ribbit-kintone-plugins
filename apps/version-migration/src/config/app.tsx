import { URL_RELEASE_PAGE } from '@repo/constants';
import { Alert, LinkButton } from '@repo/design-system';
import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';

export default function App() {
  return (
    <DesignSystemConfigApp config={config} t={t} checkForUpdates={false}>
      <div className='mx-auto flex min-h-96 max-w-xl items-center justify-center py-8'>
        <Alert
          tone='warning'
          title='プラグインのバージョンが古くなっています。'
          action={
            <LinkButton
              variant='primary'
              href={config.pluginReleasePageUrl ?? URL_RELEASE_PAGE}
              target='_blank'
              rel='noopener noreferrer'
            >
              プラグイン公開ページへ
            </LinkButton>
          }
        >
          プラグイン公開ページより最新バージョンをダウンロードして、更新してください。
        </Alert>
      </div>
    </DesignSystemConfigApp>
  );
}
