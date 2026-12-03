import { connectDB } from "@/lib/db";
import cache from "@/lib/cache";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

export async function GET() {
  const ctx = createApiContext("/api/health", "GET");
  try {
    const conn = await connectDB();
    const isDbConnected = conn.connection.readyState === 1;
    const cacheTelemetry = cache.health();

    return apiSuccess({
      status: "operational",
      system: "Bajaj Plant II Canteen Operations Portal",
      timestamp: new Date().toISOString(),
      database: {
        status: isDbConnected ? "connected" : "connecting",
        name: conn.connection.name,
        host: conn.connection.host,
      },
      cache: cacheTelemetry,
      environment: process.env.NODE_ENV || "development",
      version: "2.0.0",
    }, ctx);
  } catch (error) {
    return handleApiException(error, ctx, "System health check degraded.");
  }
}
