import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import type { Session, User } from "@supabase/supabase-js";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn(),
      getSession: vi.fn(),
      signOut: vi.fn(),
    },
  },
}));

import { supabase } from "@/integrations/supabase/client";
import { AuthProvider, useAuth } from "@/hooks/useAuth";

const mockSupabase = supabase as unknown as {
  auth: {
    onAuthStateChange: ReturnType<typeof vi.fn>;
    getSession: ReturnType<typeof vi.fn>;
    signOut: ReturnType<typeof vi.fn>;
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  mockSupabase.auth.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  });
});

describe("useAuth", () => {
  it("starts loading and resolves with the session from getSession", async () => {
    const session = { user: { id: "user-1", email: "a@b.com" } } as unknown as Session;
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session } });

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.session).toEqual(session);
    expect(result.current.user).toEqual(session.user);
  });

  it("resolves with no user when there is no session", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.user).toBeNull();
    expect(result.current.session).toBeNull();
  });

  it("updates user and session when the auth state change callback fires", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });

    let capturedCallback: ((event: string, session: Session | null) => void) | undefined;
    mockSupabase.auth.onAuthStateChange.mockImplementation((cb) => {
      capturedCallback = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const newUser = { id: "user-2", email: "c@d.com" } as unknown as User;
    const newSession = { user: newUser } as unknown as Session;

    act(() => {
      capturedCallback?.("SIGNED_IN", newSession);
    });

    expect(result.current.user).toEqual(newUser);
    expect(result.current.session).toEqual(newSession);
  });

  it("calls supabase.auth.signOut when signOut is invoked", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    mockSupabase.auth.signOut.mockResolvedValue({ error: null });

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.signOut();
    });

    expect(mockSupabase.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
