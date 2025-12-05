"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface SkeletonRowProps {
  columns?: number;
  className?: string;
}

export function SkeletonRow({ columns = 4, className }: SkeletonRowProps) {
  return (
    <div className={cn("flex w-full items-center gap-3", className)}>
      {Array.from({ length: columns }).map((_, idx) => (
        <Skeleton key={idx} className="h-5 flex-1 rounded bg-border/60" />
      ))}
    </div>
  );
}
