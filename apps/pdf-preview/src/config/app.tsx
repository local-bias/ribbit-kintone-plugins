import { DesignSystemConfigApp, DesignSystemNoConfigNotice } from '@repo/plugin/design-system';
import config from '@/../plugin.config.mjs';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';

const names: Record<string, string | undefined> = config.manifest.base.name;

export default function App() {
  const pluginName = names[LANGUAGE] ?? config.manifest.base.name.ja;

  return (
    <DesignSystemConfigApp config={config} t={t} footer={<Footer />}>
      <DesignSystemNoConfigNotice
        pluginName={pluginName}
        pluginDescription='プラグインを有効にすることで、レコード一覧画面、レコード詳細画面のPDFファイルの右側に、プレビューボタンが表示されます。'
      />
    </DesignSystemConfigApp>
  );
}
