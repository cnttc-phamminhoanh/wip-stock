import React from 'react';

interface SkeletonProps {
  className?: string;
  style?: React.CSSProperties;
}

export const Skeleton = ({ className = '', style }: SkeletonProps) => (
  <div className={`ui-skeleton ${className}`.trim()} style={style} aria-hidden="true" />
);

export default Skeleton;
