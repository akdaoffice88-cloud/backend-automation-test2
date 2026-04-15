import { Booking, Customer, StageLog, Vehicle, WORKFLOW_STAGES } from "./types";

const customers: Customer[] = [
  { id: "CUST-001", name: "Rahul Sharma", phone: "9876543210", email: "rahul@example.com", address: "Mumbai, MH" },
  { id: "CUST-002", name: "Priya Singh", phone: "8765432109", email: "priya@example.com", address: "Delhi, DL" },
  { id: "CUST-003", name: "Amit Patel", phone: "7654321098", email: "amit@example.com", address: "Ahmedabad, GJ" },
  { id: "CUST-004", name: "Sneha Reddy", phone: "6543210987", email: "sneha@example.com", address: "Hyderabad, TS" },
  { id: "CUST-005", name: "Vikram Malhotra", phone: "5432109876", email: "vikram@example.com", address: "Pune, MH" },
];

const vehicles: Vehicle[] = [
  { model: "Swift", variant: "VXI", color: "White" },
  { model: "Baleno", variant: "ZXI", color: "Nexa Blue" },
  { model: "Brezza", variant: "ZXI+", color: "Magma Grey" },
  { model: "Ertiga", variant: "VXI", color: "Silver" },
  { model: "Grand Vitara", variant: "Alpha", color: "Grandeur Grey" },
];

const generateLogs = (stageIndex: number): StageLog[] => {
  const logs: StageLog[] = [];
  const now = new Date();
  for (let i = 0; i <= stageIndex; i++) {
    logs.push({
      id: `LOG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      stage: WORKFLOW_STAGES[i],
      updatedBy: "System",
      updatedAt: new Date(now.getTime() - (stageIndex - i) * 86400000).toISOString(),
      comments: `Completed ${WORKFLOW_STAGES[i]}`,
    });
  }
  return logs;
};

export const initialBookings: Booking[] = [
  {
    id: "BKG-2026-001",
    tlBookingNumber: "ORD-2026-001",
    orderNum: "ORD-2026-001",
    customerId: customers[0].id,
    customer: customers[0],
    vehicle: vehicles[0],
    salesExec: "Ravi Kumar",
    dseName: "Ravi Kumar",
    tlName: "Amit Shah",
    status: "DMS Booking Entry",
    bookingDate: new Date(Date.now() - 2 * 86400000).toISOString(),
    expectedDelivery: new Date(Date.now() + 10 * 86400000).toISOString(),
    logs: generateLogs(0),
  },
  {
    id: "BKG-2026-002",
    tlBookingNumber: "ORD-2026-002",
    orderNum: "ORD-2026-002",
    customerId: customers[1].id,
    customer: customers[1],
    vehicle: vehicles[1],
    salesExec: "Suresh Menon",
    dseName: "Suresh Menon",
    tlName: "Amit Shah",
    status: "Payment Verification",
    bookingDate: new Date(Date.now() - 3 * 86400000).toISOString(),
    expectedDelivery: new Date(Date.now() + 8 * 86400000).toISOString(),
    logs: generateLogs(1),
  },
  {
    id: "BKG-2026-003",
    tlBookingNumber: "ORD-2026-003",
    orderNum: "ORD-2026-003",
    customerId: customers[2].id,
    customer: customers[2],
    vehicle: vehicles[2],
    salesExec: "Ravi Kumar",
    dseName: "Ravi Kumar",
    tlName: "Vikram Singh",
    status: "Finance Login",
    bookingDate: new Date(Date.now() - 5 * 86400000).toISOString(),
    expectedDelivery: new Date(Date.now() + 5 * 86400000).toISOString(),
    logs: generateLogs(3),
  },
  {
    id: "BKG-2026-004",
    tlBookingNumber: "ORD-2026-004",
    orderNum: "ORD-2026-004",
    customerId: customers[3].id,
    customer: customers[3],
    vehicle: vehicles[3],
    salesExec: "Neha Gupta",
    dseName: "Neha Gupta",
    tlName: "Vikram Singh",
    status: "RTO Registration",
    bookingDate: new Date(Date.now() - 10 * 86400000).toISOString(),
    expectedDelivery: new Date(Date.now() + 2 * 86400000).toISOString(),
    logs: generateLogs(8),
  },
  {
    id: "BKG-2026-005",
    tlBookingNumber: "ORD-2026-005",
    orderNum: "ORD-2026-005",
    customerId: customers[4].id,
    customer: customers[4],
    vehicle: vehicles[4],
    salesExec: "Suresh Menon",
    dseName: "Suresh Menon",
    tlName: "Amit Shah",
    status: "Completed",
    bookingDate: new Date(Date.now() - 15 * 86400000).toISOString(),
    expectedDelivery: new Date(Date.now() - 1 * 86400000).toISOString(),
    logs: generateLogs(11),
  },
];
