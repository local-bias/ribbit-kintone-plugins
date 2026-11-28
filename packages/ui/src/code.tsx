import styled from '@emotion/styled';
import type { JSX } from 'react';

const StyledCode = styled.code`
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace;
  font-size: 0.875em;
  background-color: #f5f5f5;
  padding: 2px 6px;
  border-radius: 4px;
  color: #d32f2f;
`;

export function Code({ children }: { children: React.ReactNode }): JSX.Element {
  return <StyledCode>{children}</StyledCode>;
}
