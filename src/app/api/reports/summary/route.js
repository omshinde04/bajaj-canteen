import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Submission from "@/models/Submission";
import TeaCount from "@/models/TeaCount";
import CounterLog from "@/models/CounterLog";
import TeaDeliveryLog from "@/models/TeaDeliveryLog";
import StockAudit from "@/models/StockAudit";
import OvertimeLog from "@/models/OvertimeLog";
import GarbageLog from "@/models/GarbageLog";
import { authenticateRequest } from "@/lib/rbac";
import {
  getISTDateStr,
  getISTDayRange,
  getISTMonthRange,
  getISTYearRange,
  getISTCustomRange,
} from "@/lib/ist-date";
import { getCachedMasterDepartments, getCachedActiveChecksheets } from "@/lib/master-cache";
import { createApiContext, apiSuccess, handleApiException } from "@/lib/api-handler";
import { collectPhotoEvidence } from "@/lib/report-generator";

export async function GET(req) {
  const ctx = createApiContext("/api/reports/summary", "GET");
  try {
    const auth = await authenticateRequest(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    ctx.user = auth.user;

    await connectDB();
    const { searchParams } = new URL(req.url);

    // 1. Determine Report Period & Type
    const rawType = searchParams.get("type") || "daily";
    const reportType = rawType === "today" ? "daily" : rawType; // "daily", "monthly", "yearly", "custom"

    const todayStr = getISTDateStr();
    const currentMonthStr = todayStr.substring(0, 7);
    const currentYearStr = todayStr.substring(0, 4);

    const date = searchParams.get("date") || todayStr;
    const month = searchParams.get("month") || currentMonthStr;
    const year = searchParams.get("year") || currentYearStr;
    const startDate = searchParams.get("startDate") || todayStr;
    const endDate = searchParams.get("endDate") || todayStr;

    // Optional Filter Parameters
    const departmentFilter = searchParams.get("department") || "ALL";
    const shiftFilter = searchParams.get("shift") || "ALL";

    // 2. Build Strict IST Date Filter Queries before hitting DB
    let stringDateFilter = {};
    let dateRangeStart = null;
    let dateRangeEnd = null;
    let periodLabel = "";

    if (reportType === "monthly") {
      const mRange = getISTMonthRange(month);
      stringDateFilter = { date: { $regex: `^${mRange.monthStr}` } };
      dateRangeStart = mRange.start;
      dateRangeEnd = mRange.end;
      periodLabel = mRange.monthStr;
    } else if (reportType === "yearly") {
      const yRange = getISTYearRange(year);
      stringDateFilter = { date: { $regex: `^${yRange.yearStr}` } };
      dateRangeStart = yRange.start;
      dateRangeEnd = yRange.end;
      periodLabel = yRange.yearStr;
    } else if (reportType === "custom") {
      const cRange = getISTCustomRange(startDate, endDate);
      stringDateFilter = { date: { $gte: cRange.startDateStr, $lte: cRange.endDateStr } };
      dateRangeStart = cRange.start;
      dateRangeEnd = cRange.end;
      periodLabel = `${cRange.startDateStr} to ${cRange.endDateStr}`;
    } else {
      // Default: daily in IST (+05:30)
      const dRange = getISTDayRange(date);
      stringDateFilter = { date: dRange.dateStr };
      dateRangeStart = dRange.start;
      dateRangeEnd = dRange.end;
      periodLabel = dRange.dateStr;
    }

    const submissionQuery = {
      submissionDate: { $gte: dateRangeStart, $lte: dateRangeEnd },
    };
    if (departmentFilter !== "ALL") {
      submissionQuery.department = departmentFilter;
    }

    const teaLitersQuery = { ...stringDateFilter };
    if (departmentFilter !== "ALL") {
      teaLitersQuery.department = departmentFilter;
    }
    if (shiftFilter !== "ALL") {
      teaLitersQuery.shift = shiftFilter;
    }

    const counterQuery = { ...stringDateFilter };
    if (shiftFilter !== "ALL") {
      counterQuery.shift = shiftFilter;
    }

    const stockQuery = { ...stringDateFilter };
    const garbageQuery = { ...stringDateFilter };

    const otQuery = { ...stringDateFilter };
    if (departmentFilter !== "ALL") {
      otQuery.department = departmentFilter;
    }
    if (shiftFilter !== "ALL") {
      otQuery.shift = shiftFilter;
    }

    // 3. Execute master catalog reads + all 6 transactional module queries in 1 parallel batch
    let legacyTeaQuery = {};
    if (reportType === "monthly") {
      legacyTeaQuery.date = { $regex: `^${month}` };
    } else if (reportType === "yearly") {
      legacyTeaQuery.date = { $regex: `^${year}` };
    } else {
      legacyTeaQuery.date = date;
    }

    const isSingleDept = departmentFilter !== "ALL";
    const [
      rawDepartments,
      rawChecksheets,
      submissions,
      teaDeliveryLogs,
      counterLogs,
      stockAuditLogs,
      overtimeLogs,
      garbageLogs,
      teaRecords,
    ] = await Promise.all([
      getCachedMasterDepartments(),
      getCachedActiveChecksheets(),
      Submission.find(submissionQuery)
        .populate("checkSheet", "code title category area frequency")
        .populate("department", "name code")
        .populate("shift", "name code startTime endTime")
        .populate("submittedBy", "name employeeId")
        .sort({ createdAt: -1 })
        .lean(),
      TeaDeliveryLog.find(teaLitersQuery)
        .sort({ date: -1, shift: 1 })
        .lean(),
      isSingleDept ? Promise.resolve([]) : CounterLog.find(counterQuery).sort({ date: -1, shift: 1, mealType: 1 }).lean(),
      isSingleDept ? Promise.resolve([]) : StockAudit.find(stockQuery).sort({ date: -1, productId: 1 }).lean(),
      OvertimeLog.find(otQuery)
        .sort({ date: -1, departmentName: 1 })
        .lean(),
      isSingleDept ? Promise.resolve([]) : GarbageLog.find(garbageQuery).sort({ date: -1, createdAt: -1 }).lean(),
      isSingleDept ? Promise.resolve([]) : TeaCount.find(legacyTeaQuery).sort({ date: -1 }).lean(),
    ]);

    const checksheets = isSingleDept
      ? (rawChecksheets || []).filter((cs) => {
          const csDeptId = cs.department?._id ? String(cs.department._id) : cs.department ? String(cs.department) : "";
          return csDeptId === String(departmentFilter);
        })
      : rawChecksheets;

    const allDepartments = (rawDepartments || []).map((d) => ({
      _id: d._id,
      name: d.name,
      code: d.code,
      type: d.type,
    }));
    const totalChecksheets = checksheets.length;

    const filledCount = submissions.length;
    const pendingCount = Math.max(0, totalChecksheets - filledCount);
    const fillupPercentage = totalChecksheets > 0 ? Math.round((filledCount / totalChecksheets) * 100) : 0;

    // Count defect responses
    let totalDefectsCount = 0;
    submissions.forEach((sub) => {
      if (sub.hasDefects) totalDefectsCount += 1;
      else if (sub.responses && Array.isArray(sub.responses)) {
        const defects = sub.responses.filter((r) => r.isConforming === false);
        if (defects.length > 0) totalDefectsCount += 1;
      }
    });

    const totalDeliveredLiters = teaDeliveryLogs.reduce((acc, r) => acc + (r.deliveredLiters || 0), 0);
    const totalReturnedLiters = teaDeliveryLogs.reduce((acc, r) => acc + (r.returnedLiters || 0), 0);
    const totalConsumedLiters = teaDeliveryLogs.reduce((acc, r) => acc + (r.consumedLiters || 0), 0);
    const totalWasteLiters = teaDeliveryLogs.reduce((acc, r) => acc + (r.wasteLiters || 0), 0);
    const teaWastageRate = totalDeliveredLiters > 0 ? Math.round((totalWasteLiters / totalDeliveredLiters) * 100) : 0;

    // Group Tea Liters by Department
    const teaLitersByDepartment = {};
    teaDeliveryLogs.forEach((tl) => {
      const dName = tl.departmentName || "Other";
      if (!teaLitersByDepartment[dName]) {
        teaLitersByDepartment[dName] = { delivered: 0, returned: 0, consumed: 0, waste: 0 };
      }
      teaLitersByDepartment[dName].delivered += tl.deliveredLiters || 0;
      teaLitersByDepartment[dName].returned += tl.returnedLiters || 0;
      teaLitersByDepartment[dName].consumed += tl.consumedLiters || 0;
      teaLitersByDepartment[dName].waste += tl.wasteLiters || 0;
    });

    const totalPreparedPlates = counterLogs.reduce((acc, c) => acc + (c.totalPlates || 0), 0);
    const totalConsumedPlates = counterLogs.reduce((acc, c) => acc + (c.consumedPlates || 0), 0);
    const totalBalancePlates = counterLogs.reduce((acc, c) => acc + (c.balancePlates || 0), 0);
    const plateConsumptionRate = totalPreparedPlates > 0 ? Math.round((totalConsumedPlates / totalPreparedPlates) * 100) : 0;

    const totalStockOpening = stockAuditLogs.reduce((acc, s) => acc + (s.openingStock || 0), 0);
    const totalStockAdded = stockAuditLogs.reduce((acc, s) => acc + (s.newAddedStock || 0), 0);
    const totalStockConsumed = stockAuditLogs.reduce((acc, s) => acc + (s.totalConsumption || 0), 0);
    const totalStockClosing = stockAuditLogs.reduce((acc, s) => acc + (s.closingStock || 0), 0);

    const totalThreeHourOT = overtimeLogs.reduce((acc, o) => acc + (o.threeHourCount || 0), 0);
    const totalTwoHourOT = overtimeLogs.reduce((acc, o) => acc + (o.twoHourCount || 0), 0);
    const totalBalOT = totalThreeHourOT + totalTwoHourOT;
    const totalContractThreeHourOT = overtimeLogs.reduce(
      (acc, o) => acc + (o.contractThreeHourCount || 0),
      0
    );
    const totalContractTwoHourOT = overtimeLogs.reduce(
      (acc, o) => acc + (o.contractTwoHourCount || 0),
      0
    );
    const totalContractOT = totalContractThreeHourOT + totalContractTwoHourOT;
    const totalOvertimeCount = overtimeLogs.reduce(
      (acc, o) =>
        acc +
        (o.totalCount !== undefined
          ? o.totalCount
          : (o.threeHourCount || 0) +
            (o.twoHourCount || 0) +
            (o.contractThreeHourCount || 0) +
            (o.contractTwoHourCount || 0)),
      0
    );

    // 10. Generate Time-Series Periodic Breakdown (Day-wise for Monthly/Custom, Month-wise for Yearly)
    const periodicBreakdown = [];

    if (reportType === "yearly") {
      // 12 Months: YYYY-01 through YYYY-12
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      for (let m = 1; m <= 12; m++) {
        const mKey = `${year}-${String(m).padStart(2, "0")}`;
        const mLabel = `${monthNames[m - 1]} ${year}`;

        const mTeaLogs = teaDeliveryLogs.filter((t) => t.date && t.date.startsWith(mKey));
        const mCounterLogs = counterLogs.filter((c) => c.date && c.date.startsWith(mKey));
        const mOtLogs = overtimeLogs.filter((o) => o.date && o.date.startsWith(mKey));
        const mStockLogs = stockAuditLogs.filter((s) => s.date && s.date.startsWith(mKey));

        const mDeliveredLiters = mTeaLogs.reduce((acc, r) => acc + (r.deliveredLiters || 0), 0);
        const mWasteLiters = mTeaLogs.reduce((acc, r) => acc + (r.wasteLiters || 0), 0);
        const mConsumedLiters = mTeaLogs.reduce((acc, r) => acc + (r.consumedLiters || 0), 0);

        const mPreparedPlates = mCounterLogs.reduce((acc, c) => acc + (c.totalPlates || 0), 0);
        const mConsumedPlates = mCounterLogs.reduce((acc, c) => acc + (c.consumedPlates || 0), 0);

        const mTotalOT = mOtLogs.reduce((acc, o) => acc + (o.totalCount || 0), 0);
        const mStockUsed = mStockLogs.reduce((acc, s) => acc + (s.totalConsumption || 0), 0);

        periodicBreakdown.push({
          periodKey: mKey,
          label: mLabel,
          deliveredLiters: mDeliveredLiters,
          consumedLiters: mConsumedLiters,
          wasteLiters: mWasteLiters,
          preparedPlates: mPreparedPlates,
          consumedPlates: mConsumedPlates,
          overtimeHeadcount: mTotalOT,
          biscuitConsumed: mStockUsed,
        });
      }
    } else if (reportType === "monthly" || reportType === "custom") {
      // Aggregate by distinct dates
      const distinctDates = Array.from(
        new Set([
          ...teaDeliveryLogs.map((t) => t.date),
          ...counterLogs.map((c) => c.date),
          ...overtimeLogs.map((o) => o.date),
          ...stockAuditLogs.map((s) => s.date),
        ])
      ).filter(Boolean).sort().reverse();

      distinctDates.forEach((dKey) => {
        const dTeaLogs = teaDeliveryLogs.filter((t) => t.date === dKey);
        const dCounterLogs = counterLogs.filter((c) => c.date === dKey);
        const dOtLogs = overtimeLogs.filter((o) => o.date === dKey);
        const dStockLogs = stockAuditLogs.filter((s) => s.date === dKey);

        const dDeliveredLiters = dTeaLogs.reduce((acc, r) => acc + (r.deliveredLiters || 0), 0);
        const dWasteLiters = dTeaLogs.reduce((acc, r) => acc + (r.wasteLiters || 0), 0);
        const dConsumedLiters = dTeaLogs.reduce((acc, r) => acc + (r.consumedLiters || 0), 0);

        const dPreparedPlates = dCounterLogs.reduce((acc, c) => acc + (c.totalPlates || 0), 0);
        const dConsumedPlates = dCounterLogs.reduce((acc, c) => acc + (c.consumedPlates || 0), 0);

        const dTotalOT = dOtLogs.reduce((acc, o) => acc + (o.totalCount || 0), 0);
        const dStockUsed = dStockLogs.reduce((acc, s) => acc + (s.totalConsumption || 0), 0);

        periodicBreakdown.push({
          periodKey: dKey,
          label: dKey,
          deliveredLiters: dDeliveredLiters,
          consumedLiters: dConsumedLiters,
          wasteLiters: dWasteLiters,
          preparedPlates: dPreparedPlates,
          consumedPlates: dConsumedPlates,
          overtimeHeadcount: dTotalOT,
          biscuitConsumed: dStockUsed,
        });
      });
    }

    // 11. Legacy TeaCount (cups) aggregation (already fetched in parallel batch)
    const baseUrl = (() => {
      try {
        const u = new URL(req.url);
        const proto = req.headers.get("x-forwarded-proto") || u.protocol.replace(":", "") || "https";
        const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || u.host;
        return host ? `${proto}://${host}` : u.origin;
      } catch {
        return "";
      }
    })();

    const sanitizedSubmissions = submissions.map((s) => ({
      ...s,
      photos: (s.photos || []).filter((p) => p?.url && !/^data:image\//i.test(p.url)),
      responses: (s.responses || []).map((r) =>
        r?.photoUrl && /^data:image\//i.test(r.photoUrl) ? { ...r, photoUrl: "" } : r
      ),
    }));

    const totalFoodWasteKg = Math.round(garbageLogs.reduce((acc, g) => acc + (Number(g.foodWasteKg) || 0), 0) * 100) / 100;
    const totalDryWasteKg = Math.round(garbageLogs.reduce((acc, g) => acc + (Number(g.dryWasteKg) || 0), 0) * 100) / 100;
    const totalWetWasteKg = Math.round(garbageLogs.reduce((acc, g) => acc + (Number(g.wetWasteKg) || 0), 0) * 100) / 100;
    const totalGarbageWasteKg = Math.round((totalFoodWasteKg + totalDryWasteKg + totalWetWasteKg) * 100) / 100;

    const photoEvidence = collectPhotoEvidence({
      submissions: sanitizedSubmissions,
      counterLogs,
      teaLogs: teaDeliveryLogs,
      garbageLogs,
      periodLabel,
      baseUrl,
    });

    const totalTeaCount = teaRecords.reduce((acc, curr) => acc + (curr.count || 0), 0);

    const teaByDept = {};
    teaRecords.forEach((t) => {
      const dName = t.departmentName || "General";
      teaByDept[dName] = (teaByDept[dName] || 0) + (t.count || 0);
    });

    return apiSuccess({
      success: true,
      reportType,
      period: periodLabel,
      filters: {
        department: departmentFilter,
        shift: shiftFilter,
        date,
        month,
        year,
        startDate,
        endDate,
      },
      allDepartments,
      summary: {
        totalChecksheets,
        filledChecksheets: filledCount,
        pendingChecksheets: pendingCount,
        fillupPercentage,
        totalDefectsCount,
        totalTeaCount,
        totalDeliveredLiters,
        totalReturnedLiters,
        totalConsumedLiters,
        totalWasteLiters,
        teaWastageRate,
        totalPreparedPlates,
        totalConsumedPlates,
        totalBalancePlates,
        plateConsumptionRate,
        totalStockOpening,
        totalStockAdded,
        totalStockConsumed,
        totalStockClosing,
        totalThreeHourOT,
        totalTwoHourOT,
        totalBalOT,
        totalContractThreeHourOT,
        totalContractTwoHourOT,
        totalContractOT,
        totalOvertimeCount,
        totalFoodWasteKg,
        totalDryWasteKg,
        totalWetWasteKg,
        totalGarbageWasteKg,
        garbageEntriesCount: garbageLogs.length,
        totalPhotosCount: photoEvidence.length,
      },
      teaLitersSummary: {
        totalDeliveredLiters,
        totalReturnedLiters,
        totalConsumedLiters,
        totalWasteLiters,
        teaWastageRate,
      },
      counterSummary: {
        totalPreparedPlates,
        totalConsumedPlates,
        totalBalancePlates,
        plateConsumptionRate,
      },
      overtimeSummary: {
        totalThreeHourOT,
        totalTwoHourOT,
        totalBalOT,
        totalContractThreeHourOT,
        totalContractTwoHourOT,
        totalContractOT,
        totalOvertimeCount,
        totalFoodWasteKg,
        totalDryWasteKg,
        totalWetWasteKg,
        totalGarbageWasteKg,
        garbageEntriesCount: garbageLogs.length,
        totalPhotosCount: photoEvidence.length,
      },
      periodicBreakdown,
      teaByDepartment: teaByDept,
      teaLitersByDepartment,
      teaDeliveryLogs,
      counterLogs,
      stockAuditLogs,
      overtimeLogs,
      garbageLogs,
      submissions: sanitizedSubmissions,
      checksheets,
      teaRecords,
      photoEvidence,
    }, ctx);
  } catch (error) {
    return handleApiException(error, ctx, "Unable to load summary analytics right now.");
  }
}
