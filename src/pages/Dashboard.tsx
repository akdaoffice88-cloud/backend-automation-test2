import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, Input, Button, Badge, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui";
import { useAppContext } from "../lib/context";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { WORKFLOW_STAGES } from "../lib/types";
import { Search, Activity, CheckCircle2, Clock, FileText, CreditCard, ShieldCheck, Wrench, FileCheck, Truck, HeadphonesIcon, LayoutDashboard, ArrowLeft, AlertCircle, Filter } from "lucide-react";
import { format, isValid, parseISO } from "date-fns";
import { safeFormatDate } from "../lib/utils";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6", "#f97316", "#06b6d4", "#84cc16", "#eab308", "#ec4899", "#6366f1"];

const STAGE_ICONS: Record<string, React.ElementType> = {
  "DMS Booking Entry": FileText,
  "Payment Verification": CreditCard,
  "Finance Login": Activity,
  "Bank Processing": Activity,
  "Disposed": AlertCircle,
  "Invoice Generation": FileCheck,
  "Maruti Suzuki Rewards": CheckCircle2,
  "Insurance Punching": ShieldCheck,
  "Warranty Punching": Wrench,
  "Tally Invoice": FileText,
  "RTO Registration": FileText,
  "Delivery Process": Truck,
  "PSF": HeadphonesIcon,
  "Completed": CheckCircle2,
};

interface DashboardProps {
  onNavigateToBookings?: (status?: string) => void;
}

export default function Dashboard({ onNavigateToBookings }: DashboardProps) {
  const { bookings } = useAppContext();
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [selectedLocCd, setSelectedLocCd] = useState<string>("All");

  const uniqueLocCds = useMemo(() => {
    const locs = new Set(bookings.map(b => b.locCd).filter(Boolean));
    return Array.from(locs).sort();
  }, [bookings]);

  const baseFilteredBookings = useMemo(() => {
    return bookings.filter(b => selectedLocCd === "All" || b.locCd === selectedLocCd);
  }, [bookings, selectedLocCd]);

  const totalBookings = baseFilteredBookings.length;

  const stageData = WORKFLOW_STAGES.map((stage) => ({
    name: stage,
    count: baseFilteredBookings.filter((b) => {
      if (stage === "Completed") {
        return b.status === "Completed" || b.status === "PSF Completed";
      }
      return b.status === stage;
    }).length,
  }));

  const filteredBookings = selectedStage 
    ? baseFilteredBookings.filter(b => {
        if (selectedStage === "Completed") {
          return b.status === "Completed" || b.status === "PSF Completed";
        }
        return b.status === selectedStage;
      })
    : baseFilteredBookings;

  const execData = filteredBookings.reduce((acc, booking) => {
    const exec = booking.dseName || booking.salesExec;
    if (!acc[exec]) acc[exec] = 0;
    acc[exec]++;
    return acc;
  }, {} as Record<string, number>);

  const execChartData = Object.keys(execData).map((key) => ({
    name: key,
    count: execData[key],
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard Overview</h2>
          <p className="text-sm text-slate-600 mt-1">Monitor your booking pipeline and sales performance.</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-56">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600 z-10" />
            <Select value={selectedLocCd} onValueChange={setSelectedLocCd}>
              <SelectTrigger className="bg-white pl-9 border-slate-200 shadow-sm hover:border-slate-300 transition-colors">
                <SelectValue placeholder="Filter by Branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Branches</SelectItem>
                {uniqueLocCds.map(loc => (
                  <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
        <Card 
          className={`cursor-pointer transition-all duration-200 ${!selectedStage ? 'bg-slate-900 border-slate-800 shadow-md text-white scale-[1.02]' : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-md'}`}
          onClick={() => setSelectedStage(null)}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${!selectedStage ? 'text-slate-200' : 'text-slate-600'}`}>Total Bookings</CardTitle>
            <LayoutDashboard className={`h-5 w-5 ${!selectedStage ? 'text-white' : 'text-slate-600'}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold ${!selectedStage ? 'text-white' : 'text-slate-900'}`}>{totalBookings}</div>
          </CardContent>
        </Card>
        {stageData.map((stage) => {
          const Icon = STAGE_ICONS[stage.name] || Activity;
          const isSelected = selectedStage === stage.name;
          return (
            <Card 
              key={stage.name} 
              className={`cursor-pointer transition-all duration-200 ${isSelected ? 'bg-slate-50 border-slate-300 shadow-md scale-[1.02]' : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-md'}`}
              onClick={() => setSelectedStage(stage.name)}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className={`text-xs font-medium truncate pr-2 ${isSelected ? 'text-slate-900' : 'text-slate-600'}`} title={stage.name}>
                  {stage.name}
                </CardTitle>
                <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-slate-700' : 'text-slate-500'}`} />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${isSelected ? 'text-slate-900' : 'text-slate-900'}`}>{stage.count}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {!selectedStage ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
          <Card className="col-span-4 border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-semibold text-slate-900">Bookings by Stage</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 pl-0">
              <div className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageData.filter(d => d.count > 0)} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" />
                    <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <YAxis dataKey="name" type="category" width={150} axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 11 }} />
                    <Tooltip 
                      cursor={{ fill: '#f1f5f9' }}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
          <Card className="col-span-3 border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-semibold text-slate-800">Sales Executive Performance</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="h-[400px] overflow-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-600 uppercase bg-slate-50/80 sticky top-0 backdrop-blur-sm">
                    <tr>
                      <th className="px-6 py-4 font-medium">DSE Name</th>
                      <th className="px-6 py-4 font-medium text-right">Bookings</th>
                      <th className="px-6 py-4 font-medium text-right">% Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {execChartData.sort((a, b) => b.count - a.count).map((item, index) => (
                      <tr key={item.name} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 font-medium text-slate-900">
                          <div className="flex items-center gap-3">
                            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                            {item.name}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right font-semibold text-slate-900">{item.count}</td>
                        <td className="px-6 py-4 text-right text-slate-600">
                          {((item.count / totalBookings) * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-white p-5 rounded-xl border border-slate-200 shadow-sm gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                {STAGE_ICONS[selectedStage] ? React.createElement(STAGE_ICONS[selectedStage], { className: "h-6 w-6" }) : <Activity className="h-6 w-6" />}
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900">{selectedStage}</h3>
                <p className="text-sm text-slate-600 mt-0.5">{filteredBookings.length} bookings currently in this stage</p>
              </div>
            </div>
            <Button variant="outline" onClick={() => setSelectedStage(null)} className="gap-2 bg-white hover:bg-slate-50">
              <ArrowLeft className="h-4 w-4" />
              Back to Overview
            </Button>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <Card className="col-span-1 border-slate-200 shadow-sm">
              <CardHeader className="border-b border-slate-100 pb-4">
                <CardTitle className="text-base font-semibold text-slate-800">DSE Performance</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {execChartData.length > 0 ? (
                  <div className="h-[400px] overflow-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs text-slate-600 uppercase bg-slate-50/80 sticky top-0 backdrop-blur-sm">
                        <tr>
                          <th className="px-5 py-3 font-medium">DSE Name</th>
                          <th className="px-5 py-3 font-medium text-right">Count</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {execChartData.sort((a, b) => b.count - a.count).map((item, index) => (
                          <tr key={item.name} className="hover:bg-slate-50 transition-colors">
                            <td className="px-5 py-3 font-medium text-slate-900 truncate max-w-[150px]" title={item.name}>
                              {item.name}
                            </td>
                            <td className="px-5 py-3 text-right font-semibold text-slate-900">{item.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="h-[400px] flex flex-col items-center justify-center text-slate-500 space-y-3">
                    <Activity className="h-8 w-8 opacity-20" />
                    <span className="text-sm">No data available</span>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="col-span-2 flex flex-col border-slate-200 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
                <CardTitle className="text-base font-semibold text-slate-800">Bookings List</CardTitle>
                <Button variant="ghost" size="sm" onClick={() => onNavigateToBookings?.(selectedStage)} className="text-blue-600 hover:text-blue-700 hover:bg-blue-50">
                  View Full Details
                </Button>
              </CardHeader>
              <CardContent className="flex-1 p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-slate-600 uppercase bg-slate-50/80 sticky top-0 backdrop-blur-sm">
                      <tr>
                        <th className="px-5 py-3 font-medium">Order No</th>
                        <th className="px-5 py-3 font-medium">Customer</th>
                        <th className="px-5 py-3 font-medium">Vehicle</th>
                        <th className="px-5 py-3 font-medium">DSE / TL</th>
                        <th className="px-5 py-3 font-medium">Date</th>
                        <th className="px-5 py-3 font-medium">Pending Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredBookings.length > 0 ? (
                        filteredBookings.map((booking) => (
                          <tr key={booking.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-5 py-3 font-medium text-slate-900">{booking.orderNum || booking.tlBookingNumber}</td>
                            <td className="px-5 py-3">
                              <div className="font-medium text-slate-900">{booking.customer.name}</div>
                              <div className="text-xs text-slate-600 mt-0.5">{booking.customer.phone}</div>
                            </td>
                            <td className="px-5 py-3">
                              <div className="font-medium text-slate-900">{booking.vehicle.model}</div>
                              <div className="text-xs text-slate-600 mt-0.5">{booking.vehicle.variant}</div>
                            </td>
                            <td className="px-5 py-3">
                              <div className="font-medium text-slate-900">{booking.dseName || booking.salesExec}</div>
                              <div className="text-xs text-slate-600 mt-0.5">{booking.tlName || "N/A"}</div>
                            </td>
                            <td className="px-5 py-3 text-slate-600">
                              {safeFormatDate(booking.bookingDate)}
                            </td>
                            <td className="px-5 py-3">
                              {booking.pendingReason ? (
                                <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-amber-50 text-amber-700 text-xs font-medium max-w-[180px]" title={booking.pendingReason}>
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{booking.pendingReason}</span>
                                </div>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="px-5 py-12 text-center text-slate-600">
                            <div className="flex flex-col items-center justify-center space-y-3">
                              <FileText className="h-8 w-8 opacity-20" />
                              <span>No bookings found in this stage.</span>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
