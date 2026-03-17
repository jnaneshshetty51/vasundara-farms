import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import Link from "next/link";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: {
    label: string;
    href?: string;
    onClick?: () => void;
  };
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-16 text-center gap-4", className)}>
      <div className="h-14 w-14 rounded-2xl bg-slate-100 flex items-center justify-center">
        <Icon className="h-7 w-7 text-slate-400" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-slate-700">{title}</p>
        {description && <p className="text-xs text-slate-400 max-w-xs">{description}</p>}
      </div>
      {action && (
        action.href ? (
          <Link href={action.href}>
            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700">{action.label}</Button>
          </Link>
        ) : (
          <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={action.onClick}>
            {action.label}
          </Button>
        )
      )}
    </div>
  );
}

interface SkeletonTableProps {
  rows?: number;
  cols?: number;
}

export function SkeletonTable({ rows = 5, cols = 5 }: SkeletonTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="border-b bg-slate-50 px-4 py-3 flex gap-4">
        {[...Array(cols)].map((_, i) => (
          <div key={i} className="h-3 bg-slate-200 rounded animate-pulse" style={{ width: `${60 + i * 20}px` }} />
        ))}
      </div>
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="border-b last:border-0 px-4 py-3.5 flex gap-4 items-center">
          {[...Array(cols)].map((_, j) => (
            <div
              key={j}
              className="h-3 bg-slate-100 rounded animate-pulse"
              style={{ width: `${50 + j * 15}px`, animationDelay: `${i * 80}ms` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonCard({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[...Array(count)].map((_, i) => (
        <div key={i} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex justify-between">
            <div className="space-y-2">
              <div className="h-3 w-20 bg-slate-100 rounded animate-pulse" />
              <div className="h-7 w-24 bg-slate-200 rounded animate-pulse" />
            </div>
            <div className="h-10 w-10 bg-slate-100 rounded-xl animate-pulse" />
          </div>
          <div className="h-2 w-full bg-slate-100 rounded-full animate-pulse" />
        </div>
      ))}
    </div>
  );
}
