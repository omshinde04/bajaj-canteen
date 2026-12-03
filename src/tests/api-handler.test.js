import { describe, it, expect, vi } from "vitest";
import {
  createApiContext,
  apiSuccess,
  handleApiException,
} from "../lib/api-handler";

describe("Production API Telemetry & Safe Error Handler", () => {
  it("attaches X-Request-Id and X-Response-Time headers on apiSuccess", async () => {
    const ctx = createApiContext("/api/health", "GET", {
      _id: "u1",
      email: "admin@bajaj.com",
      role: { code: "ADMIN" },
    });

    const res = apiSuccess({ status: "operational" }, ctx, { status: 200 });
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Request-Id")).toBe(ctx.requestId);
    expect(res.headers.get("X-Response-Time")).toMatch(/^\d+ms$/);

    const body = await res.json();
    expect(body.status).toBe("operational");
  });

  it("maps Mongoose ValidationError, CastError, duplicate 11000, and DB outages calmly", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const ctx = createApiContext("/api/overtime", "POST");

    const valErr = new Error("Validation failed");
    valErr.name = "ValidationError";
    valErr.errors = { shift: { message: "Shift code invalid" } };
    const valRes = handleApiException(valErr, ctx);
    expect(valRes.status).toBe(400);
    expect((await valRes.json()).error).toBe("Shift code invalid");

    const castErr = new Error("Cast failed");
    castErr.name = "CastError";
    const castRes = handleApiException(castErr, ctx);
    expect(castRes.status).toBe(400);
    expect((await castRes.json()).error).toBe("Invalid record identifier provided.");

    const dupErr = new Error("E11000 duplicate key");
    dupErr.code = 11000;
    const dupRes = handleApiException(dupErr, ctx);
    expect(dupRes.status).toBe(409);

    const netErr = new Error("connection timed out");
    netErr.name = "MongoNetworkError";
    const netRes = handleApiException(netErr, ctx);
    expect(netRes.status).toBe(503);

    const unknownRes = handleApiException(new Error("Secret internal SQL detail"), ctx, "Friendly fallback");
    expect(unknownRes.status).toBe(500);
    const unknownBody = await unknownRes.json();
    expect(unknownBody.error).toBe("Friendly fallback");
    expect(unknownBody.requestId).toBe(ctx.requestId);

    errSpy.mockRestore();
  });

  it("rethrows NEXT_PRERENDER_INTERRUPTED for Next.js static prerendering", () => {
    const ctx = createApiContext("/api/reports/summary", "GET");
    const prerenderErr = new Error("Prerender interrupted");
    prerenderErr.digest = "NEXT_PRERENDER_INTERRUPTED";
    expect(() => handleApiException(prerenderErr, ctx)).toThrow("Prerender interrupted");
  });
});
