import { Button, Card, EmptyState, IconButton, Stack, Tooltip } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { type FC, memo } from 'react';
import {
  addConditionAtAtom,
  conditionIdsAtom,
  initFirstConditionAtom,
  moveConditionAtAtom,
  removeConditionAtAtom,
} from '../../../../states/plugin';
import BulkImportBar from './bulk-import-bar';
import ColorForm from './color';
import LabelForm from './label';
import RenderHeadingToggle from './render-heading-toggle';
import TargetSelect from './target-select';
import TargetTypeSelect from './target-type-select';

const Component: FC = () => {
  const conditionIds = useAtomValue(conditionIdsAtom);
  const addField = useSetAtom(addConditionAtAtom);
  const initFirstCondition = useSetAtom(initFirstConditionAtom);
  const removeField = useSetAtom(removeConditionAtAtom);
  const moveField = useSetAtom(moveConditionAtAtom);
  const length = conditionIds.length;

  return (
    <Stack gap='md'>
      <BulkImportBar />
      {length === 0 ? (
        <div className='max-w-160'>
          <EmptyState
            title='見出しがまだ設定されていません'
            description='上のボタンからフォーム要素を一括取り込みするか、手動で追加してください。'
            action={
              <Button
                variant='outline'
                size='sm'
                startIcon={<Plus className='size-4' aria-hidden='true' />}
                onClick={() => initFirstCondition()}
              >
                見出しを追加する
              </Button>
            }
          />
        </div>
      ) : (
        <Stack gap='sm'>
          {conditionIds.map((conditionId, i) => (
            <Card key={conditionId} padding='sm'>
              <Stack gap='xs'>
                <div className='flex flex-wrap items-start gap-2'>
                  <TargetTypeSelect index={i} />
                  <TargetSelect index={i} />
                  <LabelForm index={i} />
                  <ColorForm index={i} />
                  <div className='flex items-center gap-0.5 pt-1'>
                    <Tooltip content='上へ移動' placement='top'>
                      <span className='inline-flex'>
                        <IconButton
                          size='sm'
                          aria-label='上へ移動'
                          disabled={i === 0}
                          onClick={() => moveField({ rowIndex: i, direction: -1 })}
                        >
                          <ArrowUp className='size-4' aria-hidden='true' />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip content='下へ移動' placement='top'>
                      <span className='inline-flex'>
                        <IconButton
                          size='sm'
                          aria-label='下へ移動'
                          disabled={i === length - 1}
                          onClick={() => moveField({ rowIndex: i, direction: 1 })}
                        >
                          <ArrowDown className='size-4' aria-hidden='true' />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip content='下に見出しを追加する' placement='top'>
                      <IconButton
                        size='sm'
                        aria-label='下に見出しを追加する'
                        onClick={() => addField(i)}
                      >
                        <Plus className='size-4' aria-hidden='true' />
                      </IconButton>
                    </Tooltip>
                    <Tooltip content='この見出しを削除する' placement='top'>
                      <IconButton
                        size='sm'
                        tone='destructive'
                        aria-label='この見出しを削除する'
                        onClick={() => removeField(i)}
                      >
                        <Trash2 className='size-4' aria-hidden='true' />
                      </IconButton>
                    </Tooltip>
                  </div>
                </div>
                <RenderHeadingToggle index={i} />
              </Stack>
            </Card>
          ))}
        </Stack>
      )}
    </Stack>
  );
};

export default memo(Component);
