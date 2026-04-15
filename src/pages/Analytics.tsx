import React, { useState, useEffect, useMemo } from "react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell, LineChart, Line 
} from "recharts";
import { 
  TrendingUp, TrendingDown, Award, AlertTriangle, Download, Upload, Filter, 
  ChevronRight, ChevronDown, Search, Calendar, User, Car, CheckCircle, Clock 
} from "lucide-react";
import { useAppContext } from "../lib/context";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { safeFormatDate } from "../lib/utils";

const COLORS = ["#2563eb", "#7c3aed", "#db2777", "#ea580c", "#16a34a", "#0891b2"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June", 
  "July", "August", "September", "October", "November", "December"
];

const WORKFLOW_STAGES = [
  "DMS Booking Entry",
  "Payment Verification",
  "Finance Login",
  "Bank Processing",
  "Disposed",
  "Invoice Generation",
  "Maruti Suzuki Rewards",
  "Insurance Punching",
  "Warranty Punching",
  "Tally Invoice",
  "RTO Registration",
  "Delivery Process",
  "PSF",
  "Completed"
];

const STAGE_GROUPS = {
  "Finance Pending": ["Finance Login", "Bank Processing"],
  "Insurance Pending": ["Insurance Punching"],
  "RTO Pending": ["RTO Registration"],
  "Delivery Pending": ["Delivery Process"],
  "PSF Pending": ["PSF"],
  "Completed": ["Completed", "PSF Completed"]
};

const parseDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return null;
  let s = String(dateStr).trim();
  if (s === '') return null;
  
  // If it's already an ISO string or contains time, try parsing directly first
  if (s.includes('T') || s.includes(':')) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d;
  }
  
  const parts = s.split(/[-/ ]/);
  if (parts.length === 3) {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthIndex = monthNames.findIndex(m => m.toLowerCase() === parts[1].toLowerCase());
    
    if (monthIndex !== -1) {
       let year = parts[2];
       if (year.length === 2) year = `20${year}`;
       s = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${parts[0].padStart(2, '0')}T00:00:00.000Z`;
    } else if (parts[0].length === 4) {
       s = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}T00:00:00.000Z`;
    } else if (parseInt(parts[0]) > 12) {
       let year = parts[2];
       if (year.length === 2) year = `20${year}`;
       s = `${year}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T00:00:00.000Z`;
    } else if (parseInt(parts[1]) > 12) {
       let year = parts[2];
       if (year.length === 2) year = `20${year}`;
       s = `${year}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}T00:00:00.000Z`;
    } else {
       // Default to DD-MM-YYYY if ambiguous
       let year = parts[2];
       if (year.length === 2) year = `20${year}`;
       s = `${year}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T00:00:00.000Z`;
    }
  }
  
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d;
  return null;
};

const getDurationBetweenDates = (startStr: string | null | undefined, endStr: string | null | undefined) => {
  if (!startStr || !endStr) return "N/A";
  
  const startDate = parseDate(startStr);
  const endDate = parseDate(endStr);
  
  if (!startDate || !endDate) return "N/A";
  
  const start = startDate.getTime();
  const end = endDate.getTime();
  
  const diffMs = end - start;
  if (diffMs < 0) return "N/A";
  
  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

const getDurationBetweenLogs = (logs: any[], startStage: string, endStage: string) => {
  const startLog = logs.find(l => l.stage === startStage);
  const endLog = logs.find(l => l.stage === endStage);
  
  if (!startLog || !endLog) return "N/A";
  
  const start = new Date(startLog.updatedAt || startLog.updatedat).getTime();
  const end = new Date(endLog.updatedAt || endLog.updatedat).getTime();
  
  const diffMs = end - start;
  if (diffMs < 0) return "N/A";
  
  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

const calculateTAT = (bookingDateStr: string | null | undefined, retailDateStr: string | null | undefined, status: string) => {
  const bDate = parseDate(bookingDateStr);
  const rDate = parseDate(retailDateStr);
  
  if (!bDate || !rDate) {
    if (status !== "Completed" && status !== "PSF Completed") {
      return { status: "Pending", days: null, hours: null, text: "Incomplete", rating: "N/A" };
    }
    return { status: "Pending", days: null, hours: null, text: !bDate ? "Invalid Booking Date" : "Missing Retail Date", rating: "N/A" };
  }
  
  const diffMs = rDate.getTime() - bDate.getTime();
  if (diffMs < 0) {
    return { status: "Pending", days: 0, hours: 0, text: "Invalid (Retail before Booking)", rating: "N/A" };
  }
  
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  
  let rating = "Delay";
  if (days <= 3) rating = "Excellent";
  else if (days <= 6) rating = "Good";
  
  return {
    status: "Completed",
    days,
    hours,
    text: `${days} Days ${hours} Hours`,
    rating
  };
};

export default function Analytics() {
  const { currentUser, bookings } = useAppContext();
  const [analyticsData, setAnalyticsData] = useState<{ currentData: any[], historicalData: any[] }>({ currentData: [], historicalData: [] });
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState<{code: string}[]>([]);
  const [filters, setFilters] = useState(() => {
    const savedMonth = localStorage.getItem("analytics_month");
    const savedYear = localStorage.getItem("analytics_year");
    const savedBranch = localStorage.getItem("analytics_branch");
    return {
      month: savedMonth ? parseInt(savedMonth) : new Date().getMonth() + 1,
      year: savedYear ? parseInt(savedYear) : new Date().getFullYear(),
      branchCode: savedBranch || (currentUser?.role === "Admin" ? "ALL" : currentUser?.branch?.code || ""),
      tlName: "",
      dseName: "",
      model: ""
    };
  });

  useEffect(() => {
    if (currentUser?.role === "Admin") {
      fetch("/api/locations", {
        headers: {
          "x-user-role": currentUser?.role || "",
          "x-user-email": currentUser?.email || ""
        }
      })
        .then(res => res.json())
        .then(data => setLocations(data))
        .catch(err => console.error("Failed to fetch locations", err));
    }
  }, [currentUser]);

  const [selectedEntity, setSelectedEntity] = useState<{ type: "TL" | "DSE", name: string } | null>(null);

  const drillDownData = useMemo(() => {
    if (!selectedEntity) return [];
    const { currentData } = analyticsData;
    return currentData.filter(b => {
      if (selectedEntity.type === "TL") return (b.tlName || b.teamLeadName || "Unknown") === selectedEntity.name;
      return (b.dseName || b.salesExec || "Unknown") === selectedEntity.name;
    });
  }, [selectedEntity, analyticsData]);

  useEffect(() => {
    localStorage.setItem("analytics_month", filters.month.toString());
    localStorage.setItem("analytics_year", filters.year.toString());
    localStorage.setItem("analytics_branch", filters.branchCode);
    fetchAnalytics();
  }, [filters]);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        month: filters.month.toString(),
        year: filters.year.toString(),
        branchCode: filters.branchCode,
        tlName: filters.tlName,
        dseName: filters.dseName,
        model: filters.model
      });
      const response = await fetch(`/api/analytics?${queryParams}`, {
        headers: {
          "x-user-role": currentUser?.role || "",
          "x-user-email": currentUser?.email || ""
        }
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Failed to fetch analytics: ${response.statusText}`);
      }

      const data = await response.json();
      if (data.currentData && data.historicalData) {
        setAnalyticsData(data);
      } else {
        console.error("Invalid analytics data received:", data);
        setAnalyticsData({ currentData: [], historicalData: [] });
      }
    } catch (e: any) {
      console.error("Failed to fetch analytics", e);
      alert(e.message || "Failed to fetch analytics data");
      setAnalyticsData({ currentData: [], historicalData: [] });
    } finally {
      setLoading(false);
    }
  };

  const handleHistoricalUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: "binary" });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws);

      try {
        const response = await fetch("/api/historical-bookings", {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "x-user-role": currentUser?.role || "",
            "x-user-email": currentUser?.email || ""
          },
          body: JSON.stringify(data)
        });
        if (response.ok) {
          alert("Historical data uploaded successfully");
          fetchAnalytics();
        } else {
          const errorData = await response.json().catch(() => ({}));
          alert(errorData.message || "Failed to upload historical data");
        }
      } catch (err: any) {
        console.error(err);
        alert(err.message || "Error uploading historical data");
      }
    };
    reader.readAsBinaryString(file);
  };

  const performanceMetrics = useMemo(() => {
    const { currentData } = analyticsData;
    
    const tlMap: Record<string, any> = {};
    const dseMap: Record<string, any> = {};

    currentData.forEach(b => {
      const tl = b.tlName || b.teamLeadName || "Unknown";
      const dse = b.dseName || b.salesExec || "Unknown";

      if (!tlMap[tl]) tlMap[tl] = { name: tl, total: 0, completed: 0, pending: 0, retailCompleted: 0, totalTatDays: 0, tatCount: 0 };
      if (!dseMap[dse]) dseMap[dse] = { name: dse, total: 0, completed: 0, pending: 0, retailCompleted: 0, totalTatDays: 0, tatCount: 0 };

      tlMap[tl].total++;
      dseMap[dse].total++;

      if (b.status === "Completed" || b.status === "PSF Completed") {
        tlMap[tl].completed++;
        dseMap[dse].completed++;
        tlMap[tl].retailCompleted++;
        dseMap[dse].retailCompleted++;
        
        if (b.tatDays !== undefined && b.tatDays !== null) {
          tlMap[tl].totalTatDays += b.tatDays;
          tlMap[tl].tatCount++;
          dseMap[dse].totalTatDays += b.tatDays;
          dseMap[dse].tatCount++;
        } else {
          // Fallback to retail date if tatDays is missing
          const tat = calculateTAT(b.bookingDate, b.retailDate, b.status);
          if (tat.days !== null) {
            tlMap[tl].totalTatDays += tat.days;
            tlMap[tl].tatCount++;
            dseMap[dse].totalTatDays += tat.days;
            dseMap[dse].tatCount++;
          }
        }
      } else {
        tlMap[tl].pending++;
        dseMap[dse].pending++;
      }
    });

    const maxTlCompleted = Math.max(...Object.values(tlMap).map(i => i.completed), 1);
    const maxTlTotal = Math.max(...Object.values(tlMap).map(i => i.total), 1);
    const maxDseCompleted = Math.max(...Object.values(dseMap).map(i => i.completed), 1);
    const maxDseTotal = Math.max(...Object.values(dseMap).map(i => i.total), 1);

    const tlList = Object.values(tlMap).map(item => {
      const compScore = (item.completed / maxTlCompleted) * 100;
      const totalScore = (item.total / maxTlTotal) * 100;
      const performanceIndex = (compScore * 0.6) + (totalScore * 0.4);
      const avgTat = item.tatCount > 0 ? item.totalTatDays / item.tatCount : 999; // 999 for no completed
      
      return {
        ...item,
        score: Math.round(performanceIndex),
        conversion: item.total > 0 ? (item.completed / item.total) * 100 : 0,
        avgTat: avgTat === 999 ? "N/A" : avgTat.toFixed(1),
        avgTatRaw: avgTat
      };
    }).sort((a, b) => b.completed - a.completed || a.avgTatRaw - b.avgTatRaw || b.total - a.total);

    const dseList = Object.values(dseMap).map(item => {
      const compScore = (item.completed / maxDseCompleted) * 100;
      const totalScore = (item.total / maxDseTotal) * 100;
      const performanceIndex = (compScore * 0.6) + (totalScore * 0.4);
      const avgTat = item.tatCount > 0 ? item.totalTatDays / item.tatCount : 999;

      return {
        ...item,
        score: Math.round(performanceIndex),
        conversion: item.total > 0 ? (item.completed / item.total) * 100 : 0,
        avgTat: avgTat === 999 ? "N/A" : avgTat.toFixed(1),
        avgTatRaw: avgTat
      };
    }).sort((a, b) => b.completed - a.completed || a.avgTatRaw - b.avgTatRaw || b.total - a.total);

    return { tlList, dseList };
  }, [analyticsData]);

  const stageDistribution = useMemo(() => {
    const { currentData } = analyticsData;
    const counts: Record<string, number> = {
      "Finance Pending": 0,
      "Insurance Pending": 0,
      "RTO Pending": 0,
      "Delivery Pending": 0,
      "PSF Pending": 0,
      "Completed": 0
    };

    currentData.forEach(b => {
      for (const [group, stages] of Object.entries(STAGE_GROUPS)) {
        if (stages.includes(b.status)) {
          counts[group]++;
          break;
        }
      }
    });

    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [analyticsData]);

  const yoyComparison = useMemo(() => {
    const { currentData, historicalData } = analyticsData;
    
    const currentMetrics = {
      total: currentData.length,
      completed: currentData.filter(b => b.status === "Completed" || b.status === "PSF Completed").length,
      conversion: currentData.length > 0 ? (currentData.filter(b => b.status === "Completed" || b.status === "PSF Completed").length / currentData.length) * 100 : 0
    };

    const historicalMetrics = {
      total: historicalData.length,
      completed: historicalData.filter(b => b.status === "Completed" || b.status === "PSF Completed").length,
      conversion: historicalData.length > 0 ? (historicalData.filter(b => b.status === "Completed" || b.status === "PSF Completed").length / historicalData.length) * 100 : 0
    };

    const growth = {
      total: historicalMetrics.total > 0 ? ((currentMetrics.total - historicalMetrics.total) / historicalMetrics.total) * 100 : 0,
      completed: historicalMetrics.completed > 0 ? ((currentMetrics.completed - historicalMetrics.completed) / historicalMetrics.completed) * 100 : 0,
      conversion: currentMetrics.conversion - historicalMetrics.conversion
    };

    return { currentMetrics, historicalMetrics, growth };
  }, [analyticsData]);

  const tatMetrics = useMemo(() => {
    const { currentData } = analyticsData;
    const completedTATs = currentData
      .map(b => calculateTAT(b.bookingDate, b.retailDate, b.status))
      .filter(t => t.status === "Completed" && t.days !== null);
      
    const completedCount = completedTATs.length;
    const pendingCount = currentData.length - completedCount;
    
    if (completedCount === 0) return { avg: 0, min: 0, max: 0, completedCount, pendingCount };
    
    const totalDays = completedTATs.reduce((sum, t) => sum + (t.days || 0), 0);
    const avg = (totalDays / completedCount).toFixed(1);
    const min = Math.min(...completedTATs.map(t => t.days || 0));
    const max = Math.max(...completedTATs.map(t => t.days || 0));
    
    return { avg, min, max, completedCount, pendingCount };
  }, [analyticsData]);

  const exportToExcel = () => {
    const { tlList, dseList } = performanceMetrics;
    const wb = XLSX.utils.book_new();
    
    // Master Report Sheet
    const masterReportData = analyticsData.currentData.map(b => {
      const tat = calculateTAT(b.bookingDate, b.retailDate, b.status);
      const fullBooking = bookings.find(bk => bk.id === b.id);
      const logs = fullBooking?.logs || [];
      
      const getLogTime = (stage: string) => {
        const log = logs.find(l => l.stage === stage);
        return log ? format(new Date(log.updatedAt || log.updatedat), 'dd-MM-yyyy HH:mm:ss') : 'N/A';
      };
      
      const deliveryLog = logs.find(l => l.stage === "Delivery Process");
      const deliveryDate = deliveryLog ? (deliveryLog.updatedAt || deliveryLog.updatedat) : null;
      
      return {
        "Booking Number": b.tlBookingNumber || b.orderNum,
        "Team Lead": b.tlName,
        "DSE": b.dseName,
        "Model": b.vehicleModel,
        "Chassis": b.vehicleChassis || b.vehiclechassis || fullBooking?.vehicle?.chassis || 'N/A',
        "Engine No": b.vehicleEngineNo || b.vehicleengineno || fullBooking?.vehicle?.engineNo || 'N/A',
        "VIN": b.vehicleVin || b.vehiclevin || fullBooking?.vehicle?.vin || 'N/A',
        "Invoice No": b.invoiceNumber || b.invoicenumber || fullBooking?.invoiceNumber || 'N/A',
        "Booking Date": b.bookingDate ? format(new Date(b.bookingDate), 'dd-MM-yyyy') : 'N/A',
        "Retail Date": b.retailDate ? format(new Date(b.retailDate), 'dd-MM-yyyy') : 'N/A',
        "Delivery Date": deliveryDate ? format(new Date(deliveryDate), 'dd-MM-yyyy') : 'N/A',
        "Current Status": b.status,
        "Booking to Retail TAT": getDurationBetweenDates(b.bookingDate, b.retailDate),
        "Booking to Delivery TAT": getDurationBetweenDates(b.bookingDate, deliveryDate),
        "Booking to PSF TAT": getDurationBetweenLogs(logs, "DMS Booking Entry", "PSF") || getDurationBetweenLogs(logs, "DMS Booking Entry", "PSF Completed") || 'N/A',
        "DMS Booking Time": getLogTime("DMS Booking Entry"),
        "Cashier Time": getLogTime("Payment Verification"),
        "DMS to Cashier Duration": getDurationBetweenLogs(logs, "DMS Booking Entry", "Payment Verification"),
        "Finance Time": getLogTime("Finance Login"),
        "Cashier to Finance Duration": getDurationBetweenLogs(logs, "Payment Verification", "Finance Login"),
        "Bank Time": getLogTime("Bank Processing"),
        "Finance to Bank Duration": getDurationBetweenLogs(logs, "Finance Login", "Bank Processing"),
        "Invoice Time": getLogTime("Invoice Generation"),
        "Bank to Invoice Duration": getDurationBetweenLogs(logs, "Bank Processing", "Invoice Generation"),
        "Insurance Time": getLogTime("Insurance Punching"),
        "Invoice to Insurance Duration": getDurationBetweenLogs(logs, "Invoice Generation", "Insurance Punching"),
        "RTO Time": getLogTime("RTO Registration"),
        "Insurance to RTO Duration": getDurationBetweenLogs(logs, "Insurance Punching", "RTO Registration"),
        "Delivery Time": getLogTime("Delivery Process"),
        "RTO to Delivery Duration": getDurationBetweenLogs(logs, "RTO Registration", "Delivery Process"),
        "PSF Time": getLogTime("PSF"),
        "Delivery to PSF Duration": getDurationBetweenLogs(logs, "Delivery Process", "PSF"),
        "Completed Time": getLogTime("Completed"),
        "PSF to Completed Duration": getDurationBetweenLogs(logs, "PSF", "Completed"),
        "TAT Status": tat.status,
        "Total Days": tat.days !== null ? tat.days : 'N/A',
        "Total Duration (DMS to PSF Completed)": getDurationBetweenLogs(logs, "DMS Booking Entry", "Completed") || getDurationBetweenLogs(logs, "DMS Booking Entry", "PSF Completed") || getDurationBetweenLogs(logs, "DMS Booking Entry", "PSF") || 'N/A',
        "Performance Rating": tat.rating
      };
    });
    const masterWs = XLSX.utils.json_to_sheet(masterReportData);
    XLSX.utils.book_append_sheet(wb, masterWs, "Master Report");

    const tlWs = XLSX.utils.json_to_sheet(tlList.map((item, index) => ({
      Rank: index + 1,
      "Team Lead": item.name,
      Total: item.total,
      Completed: item.completed,
      Pending: item.pending,
      "Conversion %": item.conversion.toFixed(1),
      "Avg TAT (Days)": item.avgTat
    })));
    XLSX.utils.book_append_sheet(wb, tlWs, "TL Performance");

    const dseWs = XLSX.utils.json_to_sheet(dseList.map((item, index) => ({
      Rank: index + 1,
      "DSE": item.name,
      Total: item.total,
      Completed: item.completed,
      Pending: item.pending,
      "Conversion %": item.conversion.toFixed(1),
      "Avg TAT (Days)": item.avgTat
    })));
    XLSX.utils.book_append_sheet(wb, dseWs, "DSE Performance");

    XLSX.writeFile(wb, `Performance_Report_${MONTHS[filters.month - 1]}_${filters.year}.xlsx`);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    const { tlList, dseList } = performanceMetrics;

    doc.setFontSize(18);
    doc.text(`Performance Report - ${MONTHS[filters.month - 1]} ${filters.year}`, 14, 22);

    doc.setFontSize(14);
    doc.text("Team Lead Performance", 14, 35);
    autoTable(doc, {
      startY: 40,
      head: [["Rank", "Team Lead", "Total", "Completed", "Pending", "Conversion %", "Avg TAT"]],
      body: tlList.map((item, index) => [
        index + 1,
        item.name,
        item.total,
        item.completed,
        item.pending,
        `${item.conversion.toFixed(1)}%`,
        item.avgTat
      ]),
    });

    const finalY = (doc as any).lastAutoTable.finalY;
    doc.text("DSE Performance", 14, finalY + 15);
    autoTable(doc, {
      startY: finalY + 20,
      head: [["Rank", "DSE", "Total", "Completed", "Pending", "Conversion %", "Avg TAT"]],
      body: dseList.map((item, index) => [
        index + 1,
        item.name,
        item.total,
        item.completed,
        item.pending,
        `${item.conversion.toFixed(1)}%`,
        item.avgTat
      ]),
    });

    doc.save(`Performance_Report_${MONTHS[filters.month - 1]}_${filters.year}.pdf`);
  };

  const topTL = performanceMetrics.tlList[0];
  const lowTL = performanceMetrics.tlList[performanceMetrics.tlList.length - 1];
  const topDSE = performanceMetrics.dseList[0];
  const lowDSE = performanceMetrics.dseList[performanceMetrics.dseList.length - 1];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Performance Analytics</h2>
          <p className="text-slate-600 text-sm">Monitor TL and DSE performance metrics and YoY trends</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          {currentUser?.role === "Admin" && (
            <div className="flex items-center gap-2 bg-slate-50 p-1 rounded-lg border border-slate-200">
              <select 
                value={filters.branchCode}
                onChange={(e) => setFilters({ ...filters, branchCode: e.target.value })}
                className="bg-transparent text-sm font-medium px-2 py-1 focus:outline-none"
              >
                <option value="ALL">All Branches</option>
                {locations.map(loc => (
                  <option key={loc.code} value={loc.code}>{loc.code}</option>
                ))}
              </select>
            </div>
          )}
          <div className="flex items-center gap-2 bg-slate-50 p-1 rounded-lg border border-slate-200">
            <select 
              value={filters.month}
              onChange={(e) => setFilters({ ...filters, month: parseInt(e.target.value) })}
              className="bg-transparent text-sm font-medium px-2 py-1 focus:outline-none"
            >
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
            <select 
              value={filters.year}
              onChange={(e) => setFilters({ ...filters, year: parseInt(e.target.value) })}
              className="bg-transparent text-sm font-medium px-2 py-1 focus:outline-none border-l border-slate-200"
            >
              {[2024, 2025, 2026].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={exportToExcel}
              className="flex items-center gap-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors"
            >
              <Download className="h-4 w-4" />
              Excel
            </button>
            <button 
              onClick={exportToPDF}
              className="flex items-center gap-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors"
            >
              <Download className="h-4 w-4" />
              PDF
            </button>
            {currentUser?.role === "Admin" && (
              <label className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer">
                <Upload className="h-4 w-4" />
                Historical
                <input type="file" className="hidden" accept=".xlsx,.xls,.csv" onChange={handleHistoricalUpload} />
              </label>
            )}
          </div>
        </div>
      </div>

      {/* TAT Metrics */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5 text-indigo-600" />
          Turn Around Time (TAT) Metrics
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
            <p className="text-sm text-slate-600 font-medium mb-1">Average TAT</p>
            <p className="text-2xl font-bold text-slate-900">{tatMetrics.avg} <span className="text-sm font-normal text-slate-600">Days</span></p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
            <p className="text-sm text-slate-600 font-medium mb-1">Fastest TAT</p>
            <p className="text-2xl font-bold text-green-600">{tatMetrics.min} <span className="text-sm font-normal text-slate-600">Days</span></p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
            <p className="text-sm text-slate-600 font-medium mb-1">Slowest TAT</p>
            <p className="text-2xl font-bold text-red-600">{tatMetrics.max} <span className="text-sm font-normal text-slate-600">Days</span></p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
            <p className="text-sm text-slate-600 font-medium mb-1">Completed</p>
            <p className="text-2xl font-bold text-blue-600">{tatMetrics.completedCount}</p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
            <p className="text-sm text-slate-600 font-medium mb-1">Pending</p>
            <p className="text-2xl font-bold text-amber-600">{tatMetrics.pendingCount}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Car className="h-6 w-6" />
            </div>
          </div>
          <p className="text-slate-600 text-sm font-medium uppercase tracking-wider">Total Bookings</p>
          <h3 className="text-3xl font-bold text-slate-900 mt-1">{analyticsData.currentData.length}</h3>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <CheckCircle className="h-6 w-6" />
            </div>
          </div>
          <p className="text-slate-600 text-sm font-medium uppercase tracking-wider">Completed Deliveries</p>
          <h3 className="text-3xl font-bold text-slate-900 mt-1">{analyticsData.currentData.filter(b => b.status === "Completed" || b.status === "PSF Completed").length}</h3>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Clock className="h-6 w-6" />
            </div>
          </div>
          <p className="text-slate-600 text-sm font-medium uppercase tracking-wider">Pending Records</p>
          <h3 className="text-3xl font-bold text-slate-900 mt-1">{analyticsData.currentData.length - analyticsData.currentData.filter(b => b.status === "Completed" || b.status === "PSF Completed").length}</h3>
        </div>
      </div>

      {/* Top Performers Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-6 rounded-2xl text-white shadow-lg relative overflow-hidden">
          <Award className="absolute -right-4 -bottom-4 h-32 w-32 text-white/10" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-4">
              <Award className="h-5 w-5 text-amber-400" />
              <span className="text-sm font-bold uppercase tracking-widest">Top 3 Performers 🥇</span>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 border-b border-white/10 pb-4">
                <div>
                  <p className="text-slate-600 text-[10px] uppercase font-bold mb-1">Top Team Leads</p>
                  {performanceMetrics.tlList.slice(0, 3).map((tl, i) => (
                    <div key={tl.name} className="flex items-center justify-between mb-1">
                      <p className="text-sm font-bold truncate">{i+1}. {tl.name}</p>
                      <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded">{tl.score} pts</span>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-slate-500 text-[10px] uppercase font-bold mb-1">Top DSEs</p>
                  {performanceMetrics.dseList.slice(0, 3).map((dse, i) => (
                    <div key={dse.name} className="flex items-center justify-between mb-1">
                      <p className="text-sm font-bold truncate">{i+1}. {dse.name}</p>
                      <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded">{dse.score} pts</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-2 mb-4 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
            <span className="text-sm font-bold uppercase tracking-widest">Low 3 Performers ⚠️</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-slate-600 text-[10px] uppercase font-bold mb-1">Low Perf. Team Leads</p>
              {performanceMetrics.tlList.slice(-3).reverse().map((tl, i) => (
                <div key={tl.name} className="flex items-center justify-between mb-1">
                  <p className="text-sm font-bold text-slate-900 truncate">{tl.name}</p>
                  <span className="text-[10px] text-rose-600 font-bold">{tl.score} pts</span>
                </div>
              ))}
            </div>
            <div>
              <p className="text-slate-600 text-[10px] uppercase font-bold mb-1">Low Perf. DSEs</p>
              {performanceMetrics.dseList.slice(-3).reverse().map((dse, i) => (
                <div key={dse.name} className="flex items-center justify-between mb-1">
                  <p className="text-sm font-bold text-slate-900 truncate">{dse.name}</p>
                  <span className="text-[10px] text-rose-600 font-bold">{dse.score} pts</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Team Lead Performance Ranking</h3>
          <div className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={performanceMetrics.tlList.slice(0, 10)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" hide />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  width={120} 
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip 
                  cursor={{ fill: "#f8fafc" }}
                  contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                />
                <Bar dataKey="completed" name="Deliveries" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20} />
                <Bar dataKey="total" name="Total Bookings" fill="#e2e8f0" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Stage Distribution</h3>
          <div className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stageDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {stageDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend layout="vertical" verticalAlign="bottom" align="center" wrapperStyle={{ fontSize: "12px", paddingTop: "20px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Performance Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">DSE Performance Detailed Report</h3>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Sort by:</span>
            <span className="text-xs font-bold text-slate-900">Completed Deliveries</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 text-xs font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Rank</th>
                <th className="px-6 py-4">DSE Name</th>
                <th className="px-6 py-4">Total Bookings</th>
                <th className="px-6 py-4">Completed</th>
                <th className="px-6 py-4">Pending</th>
                <th className="px-6 py-4">Conversion %</th>
                <th className="px-6 py-4">Avg TAT (Days)</th>
                <th className="px-6 py-4">Performance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {performanceMetrics.dseList.map((item, index) => (
                <tr 
                  key={item.name} 
                  className="hover:bg-slate-50 transition-colors group cursor-pointer"
                  onClick={() => setSelectedEntity({ type: "DSE", name: item.name })}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        index < 3 ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"
                      }`}>
                        {index + 1}
                      </span>
                      {index === 0 && <Award className="h-4 w-4 text-amber-500" />}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-xs">
                        {item.name.charAt(0)}
                      </div>
                      <span className="font-medium text-slate-900">{item.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-medium text-slate-600">{item.total}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-emerald-50 text-emerald-700 rounded text-xs font-bold">
                      {item.completed}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-600">{item.pending}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${item.conversion < 50 ? "bg-rose-500" : "bg-emerald-500"}`}
                          style={{ width: `${item.conversion}%` }}
                        />
                      </div>
                      <span className={`text-xs font-bold ${item.conversion < 50 ? "text-rose-600" : "text-emerald-600"}`}>
                        {item.conversion.toFixed(1)}%
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-medium text-slate-700">{item.avgTat}</td>
                  <td className="px-6 py-4">
                    {item.avgTat !== "N/A" ? (
                      item.avgTatRaw <= 3 ? (
                        <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                          <Award className="h-3 w-3" /> Excellent
                        </span>
                      ) : item.avgTatRaw <= 6 ? (
                        <span className="text-xs font-bold text-blue-600">Good</span>
                      ) : (
                        <span className="text-xs font-bold text-rose-600">Delay</span>
                      )
                    ) : item.score >= 80 ? (
                      <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                        <Award className="h-3 w-3" /> Elite Performer
                      </span>
                    ) : item.score >= 60 ? (
                      <span className="text-xs font-bold text-blue-600">High Performer</span>
                    ) : item.score >= 40 ? (
                      <span className="text-xs font-bold text-amber-600">Average</span>
                    ) : (
                      <span className="text-xs font-bold text-rose-600">Needs Improvement</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drill-down Modal */}
      {selectedEntity && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[80vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 text-blue-600 rounded-xl">
                  <User className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">{selectedEntity.name}</h3>
                  <p className="text-slate-600 text-sm">{selectedEntity.type} Performance Details</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedEntity(null)}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors"
              >
                <X className="h-6 w-6 text-slate-500" />
              </button>
            </div>
            
            <div className="flex-1 overflow-auto p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Total Bookings</p>
                  <p className="text-2xl font-bold text-slate-900">{drillDownData.length}</p>
                </div>
                <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                  <p className="text-emerald-600/60 text-xs font-bold uppercase tracking-wider mb-1">Completed</p>
                  <p className="text-2xl font-bold text-emerald-700">{drillDownData.filter(b => b.status === "Completed" || b.status === "PSF Completed").length}</p>
                </div>
                <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
                  <p className="text-blue-600/60 text-xs font-bold uppercase tracking-wider mb-1">Conversion Rate</p>
                  <p className="text-2xl font-bold text-blue-700">
                    {drillDownData.length > 0 ? ((drillDownData.filter(b => b.status === "Completed" || b.status === "PSF Completed").length / drillDownData.length) * 100).toFixed(1) : 0}%
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 text-xs font-bold uppercase tracking-wider">
                      <th className="px-6 py-4">Order Num</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Model</th>
                      <th className="px-6 py-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {drillDownData.map(b => (
                      <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 font-medium text-slate-900">{b.orderNum || b.tlBookingNumber}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${
                            (b.status === "Completed" || b.status === "PSF Completed") ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"
                          }`}>
                            {b.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{b.vehicleModel}</td>
                        <td className="px-6 py-4 text-slate-600 text-xs">{safeFormatDate(b.bookingDate, "dd MMM yyyy")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function X({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}
