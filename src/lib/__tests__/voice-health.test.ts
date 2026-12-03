// GET /api/health/voice: configuration report without a probe, and an
// honest degraded report when the keys are absent (no paid call is made
// and no network is touched in either case here).
import { describe, it, expect, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";

afterEach(() => vi.unstubAllGlobals());

describe("GET /api/health/voice", () => {
  it("reports configuration without probing or touching the network", async () => {
    delete process.env.GROQ_API_KEY;
    delete process.env.ELEVENLABS_API_KEY;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("network must not be called"))),
    );
    const { GET } = await import("../../app/api/health/voice/route");
    const res = await GET(new NextRequest("http://localhost/api/health/voice"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      voiceAssistantConfigured?: boolean;
      ttsConfigured?: boolean;
    };
    expect(body.voiceAssistantConfigured).toBe(false);
    expect(body.ttsConfigured).toBe(false);
  });

  it("probe=1 without keys reports degraded, never calls the network", async () => {
    delete process.env.GROQ_API_KEY;
    delete process.env.ELEVENLABS_API_KEY;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("network must not be called"))),
    );
    const { GET } = await import("../../app/api/health/voice/route");
    const res = await GET(new NextRequest("http://localhost/api/health/voice?probe=1"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status?: string;
      groq?: { ok?: boolean; error?: string };
      elevenlabs?: { ok?: boolean; error?: string };
    };
    expect(body.status).toBe("degraded");
    expect(body.groq?.ok).toBe(false);
    expect(body.groq?.error).toMatch(/not configured/);
    expect(body.elevenlabs?.ok).toBe(false);
    expect(body.elevenlabs?.error).toMatch(/not configured/);
  });
});
