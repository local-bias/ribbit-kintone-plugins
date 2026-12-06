import { createDesktopPluginConfigAtoms } from '@repo/jotai';
import { isUsagePluginConditionMet, restorePluginConfig } from '@/lib/plugin';

export const { pluginConfigAtom, pluginConditionsAtom, validPluginConditionsAtom } =
  createDesktopPluginConfigAtoms({
    restorePluginConfig,
    isConditionMet: isUsagePluginConditionMet,
  });
