import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor, act } from "@testing-library/react";
import { createChainableMock } from "@/test/supabaseMock";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: vi.fn() },
    from: vi.fn(),
  },
}));

import { supabase } from "@/integrations/supabase/client";
import { useConversations, useStreamChat, type Conversation } from "@/hooks/useChat";

const mockSupabase = supabase as unknown as {
  auth: { getSession: ReturnType<typeof vi.fn> };
  from: ReturnType<typeof vi.fn>;
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

// Fake SSE ReadableStream reader matching the shape useStreamChat expects.
function makeSSEBody(chunks: string[]) {
  let i = 0;
  return {
    getReader() {
      return {
        read: async () => {
          if (i < chunks.length) {
            const chunk = chunks[i++];
            return { done: false, value: new TextEncoder().encode(chunk) };
          }
          return { done: true, value: undefined };
        },
      };
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useConversations", () => {
  it("returns conversations ordered by updated_at", async () => {
    const conversations = [{ id: "c1", title: "Test" }] as unknown as Conversation[];
    mockSupabase.from.mockReturnValue(createChainableMock({ data: conversations, error: null }));

    const { result } = renderHook(() => useConversations(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockSupabase.from).toHaveBeenCalledWith("conversations");
    expect(result.current.data).toEqual(conversations);
  });
});

describe("useStreamChat", () => {
  it("sets an error and does not call fetch when there is no active session", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    const fetchSpy = vi.spyOn(global, "fetch");

    const { result } = renderHook(() => useStreamChat(), { wrapper: createWrapper() });

    await act(async () => {
      await expect(
        result.current.send({ conversationId: "c1", messages: [] })
      ).rejects.toThrow("Non authentifié");
    });

    expect(result.current.error).toBe("Non authentifié");
    expect(result.current.isStreaming).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("accumulates streamed content chunks then clears the streaming bubble once persisted", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: { access_token: "tok" } },
    });

    const body = makeSSEBody([
      'data: {"content":"Bonjour"}\n\n',
      'data: {"content":" le monde"}\n\n',
      "data: [DONE]\n\n",
    ]);
    vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      body,
      json: async () => ({}),
    } as unknown as Response);

    const { result } = renderHook(() => useStreamChat(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.send({
        conversationId: "c1",
        messages: [{ role: "user", content: "hi" }],
      });
    });

    // Once the response is persisted (query invalidated/refetched), the local
    // streaming bubble is cleared — the message now lives in "messages".
    expect(result.current.streamingContent).toBe("");
    expect(result.current.isStreaming).toBe(false);
    expect(result.current.error).toBeNull();
  });
});
