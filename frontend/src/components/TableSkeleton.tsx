interface TableSkeletonProps {
  columns: number;
  rows?: number;
}

export function TableSkeleton({ columns, rows = 6 }: TableSkeletonProps) {
  return (
    <div className="divide-y divide-stone-200 dark:divide-stone-800">
      <div className="bg-[#F5F2EB] dark:bg-[#141210] px-4 py-3 flex items-center gap-4">
        {Array.from({ length: columns }).map((_, idx) => (
          <div
            key={idx}
            className="h-3 rounded bg-stone-200 dark:bg-stone-800 animate-pulse flex-1"
          />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div key={rowIdx} className="px-4 py-4 flex items-center gap-4">
          {Array.from({ length: columns }).map((_, colIdx) => (
            <div
              key={colIdx}
              className={`h-3.5 rounded bg-stone-200/80 dark:bg-stone-800/80 animate-pulse ${
                colIdx === 0 ? 'w-24' : 'flex-1'
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
