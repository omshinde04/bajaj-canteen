import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Notification from "@/models/Notification";

/**
 * META WHATSAPP WEBHOOK HANDLER
 * Supports Meta Webhook verification handshake (GET) and status callbacks (POST).
 */

// 1. Meta Webhook Verification Handshake (GET)
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("hub.mode");
    const token = searchParams.get("hub.verify_token");
    const challenge = searchParams.get("hub.challenge");

    const expectedToken =
      process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() || "bajaj_canteen_wh_verify_2026";

    if (mode === "subscribe" && token === expectedToken) {
      console.log("✓ Meta WhatsApp Webhook subscription verified successfully.");
      return new Response(challenge, { status: 200 });
    }

    console.warn("⚠️ Meta Webhook verification failed. Tokens did not match.");
    return new Response("Forbidden", { status: 403 });
  } catch (error) {
    console.error("GET /api/webhooks/whatsapp error:", error);
    return new Response("Internal Server Error", { status: 500 });
  }
}

// 2. Incoming Meta Status & Message Callbacks (POST)
export async function POST(req) {
  try {
    const body = await req.json();

    if (body.object === "whatsapp_business_account") {
      await connectDB();

      const entries = body.entry || [];
      for (const entry of entries) {
        const changes = entry.changes || [];
        for (const change of changes) {
          const value = change.value;
          if (!value) continue;

          // Process Message Status Updates (sent, delivered, read, failed)
          const statuses = value.statuses || [];
          for (const s of statuses) {
            const messageId = s.id;
            const statusString = (s.status || "").toLowerCase();

            let targetStatus = "SENT";
            let isRead = false;

            if (statusString === "delivered") {
              targetStatus = "DELIVERED";
            } else if (statusString === "read") {
              targetStatus = "DELIVERED";
              isRead = true;
            } else if (statusString === "failed") {
              targetStatus = "FAILED";
            }

            // Find matching Notification by messageId
            if (messageId) {
              const updated = await Notification.findOneAndUpdate(
                { "metadata.messageId": messageId },
                {
                  status: targetStatus,
                  ...(isRead ? { isRead: true } : {}),
                  $set: {
                    "metadata.lastStatus": statusString,
                    "metadata.statusUpdatedAt": new Date(),
                    ...(s.errors ? { "metadata.webhookErrors": s.errors } : {}),
                  },
                },
                { returnDocument: "after" }
              );

              if (updated) {
                console.log(`Updated WhatsApp delivery status for ${messageId} -> ${targetStatus}`);
              }
            }
          }
        }
      }

      // Meta requires a 200 OK fast acknowledgment
      return NextResponse.json({ status: "EVENT_RECEIVED" }, { status: 200 });
    }

    return NextResponse.json({ status: "NOT_FOUND" }, { status: 404 });
  } catch (error) {
    console.error("POST /api/webhooks/whatsapp error:", error);
    // Still return 200 so Meta doesn't continuously spam retries on transient errors
    return NextResponse.json({ status: "ERROR_HANDLED" }, { status: 200 });
  }
}
