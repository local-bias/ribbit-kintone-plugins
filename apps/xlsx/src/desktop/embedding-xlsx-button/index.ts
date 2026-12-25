import { getHeaderSpace } from '@konomi-app/kintone-utilities';
import { toast } from '@repo/ui/web-components';
import { manager } from '@/lib/event-manager';
import { restorePluginConfig } from '@/lib/plugin';
import { getMatchingConditions } from '@/lib/presets';
import type { PluginCondition } from '@/schema/plugin-config';
import {
  createButtonGroupWidget,
  createDropdownWidget,
  createSingleButtonWidget,
  type PresetWidget,
} from './button-creation';
import { download } from './conversion';

const CONTAINER_ID = 'ribbit-plugin-xlsx';
let activeWidget: PresetWidget | null = null;

manager.add(['app.record.index.show'], async (event) => {
  activeWidget?.cleanup();
  activeWidget = null;
  document.querySelector(`#${CONTAINER_ID}`)?.remove();

  const { config: pluginConfig } = restorePluginConfig();
  const viewId = String(event.viewId);
  const matchingConditions = getMatchingConditions(pluginConfig.conditions, viewId);

  if (matchingConditions.length === 0) {
    return event;
  }

  const headerMenuSpace = getHeaderSpace(event.type);
  if (!headerMenuSpace) {
    return event;
  }

  const handleDownload = async (condition: PluginCondition) => {
    try {
      const result = await download(event, condition);
      if (result.status === 'downloaded') {
        const message =
          result.sheetCount > 1
            ? `Excelファイルをダウンロードしました（${result.sheetCount}シート）`
            : 'Excelファイルをダウンロードしました';
        toast.success(message);
      } else {
        toast.warning('出力対象のレコードがありません');
      }
    } catch (error) {
      console.error(error);
      toast.error('ダウンロードに失敗しました');
    }
  };

  const firstCondition = matchingConditions[0];
  if (matchingConditions.length === 1 && firstCondition) {
    activeWidget = createSingleButtonWidget({
      containerId: CONTAINER_ID,
      condition: firstCondition,
      onDownload: handleDownload,
    });
  } else if (pluginConfig.common.multiplePresetDisplayMode === 'buttons') {
    activeWidget = createButtonGroupWidget({
      containerId: CONTAINER_ID,
      conditions: matchingConditions,
      onDownload: handleDownload,
    });
  } else {
    activeWidget = createDropdownWidget({
      containerId: CONTAINER_ID,
      conditions: matchingConditions,
      onDownload: handleDownload,
    });
  }

  headerMenuSpace.append(activeWidget.element);

  return event;
});
