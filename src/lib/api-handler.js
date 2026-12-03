import { NextResponse } from "next/server";

const SLOW_API_THRESHOLD_MS = 800;

function generateRequestId() {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function getISTTimestamp() {
  try {
    return new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour12: false,
    });
  } catch {
    return new Date().toISOString();
  }
}

/**
 * Creates a lightweight per-request telemetry context for timing and error tracing.
 */
export function createApiContext(route, method = "GET", user = null) {
  return {
    route,
    method: String(method || "GET").toUpperCase(),
    requestId: generateRequestId(),
    startedAt: Date.now(),
    user,
  };
}

/**
 * Builds a JSON success response with performance telemetry headers and slow-query warnings.
 */
export function apiSuccess(payload, ctx, init = {}) {
  const durationMs = ctx?.startedAt ? Date.now() - ctx.startedAt : 0;
  if (durationMs >= SLOW_API_THRESHOLD_MS) {
    console.warn(
      JSON.stringify({
        level: "WARN",
        event: "API_SLOW_RESPONSE",
        timestampIST: getISTTimestamp(),
        requestId: ctx?.requestId,
        route: ctx?.route,
        method: ctx?.method,
        durationMs,
      })
    );
  }

  const headers = new Headers(init.headers || {});
  if (ctx?.requestId) headers.set("X-Request-Id", ctx.requestId);
  if (ctx?.startedAt) headers.set("X-Response-Time", `${durationMs}ms`);

  return NextResponse.json(payload, {
    status: init.status || 200,
    headers,
  });
}

/**
 * Maps internal Mongoose / runtime errors into calm, non-disruptive user responses
 * while logging full technical diagnostics on the server console keyed by requestId.
 */
export function handleApiException(error, ctx = {}, fallbackMessage = "Something went wrong. Please try again.") {
  if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") {
    throw error;
  }

  const durationMs = ctx?.startedAt ? Date.now() - ctx.startedAt : 0;
  const requestId = ctx?.requestId || generateRequestId();
  const route = ctx?.route || "unknown";
  const method = ctx?.method || "UNKNOWN";

  let status = 500;
  let userMessage = fallbackMessage;

  if (error?.name === "SyntaxError" && error?.message?.includes("JSON")) {
    status = 400;
    userMessage = "Invalid request format. Please refresh and try again.";
  } else if (error?.name === "ValidationError") {
    status = 400;
    const firstField = Object.values(error.errors || {})[0];
    userMessage = firstField?.message || "Please check all required input fields.";
  } else if (error?.name === "CastError") {
    status = 400;
    userMessage = "Invalid record identifier provided.";
  } else if (error?.code === 11000) {
    status = 409;
    userMessage = "A matching record already exists.";
  } else if (
    error?.name === "MongoNetworkError" ||
    error?.name === "MongoServerSelectionError" ||
    error?.message?.includes("ECONNREFUSED") ||
    error?.message?.includes("timed out")
  ) {
    status = 503;
    userMessage = "Database temporarily busy. Your data is safe—please retry in a moment.";
  }

  console.error(
    JSON.stringify({
      level: "ERROR",
      event: "API_EXCEPTION",
      timestampIST: getISTTimestamp(),
      requestId,
      route,
      method,
      status,
      durationMs,
      user: ctx?.user
        ? {
            id: String(ctx.user._id || ctx.user.id || ""),
            email: ctx.user.email || "",
            role: ctx.user.role?.code || "",
          }
        : null,
      errorName: error?.name || "Error",
      errorCode: error?.code || null,
      errorMessage: error?.message || String(error),
      stack: error?.stack ? error.stack.split("\n").slice(0, 6).join(" | ") : null,
    })
  );

  return NextResponse.json(
    {
      success: false,
      error: userMessage,
      requestId,
    },
    {
      status,
      headers: {
        "X-Request-Id": requestId,
        "X-Response-Time": `${durationMs}ms`,
      },
    }
  );
}
