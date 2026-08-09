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
    <div className="rounded-xl border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {result.columns.map((c) => (
                <TableHead key={c}>{c}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.map((row, i) => (
              <TableRow key={i}>
                {row.map((cell, j) => (
                  <TableCell key={j}>
                    {cell === null || cell === undefined ? "" : String(cell)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="px-3 py-2 text-xs text-muted-foreground border-t border-border">
        {result.truncated
          ? `Aperçu limité aux premières lignes — ${result.total_rows} lignes au total`
          : `${result.total_rows} ligne${result.total_rows > 1 ? "s" : ""} au total`}
      </div>
    </div>
  );
}
