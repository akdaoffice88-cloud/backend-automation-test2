import React, { useState } from "react";
import { AppProvider, useAppContext } from "./lib/context";
import Dashboard from "./pages/Dashboard";
import Bookings from "./pages/Bookings";
import Login from "./pages/Login";
import Users from "./pages/Users";
import Analytics from "./pages/Analytics";
import { LayoutDashboard, Car, LogOut, Menu, X, Users as UsersIcon, BarChart3, Search, Bell } from "lucide-react";

function MainLayout() {
  const { currentUser, logout } = useAppContext();
  const [activeTab, setActiveTab] = useState<"dashboard" | "bookings" | "users" | "analytics">("dashboard");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [dashboardStatusFilter, setDashboardStatusFilter] = useState<string | undefined>();
  const [globalSearch, setGlobalSearch] = useState("");

  if (!currentUser) {
    return <Login />;
  }

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "bookings", label: "Bookings", icon: Car },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    ...(currentUser.role === "Admin" ? [{ id: "users", label: "Users", icon: UsersIcon }] : []),
  ] as const;

  const handleNavigateToBookings = (status?: string) => {
    setDashboardStatusFilter(status);
    setActiveTab("bookings");
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans text-slate-900">
      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden transition-opacity" 
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-900 border-r border-slate-800 transition-transform duration-300 ease-in-out ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } flex flex-col`}
      >
        <div className="flex items-center justify-center h-20 px-6 border-b border-slate-800 relative">
          <div className="flex flex-col items-center gap-1">
            <div className="w-10 h-10 bg-[#1A3589] rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(26,53,137,0.3)] ring-1 ring-white/10">
              <Car className="h-6 w-6 text-white" />
            </div>
            <span className="font-bold text-white tracking-widest text-lg uppercase">SM CARS</span>
          </div>
          <button className="lg:hidden absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>
        
        <div className="px-4 py-4">
          <p className="px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Main Menu</p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id === "bookings") {
                      setDashboardStatusFilter(undefined);
                    }
                    setActiveTab(item.id as any);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center w-full px-3 py-2.5 rounded-md transition-all duration-200 group ${
                    isActive 
                      ? "bg-blue-600 text-white font-medium shadow-sm" 
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <item.icon className={`h-5 w-5 mr-3 transition-colors ${isActive ? "text-white" : "text-slate-400 group-hover:text-white"}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto p-4 border-t border-slate-800">
          <button 
            onClick={logout}
            className="flex items-center w-full px-3 py-2.5 rounded-md text-slate-300 hover:bg-red-500/10 hover:text-red-400 transition-colors group"
          >
            <LogOut className="h-5 w-5 mr-3 text-slate-400 group-hover:text-red-400 transition-colors" />
            <span className="font-medium">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative bg-white">
        {/* Topbar */}
        <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 sm:px-8 shrink-0 z-10">
          <div className="flex items-center gap-4 flex-1">
            <button 
              className="lg:hidden text-slate-400 hover:text-white p-1 -ml-1 rounded-md hover:bg-slate-800"
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            
            {/* Global Search */}
            <div className="hidden md:flex items-center relative max-w-md w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search anything..." 
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (e.target.value && activeTab !== "bookings") {
                    setActiveTab("bookings");
                  }
                }}
                className="w-full pl-9 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all shadow-sm text-slate-200 placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-3 pl-1">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-sm font-medium text-white leading-none mb-1">{currentUser.name}</span>
                <span className="text-xs text-slate-400 leading-none">{currentUser.role}</span>
              </div>
              <div className="w-9 h-9 rounded-full bg-blue-600 border border-blue-500 flex items-center justify-center text-white font-bold shadow-sm">
                {currentUser.name.charAt(0)}
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 md:p-8 bg-white">
          <div className="max-w-7xl mx-auto h-full animate-in fade-in duration-500">
            {activeTab === "dashboard" && <Dashboard onNavigateToBookings={handleNavigateToBookings} />}
            {activeTab === "bookings" && <Bookings initialStatusFilter={dashboardStatusFilter} globalSearch={globalSearch} setGlobalSearch={setGlobalSearch} />}
            {activeTab === "users" && <Users />}
            {activeTab === "analytics" && <Analytics />}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}
