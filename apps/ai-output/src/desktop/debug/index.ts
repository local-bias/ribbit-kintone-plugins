import { registerPluginDebug } from '@repo/plugin/react/debug';
import { PLUGIN_NAME } from '@/lib/constants';
import { manager } from '@/lib/event-manager';
import { isProd } from '@/lib/global';
import { pluginConfigAtom } from '../public-state';

registerPluginDebug({
  manager,
  pluginConfigAtom,
  pluginName: PLUGIN_NAME,
  isProd,
  getConditionLabel: (condition) => condition.memo || condition.buttonLabel || condition.id,
});
