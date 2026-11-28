import styled from '@emotion/styled';

export const SubtableDetails = styled.details`
  cursor: pointer;
  > summary {
    list-style: none;
    position: relative;
    padding-left: 24px;

    &::-webkit-details-marker {
      display: none;
    }

    &::before {
      color: #1976d2;
      content: '▶';
      transition: all 150ms ease;
      position: absolute;
      left: 0;
      top: 0;
    }
  }
  &[open] > summary::before {
    transform: rotate(90deg);
  }
`;
