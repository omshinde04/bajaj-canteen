import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import StockAudit from "@/models/StockAudit";
import Notification from "@/models/Notification";
import { authenticateRequest, checkModuleAuthorization } from "@/lib/rbac";
import { createAndDispatchNotification } from "@/lib/web-push";
import { getISTDateStr } from "@/lib/ist-date";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";

const PRODUCTS = [
  { id: "parle-g", name: "Parle-G" },
  { id: "good-day", name: "Good Day" },
  { id: "marie-gold", name: "Marie Gold" },
  { id: "monaco", name: "Monaco" },
  { id: "krackjack", name: "Krackjack" },
];

export async function GET(req) {
  const ctx = createApiContext("/api/stock-audit", "GET");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "biscuit-audit");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || getISTDateStr();
    const productId = searchParams.get("productId");

    // Helper: find previous date closing stock for automatic carry-over
    const getPreviousClosing = async (pId, currentDateStr) => {
      const prevEntry = await StockAudit.findOne({
        productId: pId,
        date: { $lt: currentDateStr },
      })
        .sort({ date: -1 })
        .lean();

      if (prevEntry) {
        return {
          closingStock: prevEntry.closingStock,
          date: prevEntry.date,
          hasPrevious: true,
        };
      }
      return {
        closingStock: 0,
        date: null,
        hasPrevious: false,
      };
    };

    // If fetching for a specific product's full ledger history
    if (productId && searchParams.get("history") === "true") {
      const history = await StockAudit.find({ productId }).sort({ date: 1 }).lean();
      return apiSuccess(
        {
          success: true,
          productId,
          history,
        },
        ctx
      );
    }

    const activeProd = productId || "parle-g";

    // Execute current day records, carry-over lookups for all 5 products, recent ledger, and activity in 1 parallel batch
    const [currentDayDocs, prevClosingList, recentLedger, recentActivity] = await Promise.all([
      StockAudit.find({ date }).lean(),
      Promise.all(PRODUCTS.map((p) => getPreviousClosing(p.id, date))),
      StockAudit.find({ productId: activeProd }).sort({ date: 1 }).limit(30).lean(),
      Notification.find({ link: "/operator/biscuit-audit" })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    const currentDayMap = new Map(currentDayDocs.map((d) => [d.productId, d]));
    const prevInfoMap = new Map();
    const entries = PRODUCTS.map((prod, idx) => {
      const prevInfo = prevClosingList[idx];
      prevInfoMap.set(prod.id, prevInfo);
      const item = currentDayMap.get(prod.id);

      if (!item) {
        return {
          date,
          productId: prod.id,
          productName: prod.name,
          openingStock: prevInfo.closingStock,
          newAddedStock: 0,
          shift1Consumption: 0,
          shift2Consumption: 0,
          totalConsumption: 0,
          closingStock: prevInfo.closingStock,
          isDraft: true,
          previousClosingStock: prevInfo.closingStock,
          previousDate: prevInfo.date,
          hasPrevious: prevInfo.hasPrevious,
        };
      }

      return {
        ...item,
        previousClosingStock: prevInfo.closingStock,
        previousDate: prevInfo.date,
        hasPrevious: prevInfo.hasPrevious,
      };
    });

    const activePrevInfo =
      prevInfoMap.get(activeProd) || (await getPreviousClosing(activeProd, date));

    return apiSuccess(
      {
        success: true,
        date,
        products: PRODUCTS,
        activeProduct: activeProd,
        record: entries.find((e) => e.productId === activeProd) || null,
        previousInfo: activePrevInfo,
        currentDayAudit: entries,
        recentLedger,
        recentActivity,
      },
      ctx
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load biscuit inventory ledger.");
  }
}

export async function POST(req) {
  const ctx = createApiContext("/api/stock-audit", "POST");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const denied = checkModuleAuthorization(auth.user, "biscuit-audit");
    if (denied) return denied;
    ctx.user = auth.user;

    await connectDB();
    const body = await req.json();

    const {
      date,
      productId,
      openingStock,
      newAddedStock,
      deliveries,
      shift1Consumption,
      shift2Consumption,
      notes,
      loggedBy,
    } = body;

    if (!date || !productId) {
      return NextResponse.json(
        { error: "Date and Product ID are required" },
        { status: 400 }
      );
    }

    const todayStr = getISTDateStr();
    if (date > todayStr) {
      return NextResponse.json(
        { error: `Cannot record stock audit for future date (${date}). Maximum allowable date is today (${todayStr}).` },
        { status: 400 }
      );
    }

    const prodMeta = PRODUCTS.find((p) => p.id === productId);
    const productName = prodMeta ? prodMeta.name : productId;

    // Operator can explicitly set opening stock; otherwise fallback to previous day closing
    let opening = Number(openingStock);
    if (isNaN(opening)) {
      const prev = await StockAudit.findOne({
        productId,
        date: { $lt: date },
      })
        .sort({ date: -1 })
        .lean();
      opening = prev ? prev.closingStock : 0;
    }

    // Calculate added stock from deliveries batches if provided, else use newAddedStock
    let added = 0;
    let deliveryList = [];
    if (Array.isArray(deliveries) && deliveries.length > 0) {
      deliveryList = deliveries;
      added = deliveries.reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);
    } else {
      added = Number(newAddedStock) || 0;
    }

    const s1 = Number(shift1Consumption) || 0;
    const s2 = Number(shift2Consumption) || 0;
    const totalConsumed = s1 + s2;
    const closing = opening + added - totalConsumed;

    const auditEntry = await StockAudit.findOneAndUpdate(
      { date, productId },
      {
        date,
        productId,
        productName,
        openingStock: opening,
        newAddedStock: added,
        deliveries: deliveryList,
        shift1Consumption: s1,
        shift2Consumption: s2,
        totalConsumption: totalConsumed,
        closingStock: closing,
        loggedBy: loggedBy || "Operator 2",
        notes: notes || "",
      },
      { upsert: true, returnDocument: "after" }
    );

    // Auto-cascade closing stock forward to all subsequent future dates in a single bulkWrite
    try {
      let currentClosing = closing;
      const futureEntries = await StockAudit.find({
        productId,
        date: { $gt: date },
      })
        .sort({ date: 1 })
        .select("_id newAddedStock totalConsumption")
        .lean();

      if (futureEntries.length > 0) {
        const bulkOps = futureEntries.map((future) => {
          const nextOpening = currentClosing;
          const nextClosing =
            nextOpening + (future.newAddedStock || 0) - (future.totalConsumption || 0);
          currentClosing = nextClosing;
          return {
            updateOne: {
              filter: { _id: future._id },
              update: { $set: { openingStock: nextOpening, closingStock: nextClosing } },
            },
          };
        });
        await StockAudit.bulkWrite(bulkOps);
      }
    } catch (cascadeErr) {
      console.warn("Future stock audit cascade warning:", cascadeErr.message);
    }

    // Auto-dispatch two-way in-app + Web Push notification so Operator 1 and Operator 2 stay synchronized
    try {
      const isOp1 = loggedBy?.includes("1") || loggedBy?.toLowerCase().includes("op1");
      const recipient = isOp1 ? "Operator 2 & Admin" : "Operator 1 & Admin";
      const sender = loggedBy || "Canteen Operator";
      const targetRoles = isOp1
        ? ["OPERATOR_2", "ADMIN", "SUPER_ADMIN"]
        : ["OPERATOR_1", "ADMIN", "SUPER_ADMIN"];

      await createAndDispatchNotification({
        title: `Shared Biscuit Update: ${productName}`,
        message: `${sender} updated stock on ${date}: Added +${added}, Consumed ${totalConsumed} (S1: ${s1}, S2: ${s2}), Closing Balance: ${closing} pkts.`,
        channel: "NORMAL",
        direction: "INCOMING",
        sender,
        recipient,
        priority: closing < 100 ? "HIGH" : "NORMAL",
        status: "RECEIVED",
        isRead: false,
        link: "/operator/biscuit-audit",
        targetRoles,
        tag: `stock-${productId}-${date}`,
      });
    } catch (notifErr) {
      console.warn("Failed to create notification for stock audit:", notifErr.message);
    }

    return apiSuccess(
      {
        success: true,
        message: `Stock audit for ${productName} saved successfully`,
        entry: auditEntry,
        audit: auditEntry,
      },
      ctx
    );
  } catch (error) {
    return handleApiException(error, ctx, "Unable to save biscuit stock entry right now.");
  }
}
