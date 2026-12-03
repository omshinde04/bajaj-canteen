import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { getRoleHomePath } from "@/lib/client-session";

function makeFakeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, ...payload })
  ).toString("base64url");
  return `${header}.${body}.sig`;
}

function makeReq(path, token) {
  const headers = token ? { cookie: `bajaj_token=${token}` } : {};
  return new NextRequest(`https://bajaj-canteen-nu.vercel.app${path}`, { headers });
}

describe("Auth Back-Button, BFCache & RBAC Isolation Guard", () => {
  it("disables browser BFCache via no-store headers on protected and login routes", () => {
    const adminToken = makeFakeJwt({ userId: "u_admin", roleCode: "SUPER_ADMIN" });
    const adminRes = middleware(makeReq("/admin/dashboard", adminToken));
    expect(adminRes.status).toBe(200);
    expect(adminRes.headers.get("cache-control")).toContain("no-store");

    const loginRes = middleware(makeReq("/login"));
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("cache-control")).toContain("no-store");
  });

  it("blocks Operator back-navigation into /admin/dashboard and redirects to operator home", () => {
    const op1Token = makeFakeJwt({ userId: "u_op1", roleCode: "OPERATOR_1" });
    const res1 = middleware(makeReq("/admin/dashboard", op1Token));
    expect(res1.status).toBe(307);
    expect(res1.headers.get("location")).toBe("https://bajaj-canteen-nu.vercel.app/operator/counters");
    expect(res1.headers.get("cache-control")).toContain("no-store");

    const otToken = makeFakeJwt({ userId: "u_ot", roleCode: "OT_SUPERVISOR" });
    const resOt = middleware(makeReq("/admin/reports", otToken));
    expect(resOt.status).toBe(307);
    expect(resOt.headers.get("location")).toBe("https://bajaj-canteen-nu.vercel.app/operator/overtime");
  });

  it("prevents authenticated user from returning to /login via Back button", () => {
    const op3Token = makeFakeJwt({ userId: "u_op3", roleCode: "OPERATOR_3" });
    const res = middleware(makeReq("/login", op3Token));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://bajaj-canteen-nu.vercel.app/operator/tea-delivery");
  });

  it("isolates operator-exclusive routes across different operator roles", () => {
    const op1Token = makeFakeJwt({ userId: "u_op1", roleCode: "OPERATOR_1" });
    const crossRes = middleware(makeReq("/operator/tea-delivery", op1Token));
    expect(crossRes.status).toBe(307);
    expect(crossRes.headers.get("location")).toBe("https://bajaj-canteen-nu.vercel.app/operator/counters");
  });

  it("maps role home paths consistently for history replacement", () => {
    expect(getRoleHomePath("SUPER_ADMIN")).toBe("/admin/dashboard");
    expect(getRoleHomePath("OPERATOR_1")).toBe("/operator/counters");
    expect(getRoleHomePath("OPERATOR_2")).toBe("/operator/checksheets");
    expect(getRoleHomePath("OPERATOR_3")).toBe("/operator/tea-delivery");
    expect(getRoleHomePath("OT_SUPERVISOR")).toBe("/operator/overtime");
    expect(getRoleHomePath("")).toBe("/login?nosplash=1");
  });

  it("clears HTTP-only bajaj_token cookie cleanly on GET /api/auth/logout?next=... to break stale session loops", async () => {
    const { GET: logoutGet } = await import("@/app/api/auth/logout/route");
    const req = new NextRequest(
      "https://bajaj-canteen-nu.vercel.app/api/auth/logout?next=%2Flogin%3Fnosplash%3D1"
    );
    const res = await logoutGet(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://bajaj-canteen-nu.vercel.app/login?nosplash=1"
    );
    const setCookie = res.headers.get("set-cookie") || "";
    expect(setCookie).toContain("bajaj_token=");
    expect(setCookie).toContain("Max-Age=0");
  });
});
