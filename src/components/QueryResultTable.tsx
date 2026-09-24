import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import type { QueryResultPreview } from "@/hooks/useExcelQuery";

export function QueryResultTable({ result }: { result: QueryResultPreview }) {
  if (!result.columns || result.columns.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-[20px] bg-card shadow-[0_18px_40px_-26px_rgba(51,63,15,0.3)]">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-0 hover:bg-transparent">
              {result.columns.map((c) => (
                <TableHead key={c} className="h-10 bg-[#F2F5EE] text-xs font-semibold tracking-[0.02em] text-foreground/75 dark:bg-secondary">
                  {c}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.map((row, i) => (
              <TableRow key={i} className="border-0 tabular-nums even:bg-[#FAFBF8] dark:even:bg-secondary/40">
                {row.map((cell, j) => (
                  <TableCell key={j} className="text-[13.5px]">
                    {cell === null || cell === undefined ? "" : String(cell)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="border-t border-border px-4 py-2.5 text-xs text-sage">
        {result.truncated
          ? `Aperçu limité aux premières lignes — ${result.total_rows} lignes au total`
          : `${result.total_rows} ligne${result.total_rows > 1 ? "s" : ""} au total`}
      </div>
    </div>
  );
}
