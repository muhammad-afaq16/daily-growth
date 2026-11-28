import type { ReactNode } from "react";

/**
 * "Show data table" disclosure under a chart: the accessible, exact view of
 * the same numbers (for screen readers, colour-blind readers, or checking).
 */
export function DataTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: ReactNode[][];
}) {
  return (
    <details className="group">
      <summary className="cursor-pointer type-caption font-medium text-muted-foreground outline-none select-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        Show data table
      </summary>
      <div className="mt-2 max-h-72 overflow-auto rounded-lg ring-1 ring-border">
        <table className="w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-muted">
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col" className="px-3 py-2 text-left type-caption font-medium text-muted-foreground">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j} className="px-3 py-1.5 tabular-nums">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
