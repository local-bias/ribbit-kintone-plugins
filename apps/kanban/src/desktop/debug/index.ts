import { registerDesignSystemPluginDebug } from '@repo/plugin/design-system/debug';
import { PLUGIN_NAME } from '@/lib/constants';
import { manager } from '@/lib/event-manager';
import { isProd } from '@/lib/global';
import desktopCss from '@/styles/desktop-shadow.css?inline';
import { pluginConfigAtom } from '../public-state';

registerDesignSystemPluginDebug({
  manager,
  pluginConfigAtom,
  pluginName: PLUGIN_NAME,
  isProd,
  css: desktopCss,
});
