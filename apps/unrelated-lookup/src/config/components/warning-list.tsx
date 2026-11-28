import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { Badge, Fab, Fade, Paper, Popper, Typography } from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { useState } from 'react';
import { warningListAtom } from '@/lib/global-states';

export default function WarningList() {
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const list = useAtomValue(warningListAtom);

  if (list.length === 0) {
    return null;
  }

  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
    setOpen((prev) => !prev);
  };

  return (
    <div className='fixed left-4 bottom-4 z-50'>
      <Badge badgeContent={list.length} color='error'>
        <Fab size='small' color='warning' onClick={toggle}>
          <ErrorOutlineIcon />
        </Fab>
      </Badge>
      <Popper
        sx={{ zIndex: 1200 }}
        open={open}
        anchorEl={anchorEl}
        placement='top-start'
        transition
      >
        {({ TransitionProps }) => (
          <Fade {...TransitionProps} timeout={350}>
            <Paper className='p-4 max-h-96 max-w-lg overflow-y-auto'>
              <ul>
                {list.map((warning, index) => (
                  <li key={index}>
                    <Typography variant='body2' color='textSecondary'>
                      {warning}
                    </Typography>
                  </li>
                ))}
              </ul>
            </Paper>
          </Fade>
        )}
      </Popper>
    </div>
  );
}
