import { describe, it, expect, vi, beforeEach } from "vitest";
import { getSession, SessionPayload } from "../auth";
import * as nextHeaders from "next/headers";
import * as jose from "jose";

vi.mock("next/headers");
vi.mock("jose");

describe("getSession", () => {
  const mockSessionPayload: SessionPayload = {
    userId: "test-user-123",
    email: "test@example.com",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  };

  const mockToken = "valid.jwt.token";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return session payload when valid token exists", async () => {
    const mockCookieStore = {
      get: vi.fn().mockReturnValue({ value: mockToken }),
    };

    vi.mocked(nextHeaders.cookies).mockResolvedValue(mockCookieStore as any);
    vi.mocked(jose.jwtVerify).mockResolvedValue({
      payload: mockSessionPayload,
    } as any);

    const result = await getSession();

    expect(result).toEqual(mockSessionPayload);
    expect(mockCookieStore.get).toHaveBeenCalledWith("auth-token");
    expect(jose.jwtVerify).toHaveBeenCalledWith(mockToken, expect.any(Object));
  });

  it("should return null when no token exists in cookies", async () => {
    const mockCookieStore = {
      get: vi.fn().mockReturnValue(undefined),
    };

    vi.mocked(nextHeaders.cookies).mockResolvedValue(mockCookieStore as any);

    const result = await getSession();

    expect(result).toBeNull();
    expect(jose.jwtVerify).not.toHaveBeenCalled();
  });

  it("should return null when token verification fails", async () => {
    const mockCookieStore = {
      get: vi.fn().mockReturnValue({ value: mockToken }),
    };

    vi.mocked(nextHeaders.cookies).mockResolvedValue(mockCookieStore as any);
    vi.mocked(jose.jwtVerify).mockRejectedValue(new Error("Invalid token"));

    const result = await getSession();

    expect(result).toBeNull();
    expect(jose.jwtVerify).toHaveBeenCalledWith(mockToken, expect.any(Object));
  });

  it("should handle cookie.get() returning an object with null value", async () => {
    const mockCookieStore = {
      get: vi.fn().mockReturnValue({ value: null }),
    };

    vi.mocked(nextHeaders.cookies).mockResolvedValue(mockCookieStore as any);

    const result = await getSession();

    expect(result).toBeNull();
    expect(jose.jwtVerify).not.toHaveBeenCalled();
  });
});
