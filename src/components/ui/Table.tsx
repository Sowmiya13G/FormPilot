import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

type DivProps = React.HTMLAttributes<HTMLDivElement>;

export function Table({ className, children, ...props }: DivProps) {
  return (
    <div
      className={twMerge(
        clsx(
          'w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800',
          className
        )
      )}
      {...props}
    >
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export function TableHeader({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={twMerge(
        clsx('bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400', className)
      )}
      {...props}
    />
  );
}

export function TableBody({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody
      className={twMerge(clsx('divide-y divide-slate-100 dark:divide-slate-800', className))}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={twMerge(
        clsx('transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40', className)
      )}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return <th scope="col" className={twMerge(clsx('px-4 py-3 font-semibold', className))} {...props} />;
}

export function TableCell({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={twMerge(clsx('px-4 py-3 text-slate-700 dark:text-slate-300', className))}
      {...props}
    />
  );
}

export function TableCaption({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableCaptionElement>) {
  return (
    <caption
      className={twMerge(clsx('px-4 py-2 text-left text-xs text-slate-500', className))}
      {...props}
    />
  );
}

export default Table;
