import React, { useLayoutEffect, useRef, useState } from 'react';
import { ResponsiveContainer } from 'recharts';

interface ChartContainerProps {
  height: number;
  className?: string;
  children: React.ReactElement;
}

/**
 * Wraps Recharts ResponsiveContainer with explicit measured positive bounds on mount
 * and on ResizeObserver updates so initial chart renders never collapse to 0 or -1.
 */
export const ChartContainer: React.FC<ChartContainerProps> = ({
  height,
  className = '',
  children,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>(0);

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const measure = () => {
      const nextWidth = Math.floor(el.getBoundingClientRect().width);
      if (nextWidth > 0) {
        setWidth(prev => (prev !== nextWidth ? nextWidth : prev));
      }
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(entries => {
        for (const entry of entries) {
          const nextWidth = Math.floor(entry.contentRect.width);
          if (nextWidth > 0) {
            setWidth(prev => (prev !== nextWidth ? nextWidth : prev));
          }
        }
      });
      observer.observe(el);
      return () => {
        window.cancelAnimationFrame(rafId);
        observer.disconnect();
      };
    }

    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      ref={hostRef}
      dir="ltr"
      className={`w-full min-w-0 relative ${className}`}
      style={{ height: `${height}px`, minHeight: `${height}px` }}
    >
      {width > 0 ? (
        <ResponsiveContainer
          width="100%"
          height={height}
          minWidth={0}
          initialDimension={{ width, height }}
        >
          {children}
        </ResponsiveContainer>
      ) : (
        <div
          className="w-full h-full rounded-xl bg-slate-100/60 dark:bg-slate-800/40 animate-pulse"
          aria-hidden="true"
        />
      )}
    </div>
  );
};

export default ChartContainer;
