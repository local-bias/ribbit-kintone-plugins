import AddIcon from '@mui/icons-material/Add';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteIcon from '@mui/icons-material/Delete';
import { Button, IconButton, Tooltip } from '@mui/material';
import { useAtomValue, useSetAtom } from 'jotai';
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
    <div className='flex flex-col'>
      <BulkImportBar />
      {length === 0 ? (
        <div className='rounded-md border border-dashed border-border p-6 flex flex-col items-center gap-3 max-w-[640px]'>
          <div className='text-sm text-foreground/70'>
            見出しがまだ設定されていません。上のボタンからフォーム要素を一括取り込みするか、手動で追加してください。
          </div>
          <Button
            variant='outlined'
            size='small'
            startIcon={<AddIcon />}
            onClick={() => initFirstCondition()}
          >
            見出しを追加する
          </Button>
        </div>
      ) : (
        <div className='flex flex-col gap-3'>
          {conditionIds.map((conditionId, i) => (
            <div
              key={conditionId}
              className='flex flex-col gap-2 p-3 rounded-md border border-border bg-background'
            >
              <div className='flex flex-wrap items-center gap-2'>
                <TargetTypeSelect index={i} />
                <TargetSelect index={i} />
                <LabelForm index={i} />
                <ColorForm index={i} />
                <div className='flex items-center'>
                  <Tooltip title='上へ移動'>
                    <span>
                      <IconButton
                        size='small'
                        disabled={i === 0}
                        onClick={() => moveField({ rowIndex: i, direction: -1 })}
                      >
                        <ArrowUpwardIcon fontSize='small' />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title='下へ移動'>
                    <span>
                      <IconButton
                        size='small'
                        disabled={i === length - 1}
                        onClick={() => moveField({ rowIndex: i, direction: 1 })}
                      >
                        <ArrowDownwardIcon fontSize='small' />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title='下に見出しを追加する'>
                    <IconButton size='small' onClick={() => addField(i)}>
                      <AddIcon fontSize='small' />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title='この見出しを削除する'>
                    <IconButton size='small' onClick={() => removeField(i)}>
                      <DeleteIcon fontSize='small' />
                    </IconButton>
                  </Tooltip>
                </div>
              </div>
              <RenderHeadingToggle index={i} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default memo(Component);
