import React, { createContext, useContext, useState, ReactNode, useEffect } from "react";
import { Booking, Role, WORKFLOW_STAGES, User, ROLE_ACCESS, Branch } from "./types";
import { initialBookings } from "./mockData";

const initialUsers: User[] = [
  { id: "U1", name: "Admin User", email: "admin@autoflow.com", password: "password", role: "Admin", isActive: true },
  { id: "U10", name: "DMS User", email: "dms@autoflow.com", password: "password", role: "DMS", isActive: true },
  { id: "U4", name: "Cashier User", email: "cashier@autoflow.com", password: "password", role: "Cashier", isActive: true },
  { id: "U5", name: "Finance User", email: "finance@autoflow.com", password: "password", role: "Finance", isActive: true },
  { id: "U6", name: "Insurance User", email: "insurance@autoflow.com", password: "password", role: "Insurance", isActive: true },
  { id: "U7", name: "RTO User", email: "rto@autoflow.com", password: "password", role: "RTO", isActive: true },
  { id: "U8", name: "Delivery User", email: "delivery@autoflow.com", password: "password", role: "Delivery", isActive: true },
  { id: "U9", name: "PSF User", email: "psf@autoflow.com", password: "password", role: "PSF", isActive: true },
];

interface AppState {
  currentUser: User | null;
  login: (email: string, password?: string) => Promise<boolean>;
  logout: () => void;
  role: Role;
  bookings: Booking[];
  updateBookingStage: (bookingId: string, comments: string, metadata?: any) => Promise<void>;
  updatePendingReason: (bookingId: string, reason: string | undefined) => Promise<void>;
  addBookings: (newBookings: Booking[]) => Promise<void>;
  updateBooking: (bookingId: string, updatedData: Partial<Booking>) => Promise<void>;
  updateLog: (logId: string, comments: string, metadata?: any) => Promise<void>;
  deleteBooking: (bookingId: string) => Promise<void>;
  deleteBookings: (bookingIds: string[]) => Promise<void>;
  users: User[];
  addUser: (user: User) => Promise<void>;
  updateUser: (userId: string, updatedData: Partial<User>) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
  branches: Branch[];
  addBranch: (branch: Branch) => Promise<void>;
  updateBranch: (branchId: string, updatedData: Partial<Branch>) => Promise<void>;
  deleteBranch: (branchId: string) => Promise<void>;
  refreshData: () => Promise<void>;
}

const AppContext = createContext<AppState | undefined>(undefined);

// AppProvider component wraps the entire app to provide global state
// Intha component thaan namma app muzhukka data va pass panna use aaguthu
export const AppProvider = ({ children }: { children: ReactNode }) => {
  // State to store the currently logged-in user
  // Current ah login aagi irukka user oda details ah store panna use aaguthu
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    // Check local storage on initial load to keep user logged in after refresh
    // Page refresh aanaalum login aagiye irukka localStorage la irunthu data edukkurom
    const savedUser = localStorage.getItem("currentUser");
    return savedUser ? JSON.parse(savedUser) : null;
  });
  
  // State for all users and bookings
  // Ellaa users and bookings data va store panna state variables
  const [users, setUsers] = useState<User[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);

  const fetchBranches = async () => {
    if (!currentUser || currentUser.role !== "Admin") return;
    try {
      const res = await fetch("/api/branches", {
        headers: { 
          "x-user-role": currentUser.role,
          "x-user-email": currentUser.email
        }
      });
      if (res.ok) {
        const data = await res.json();
        setBranches(data);
      }
    } catch (e) {
      console.error("Failed to fetch branches", e);
    }
  };

  const fetchUsers = async () => {
    if (!currentUser || currentUser.role !== "Admin") return;
    try {
      const res = await fetch("/api/users", {
        headers: { 
          "x-user-role": currentUser.role,
          "x-user-email": currentUser.email
        }
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      } else {
        console.error("Failed to fetch users", res.statusText);
      }
    } catch (e) {
      console.error("Failed to fetch users", e);
    }
  };

  // Function to fetch all bookings from the backend API
  // Backend la irunthu bookings data va eduthu vara intha function use aaguthu
  const fetchBookings = async () => {
    if (!currentUser) return; // Only fetch if a user is logged in (Login aagi irunthaa mattum data edu)
    try {
      const res = await fetch("/api/bookings", {
        headers: { 
          "x-user-role": currentUser.role,
          "x-user-email": currentUser.email
        }
      });
      if (res.ok) {
        const data: Booking[] = await res.json();
        
        setBookings(data); // Update state with fetched data
      }
    } catch (e) {
      console.error("Failed to fetch bookings", e);
    }
  };

  useEffect(() => {
    if (currentUser) {
      fetchUsers();
      fetchBranches();
      fetchBookings();
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem("currentUser", JSON.stringify(currentUser));
    } else {
      localStorage.removeItem("currentUser");
    }
  }, [currentUser]);

  const login = async (email: string, password?: string) => {
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        const user = await res.json();
        setCurrentUser(user);
        return true;
      }
    } catch (e) {
      console.error("Login failed", e);
    }
    return false;
  };

  const logout = () => {
    setCurrentUser(null);
    setUsers([]);
    setBookings([]);
  };

  const role = currentUser?.role || "DMS";

  const updateBookingStage = async (bookingId: string, comments: string, metadata?: any) => {
    const booking = bookings.find(b => b.id === bookingId);
    if (!booking) return;

    console.log("updateBookingStage - currentUser:", currentUser);
    console.log("updateBookingStage - role:", role);

    const currentStageIndex = WORKFLOW_STAGES.indexOf(booking.status);
    if (currentStageIndex < WORKFLOW_STAGES.length - 1) {
      const nextStage = WORKFLOW_STAGES[currentStageIndex + 1];
      const newLog = {
        id: `LOG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        stage: nextStage,
        updatedBy: currentUser?.name || role,
        updatedAt: new Date().toISOString(),
        comments,
        metadata,
      };

      try {
        const res = await fetch(`/api/bookings/${bookingId}/stage`, {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "x-user-role": role,
            "x-user-email": currentUser?.email || ""
          },
          body: JSON.stringify({ nextStage, log: newLog }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Failed to update stage");
        }
        await fetchBookings();
      } catch (e: any) {
        console.error("Failed to update stage", e);
        throw e;
      }
    }
  };

  const updatePendingReason = async (bookingId: string, reason: string | undefined) => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/pending-reason`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update pending reason");
      }
      await fetchBookings();
    } catch (e: any) {
      console.error("Failed to update pending reason", e);
      throw e;
    }
  };

  const addBookings = async (newBookings: Booking[]) => {
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
        body: JSON.stringify(newBookings),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to add bookings");
      }
      await fetchBookings();
    } catch (e: any) {
      console.error("Failed to add bookings", e);
      throw e;
    }
  };

  const updateBooking = async (bookingId: string, updatedData: Partial<Booking>) => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
        body: JSON.stringify(updatedData),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update booking");
      }
      await fetchBookings();
    } catch (e: any) {
      console.error("Failed to update booking", e);
      throw e;
    }
  };

  const updateLog = async (logId: string, comments: string, metadata?: any) => {
    try {
      const res = await fetch(`/api/logs/${logId}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
        body: JSON.stringify({ comments, metadata }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update log");
      }
      await fetchBookings();
    } catch (e: any) {
      console.error("Failed to update log", e);
      throw e;
    }
  };

  const deleteBooking = async (bookingId: string) => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, { 
        method: "DELETE",
        headers: { 
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        }
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete booking");
      }
      await fetchBookings();
    } catch (e: any) {
      console.error("Failed to delete booking", e);
      throw e;
    }
  };

  const deleteBookings = async (bookingIds: string[]) => {
    try {
      const res = await fetch("/api/bookings/bulk-delete", { 
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
        body: JSON.stringify({ ids: bookingIds })
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete bookings");
      }
      await fetchBookings();
    } catch (e: any) {
      console.error("Failed to delete bookings", e);
      throw e;
    }
  };

  const addUser = async (user: User) => {
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
        body: JSON.stringify(user),
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to add user");
      }
      
      await fetchUsers();
    } catch (e) {
      console.error("Failed to add user", e);
      throw e;
    }
  };

  const addBranch = async (branch: Branch) => {
    try {
      const res = await fetch("/api/branches", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
        body: JSON.stringify(branch),
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to add branch");
      }
      
      await fetchBranches();
    } catch (e) {
      console.error("Failed to add branch", e);
      throw e;
    }
  };

  const updateBranch = async (branchId: string, updatedData: Partial<Branch>) => {
    try {
      const res = await fetch(`/api/branches/${branchId}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
        body: JSON.stringify(updatedData),
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update branch");
      }
      
      await fetchBranches();
    } catch (e) {
      console.error("Failed to update branch", e);
      throw e;
    }
  };

  const deleteBranch = async (branchId: string) => {
    try {
      const res = await fetch(`/api/branches/${branchId}`, {
        method: "DELETE",
        headers: { 
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete branch");
      }
      await fetchBranches();
    } catch (e: any) {
      console.error("Failed to delete branch", e);
      throw e;
    }
  };

  const updateUser = async (userId: string, updatedData: Partial<User>) => {
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        },
        body: JSON.stringify(updatedData),
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update user");
      }
      
      await fetchUsers();
      if (currentUser?.id === userId) {
        setCurrentUser(prev => prev ? { ...prev, ...updatedData } : null);
      }
    } catch (e) {
      console.error("Failed to update user", e);
      throw e;
    }
  };

  const deleteUser = async (userId: string) => {
    try {
      const res = await fetch(`/api/users/${userId}`, { 
        method: "DELETE",
        headers: { 
          "x-user-role": role,
          "x-user-email": currentUser?.email || ""
        }
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete user");
      }
      await fetchUsers();
    } catch (e: any) {
      console.error("Failed to delete user", e);
      throw e;
    }
  };

  const refreshData = async () => {
    await fetchUsers();
    await fetchBookings();
  };

  return (
    <AppContext.Provider value={{ 
      currentUser, login, logout, role, 
      bookings, updateBookingStage, updatePendingReason, addBookings, updateBooking, updateLog, deleteBooking, deleteBookings,
      users, addUser, updateUser, deleteUser, 
      branches, addBranch, updateBranch, deleteBranch,
      refreshData
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppContext must be used within AppProvider");
  return context;
};
