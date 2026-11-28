import type React from 'react';
import { forwardRef } from 'react';

const ID = 'ribbit::pen';

export const PenIconSymbol = forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(
  (props, ref) => (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      width='1em'
      height='1em'
      viewBox='0 0 24 24'
      style={{ display: 'none' }}
      ref={ref}
      {...props}
    >
      <symbol id={ID}>
        <path
          fill='currentColor'
          d='M8.707 19.707L18 10.414L13.586 6l-9.293 9.293a1.003 1.003 0 0 0-.263.464L3 21l5.242-1.03c.176-.044.337-.135.465-.263M21 7.414a2 2 0 0 0 0-2.828L19.414 3a2 2 0 0 0-2.828 0L15 4.586L19.414 9z'
        ></path>
      </symbol>
    </svg>
  )
);
PenIconSymbol.displayName = 'PenIconSymbol';

export const PenIcon = forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>((props, ref) => (
  <svg width='20px' height='20px' viewBox='0 0 24 24' ref={ref} {...props}>
    <use href={`#${ID}`} />
  </svg>
));
PenIcon.displayName = 'PenIcon';
