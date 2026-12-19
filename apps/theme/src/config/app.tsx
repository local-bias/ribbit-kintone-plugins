import { DesignSystemConfigApp, DesignSystemNoConfigNotice } from '@repo/plugin/design-system';
import config from '@/../plugin.config.mjs';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';

const names: Record<string, string | undefined> = config.manifest.base.name;
const descriptions: Record<string, string | undefined> = config.manifest.base.description;

export default function App() {
  const pluginName = names[LANGUAGE] ?? config.manifest.base.name.ja;
  const pluginDescription = descriptions[LANGUAGE] ?? config.manifest.base.description.ja;

  return (
    <DesignSystemConfigApp config={config} t={t} footer={<Footer />}>
      <DesignSystemNoConfigNotice pluginName={pluginName} pluginDescription={pluginDescription} />
    </DesignSystemConfigApp>
  );
}
