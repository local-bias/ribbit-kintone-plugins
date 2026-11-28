import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import type { FC } from 'react';

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
`;

const SkeletonWrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f0f2f5;
`;

const SkeletonToolbar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
`;

const SkeletonSearch = styled.div`
  width: 280px;
  height: 36px;
  background: #e2e8f0;
  border-radius: 8px;
  animation: ${pulse} 1.5s ease-in-out infinite;
`;

const SkeletonBtn = styled.div`
  width: 120px;
  height: 36px;
  background: #e2e8f0;
  border-radius: 8px;
  animation: ${pulse} 1.5s ease-in-out infinite;
`;

const ColumnsRow = styled.div`
  display: flex;
  gap: 16px;
  padding: 20px;
  overflow-x: auto;
  flex: 1;
`;

const SkeletonColumn = styled.div`
  width: 300px;
  flex-shrink: 0;
  background: #f8f9fb;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
`;

const SkeletonHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
`;

const SkeletonDot = styled.div`
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #e2e8f0;
  animation: ${pulse} 1.5s ease-in-out infinite;
`;

const SkeletonLabel = styled.div`
  width: 80px;
  height: 14px;
  background: #e2e8f0;
  border-radius: 4px;
  animation: ${pulse} 1.5s ease-in-out infinite;
`;

const SkeletonBadge = styled.div`
  width: 28px;
  height: 20px;
  background: #f1f5f9;
  border-radius: 10px;
  margin-left: auto;
  animation: ${pulse} 1.5s ease-in-out infinite;
`;

const SkeletonCard = styled.div`
  height: 72px;
  margin: 8px 10px;
  background: #ffffff;
  border-radius: 10px;
  border: 1px solid #f1f5f9;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  animation: ${pulse} 1.5s ease-in-out infinite;
`;

export const KanbanSkeleton: FC = () => {
  return (
    <SkeletonWrapper>
      <SkeletonToolbar>
        <SkeletonSearch />
        <SkeletonBtn />
      </SkeletonToolbar>
      <ColumnsRow>
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonColumn key={i}>
            <SkeletonHeader>
              <SkeletonDot />
              <SkeletonLabel />
              <SkeletonBadge />
            </SkeletonHeader>
            {Array.from({ length: 3 - i }).map((_, j) => (
              <SkeletonCard key={j} />
            ))}
          </SkeletonColumn>
        ))}
      </ColumnsRow>
    </SkeletonWrapper>
  );
};
