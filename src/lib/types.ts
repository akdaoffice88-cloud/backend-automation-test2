export type Role =
  | "Admin"
  | "DMS"
  | "Cashier"
  | "Finance"
  | "Insurance"
  | "RTO"
  | "Delivery"
  | "PSF"
  | "CCM"
  | "Accounts"
  | "Bank";

export type BookingStatus =
  | "DMS Booking Entry"
  | "Payment Verification"
  | "Finance Login"
  | "Bank Processing"
  | "Disposed"
  | "Invoice Generation"
  | "Maruti Suzuki Rewards"
  | "Insurance Punching"
  | "Warranty Punching"
  | "Tally Invoice"
  | "RTO Registration"
  | "Delivery Process"
  | "PSF"
  | "Completed";

export interface Branch {
  id: string;
  name: string;
  code: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string; // Storing plain text for demo purposes only
  role: Role;
  isActive: boolean;
  branchIds?: string[];
  branches?: Branch[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
}

export interface Vehicle {
  model: string;
  variant: string;
  color: string;
  vin?: string;
  chassis?: string;
  engineNo?: string;
}

export interface StageLog {
  id: string;
  stage: BookingStatus;
  updatedBy: string; // User ID or Name
  updatedAt: string; // ISO string
  comments?: string;
  metadata?: Record<string, any>; // e.g., payment receipt URL, DMS number
}

export interface Booking {
  id: string;
  // New Fields from Excel
  enquiryNo?: string;
  orderNum?: string;
  customerName?: string;
  cityDesc?: string;
  modelDesc?: string;
  fuelDesc?: string;
  variantCd?: string;
  variantDesc?: string;
  colorCode?: string;
  colorDesc?: string;
  teamLeadName?: string;
  salesManCd?: string;
  empName?: string;
  district?: string;
  locCd?: string;

  // Existing Fields
  tlBookingNumber: string;
  customerId: string;
  customer: Customer;
  vehicle: Vehicle;
  salesExec: string;
  dseName: string;
  tlName: string;
  status: BookingStatus;
  bookingDate: string; // ISO string
  retailDate?: string | null; // ISO string
  expectedDelivery: string; // ISO string
  logs: StageLog[];
  pendingReason?: string;
  dmsNumber?: string;
  invoiceNumber?: string;
  financeReference?: string;
  insurancePolicyNumber?: string;
  rtoRegistrationNumber?: string;
}

export const WORKFLOW_STAGES: BookingStatus[] = [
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
  "Completed",
];

export const ROLE_ACCESS: Record<Role, BookingStatus[]> = {
  Admin: [...WORKFLOW_STAGES],
  DMS: ["DMS Booking Entry", "Invoice Generation", "Warranty Punching"],
  Cashier: ["Payment Verification"],
  Finance: ["Finance Login", "Bank Processing", "Disposed"],
  Insurance: ["Insurance Punching"],
  RTO: ["RTO Registration"],
  Delivery: ["Delivery Process"],
  PSF: ["PSF"],
  CCM: ["Maruti Suzuki Rewards", "Delivery Process", "PSF"],
  Accounts: ["Tally Invoice"],
  Bank: ["Bank Processing"],
};
