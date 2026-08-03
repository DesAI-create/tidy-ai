import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor, act } from "@testing-library/react";
import { createChainableMock } from "@/test/supabaseMock";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: vi.fn() },
    from: vi.fn(),
    storage: { from: vi.fn() },
    functions: { invoke: vi.fn() },
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { supabase } from "@/integrations/supabase/client";
import { useDocuments, useUploadDocument, useDeleteDocument, type Document } from "@/hooks/useDocuments";

const mockSupabase = supabase as unknown as {
  auth: { getUser: ReturnType<typeof vi.fn> };
  from: ReturnType<typeof vi.fn>;
  storage: { from: ReturnType<typeof vi.fn> };
  functions: { invoke: ReturnType<typeof vi.fn> };
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useDocuments", () => {
  it("returns the documents list ordered by upload_date", async () => {
    const docs = [{ id: "1", original_filename: "a.pdf" }] as unknown as Document[];
    mockSupabase.from.mockReturnValue(createChainableMock({ data: docs, error: null }));

    const { result } = renderHook(() => useDocuments(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockSupabase.from).toHaveBeenCalledWith("documents");
    expect(result.current.data).toEqual(docs);
  });
});

describe("useUploadDocument", () => {
  it("throws when the user is not authenticated", async () => {
    mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null } });

    const { result } = renderHook(() => useUploadDocument(), { wrapper: createWrapper() });
    const file = new File(["content"], "test.txt", { type: "text/plain" });

    await act(async () => {
      await expect(result.current.mutateAsync(file)).rejects.toThrow("Non authentifié");
    });
  });

  it("uploads to storage, inserts a document record, and triggers analysis", async () => {
    mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });

    const uploadMock = vi.fn().mockResolvedValue({ error: null });
    mockSupabase.storage.from.mockReturnValue({ upload: uploadMock });

    const insertedDoc = { id: "doc-1", filename: "abc.txt" };
    const builder = createChainableMock({ data: insertedDoc, error: null });
    mockSupabase.from.mockReturnValue(builder);

    mockSupabase.functions.invoke.mockResolvedValue({ data: null, error: null });

    const { result } = renderHook(() => useUploadDocument(), { wrapper: createWrapper() });
    const file = new File(["content"], "test.txt", { type: "text/plain" });

    let returned: unknown;
    await act(async () => {
      returned = await result.current.mutateAsync(file);
    });

    expect(uploadMock).toHaveBeenCalled();
    expect(builder.insert).toHaveBeenCalled();
    expect(mockSupabase.functions.invoke).toHaveBeenCalledWith("analyze-document", {
      body: { documentId: insertedDoc.id },
    });
    expect(returned).toEqual(insertedDoc);
  });
});

describe("useDeleteDocument", () => {
  it("removes the file from storage and deletes the document record", async () => {
    const removeMock = vi.fn().mockResolvedValue({ data: null, error: null });
    mockSupabase.storage.from.mockReturnValue({ remove: removeMock });

    const builder = createChainableMock({ data: null, error: null });
    mockSupabase.from.mockReturnValue(builder);

    const { result } = renderHook(() => useDeleteDocument(), { wrapper: createWrapper() });
    const doc = { id: "doc-1", file_path: "abc.txt" } as unknown as Document;

    await act(async () => {
      await result.current.mutateAsync(doc);
    });

    expect(removeMock).toHaveBeenCalledWith(["abc.txt"]);
    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", "doc-1");
  });
});
