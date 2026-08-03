import { vi } from "vitest";

// Minimal chainable stand-in for the Supabase PostgREST query builder.
// Every chain method returns the same builder; awaiting it (or calling
// .single()/.maybeSingle()) resolves to the configured result.
export function createChainableMock(result: { data: unknown; error: unknown } = { data: null, error: null }) {
  const builder: Record<string, unknown> = {};
  const chainMethods = ["select", "insert", "update", "delete", "eq", "order", "in", "or", "limit"];
  for (const method of chainMethods) {
    builder[method] = vi.fn(() => builder);
  }
  builder.single = vi.fn(() => Promise.resolve(result));
  builder.maybeSingle = vi.fn(() => Promise.resolve(result));
  builder.then = (onFulfilled?: (value: typeof result) => unknown, onRejected?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected);
  return builder;
}
