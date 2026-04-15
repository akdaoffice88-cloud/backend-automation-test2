import React, { useState, useEffect } from "react";
import { useAppContext } from "../lib/context";
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Badge, Card, CardHeader, CardTitle, CardContent, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, Label } from "../components/ui";
import { Booking, BookingStatus, ROLE_ACCESS, WORKFLOW_STAGES } from "../lib/types";
import { format } from "date-fns";
import { safeFormatDate } from "../lib/utils";
import { Search, Upload, FileDown, Eye, CheckCircle2, Clock, Plus, User, Car, Users, Activity, AlertCircle, Pencil, Trash2 } from "lucide-react";
import Papa from "papaparse";

interface BookingsProps {
  initialStatusFilter?: string;
  globalSearch?: string;
  setGlobalSearch?: (val: string) => void;
}

export default function Bookings({ initialStatusFilter, globalSearch, setGlobalSearch }: BookingsProps) {
  const { bookings, role, currentUser, addBookings, updateBookingStage, updatePendingReason, updateBooking, updateLog, deleteBooking, deleteBookings, refreshData } = useAppContext();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedLocCd, setSelectedLocCd] = useState<string>("All");
  const [monthFilter, setMonthFilter] = useState<string>("All");
  const [yearFilter, setYearFilter] = useState<string>("All");
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [selectedBookingIds, setSelectedBookingIds] = useState<string[]>([]);
  const [comments, setComments] = useState("");

  const [pendingReasonInput, setPendingReasonInput] = useState("");

  // Sync global search with local search
  useEffect(() => {
    if (globalSearch !== undefined) {
      setSearchTerm(globalSearch);
    }
  }, [globalSearch]);

  const handleSearchChange = (val: string) => {
    setSearchTerm(val);
    if (setGlobalSearch) {
      setGlobalSearch(val);
    }
  };
  const [stageMetadata, setStageMetadata] = useState<any>({});
  const [isNewBookingOpen, setIsNewBookingOpen] = useState(false);
  const [importMessage, setImportMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
    }
  }, [initialStatusFilter]);

  useEffect(() => {
    if (currentUser?.branch?.code) {
      setNewBooking(prev => ({ ...prev, locCd: currentUser.branch!.code }));
    }
  }, [currentUser]);

  // Edit/Delete State
  const [isEditBookingOpen, setIsEditBookingOpen] = useState(false);
  const [bookingToEdit, setBookingToEdit] = useState<Booking | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [bookingToDelete, setBookingToDelete] = useState<Booking | null>(null);
  const [isBulkDeleteDialogOpen, setIsBulkDeleteDialogOpen] = useState(false);

  // Log Edit State
  const [isEditLogOpen, setIsEditLogOpen] = useState(false);
  const [logToEdit, setLogToEdit] = useState<{ id: string, comments: string, metadata: any } | null>(null);

  // Master Report State
  const [isMasterReportOpen, setIsMasterReportOpen] = useState(false);
  const [masterReportFromDate, setMasterReportFromDate] = useState("");
  const [masterReportToDate, setMasterReportToDate] = useState("");

  // New Booking Form State
  const [newBooking, setNewBooking] = useState({
    tlBookingNumber: "",
    customerName: "",
    customerPhone: "",
    model: "",
    variant: "",
    color: "",
    dseName: "",
    tlName: "",
    locCd: "",
    bookingDate: new Date().toISOString().split("T")[0],
  });
  const [formError, setFormError] = useState("");

  const handleEditClick = (booking: Booking) => {
    setBookingToEdit(booking);
    setIsEditBookingOpen(true);
  };

  const handleDeleteClick = (booking: Booking) => {
    setBookingToDelete(booking);
    setIsDeleteDialogOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bookingToEdit) {
      try {
        await updateBooking(bookingToEdit.id, bookingToEdit);
        setIsEditBookingOpen(false);
        setBookingToEdit(null);
      } catch (err: any) {
        alert(err.message || "Failed to update booking");
      }
    }
  };

  const confirmDelete = async () => {
    if (bookingToDelete) {
      try {
        await deleteBooking(bookingToDelete.id);
        setIsDeleteDialogOpen(false);
        setBookingToDelete(null);
      } catch (err: any) {
        alert(err.message || "Failed to delete booking");
      }
    }
  };

  const handleEditLog = (log: any) => {
    setLogToEdit({
      id: log.id,
      comments: log.comments || "",
      metadata: log.metadata || {}
    });
    setIsEditLogOpen(true);
  };

  const handleUpdateLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (logToEdit) {
      try {
        await updateLog(logToEdit.id, logToEdit.comments, logToEdit.metadata);
        setIsEditLogOpen(false);
        setLogToEdit(null);
      } catch (err: any) {
        alert(err.message || "Failed to update log");
      }
    }
  };

  const uniqueLocCds = React.useMemo(() => {
    const locs = new Set(bookings.map(b => b.locCd).filter(Boolean));
    return Array.from(locs).sort();
  }, [bookings]);

  const filteredBookings = bookings.filter((b) => {
    const matchesSearch =
      b.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.tlBookingNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.vehicle.model.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "All" || 
      (statusFilter === "Completed" ? (b.status === "Completed" || b.status === "PSF Completed") : b.status === statusFilter);
    const matchesLocCd = selectedLocCd === "All" || b.locCd === selectedLocCd;
    
    // Month and Year filtering
    const bDate = new Date(b.bookingDate);
    const matchesMonth = monthFilter === "All" || (bDate.getMonth() + 1).toString() === monthFilter;
    const matchesYear = yearFilter === "All" || bDate.getFullYear().toString() === yearFilter;

    let matchesRole = true;
    if (role !== "Admin" && role !== "DMS") {
      matchesRole = (ROLE_ACCESS[role] && ROLE_ACCESS[role].includes(b.status)) ||
        b.logs.some(log => log.updatedBy === currentUser?.name) ||
        b.tlName === currentUser?.name ||
        b.dseName === currentUser?.name;
    }

    return matchesSearch && matchesStatus && matchesLocCd && matchesRole && matchesMonth && matchesYear;
  });

  const years = React.useMemo(() => {
    const yrs = new Set<number>(bookings.map(b => new Date(b.bookingDate).getFullYear()));
    // Add current year if not present
    yrs.add(new Date().getFullYear());
    return Array.from(yrs).sort((a, b) => b - a);
  }, [bookings]);

  const months = [
    { value: "1", label: "January" },
    { value: "2", label: "February" },
    { value: "3", label: "March" },
    { value: "4", label: "April" },
    { value: "5", label: "May" },
    { value: "6", label: "June" },
    { value: "7", label: "July" },
    { value: "8", label: "August" },
    { value: "9", label: "September" },
    { value: "10", label: "October" },
    { value: "11", label: "November" },
    { value: "12", label: "December" },
  ];

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedBookingIds(filteredBookings.map(b => b.id));
    } else {
      setSelectedBookingIds([]);
    }
  };

  const handleSelectBooking = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedBookingIds(prev => [...prev, id]);
    } else {
      setSelectedBookingIds(prev => prev.filter(bid => bid !== id));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedBookingIds.length === 0) return;
    try {
      console.log("Deleting bookings:", selectedBookingIds);
      await deleteBookings(selectedBookingIds);
      setSelectedBookingIds([]);
      setIsBulkDeleteDialogOpen(false);
    } catch (error: any) {
      console.error("Bulk delete failed:", error);
      alert(error.message || "Failed to delete bookings. Please try again.");
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          try {
            if (role === "DMS" || role === "Admin") {
              const newBookings: Booking[] = results.data
                .map((row: any) => {
                  const normalizedRow: any = {};
                  for (const key in row) {
                    if (Object.prototype.hasOwnProperty.call(row, key)) {
                      const cleanKey = key.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
                      normalizedRow[cleanKey] = row[key];
                      normalizedRow[key] = row[key]; // Keep original
                    }
                  }
                  return normalizedRow;
                })
                .filter((row: any) => row.ORDERNUM || row.ORDERNO || row.ORDER_NO || row.ORDERNUMBER || row.SONO || row.SONUMBER || row.TLBOOKINGNUMBER || row.CUSTOMERNAME)
                .map((row: any, index) => {
                  const orderNum = String(row.ORDERNUM || row.ORDERNO || row.ORDER_NO || row.ORDERNUMBER || row.SONO || row.SONUMBER || row.TLBOOKINGNUMBER || "").trim();
                  let locCd = String(row.LOCCD || row.LOCATIONCODE || row.BRANCH || row.BRANCHCODE || "").trim();
                  if (currentUser?.branch?.code) {
                    locCd = currentUser.branch.code;
                  }
                  const tlBookingNumber = row.TLBOOKINGNUMBER || (orderNum && locCd ? `${locCd}-${orderNum}` : orderNum) || `TL-IMP-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 9)}`;
                  
                  // Date Parsing
                  let bookingDateStr = row.ORDERDATE || row.BOOKINGDATE || row.DATE;
                  let bookingDate = new Date().toISOString();
                  if (bookingDateStr) {
                    bookingDateStr = String(bookingDateStr).trim();
                    // Try to parse different date formats (e.g., DD-MM-YYYY, MM/DD/YYYY, DD-MMM-YY)
                    const parts = bookingDateStr.split(/[-/ ]/);
                    if (parts.length === 3) {
                      // Check if month is a string (e.g., Jan, Feb)
                      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                      const monthIndex = monthNames.findIndex(m => m.toLowerCase() === parts[1].toLowerCase());
                      
                      if (monthIndex !== -1) {
                         // DD-MMM-YY or DD-MMM-YYYY
                         let year = parts[2];
                         if (year.length === 2) {
                           year = `20${year}`;
                         }
                         bookingDateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                      } else if (parts[0].length === 4) {
                         // YYYY-MM-DD
                         bookingDateStr = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
                      } else if (parts[2].length === 4 || parseInt(parts[0]) > 12) {
                         // DD-MM-YYYY or DD-MM-YY
                         let year = parts[2];
                         if (year.length === 2) {
                           year = `20${year}`;
                         }
                         bookingDateStr = `${year}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                      } else {
                         // Assume MM-DD-YYYY or MM-DD-YY
                         let year = parts[2];
                         if (year.length === 2) {
                           year = `20${year}`;
                         }
                         bookingDateStr = `${year}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
                      }
                    }
                    const parsedDate = new Date(bookingDateStr);
                    if (!isNaN(parsedDate.getTime())) {
                      bookingDate = parsedDate.toISOString();
                    }
                  }

                  return {
                    id: `BKG-IMP-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 9)}`,
                    tlBookingNumber,
                    enquiryNo: row.ENQUIRYNO || "",
                    orderNum,
                    locCd,
                    customerName: row.CUSTOMERNAME || "Unknown",
                    cityDesc: row.CITYDESC || "",
                    modelDesc: row.MODELDESC || "",
                    fuelDesc: row.FUELDESC || "",
                    variantCd: row.VARIANTCD || "",
                    variantDesc: row.VARIANTDESC || "",
                    colorCode: row.COLORCODE || "",
                    colorDesc: row.COLORDESC || "",
                    teamLeadName: row.TEAMLEADNAME || row.TLNAME || "",
                    salesManCd: row.SALESMANCD || "",
                    empName: row.EMPNAME || row.DSENAME || "",
                    district: row.DISTRICT || "",
                    
                    customerId: `CUST-IMP-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 9)}`,
                    customer: {
                      id: `CUST-IMP-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 9)}`,
                      name: row.CUSTOMERNAME || "Unknown",
                      phone: row.PHONE || "N/A",
                      email: row.EMAIL || "N/A",
                      address: row.CITYDESC || row.ADDRESS || "N/A",
                    },
                    vehicle: {
                      model: row.MODELDESC || row.VEHICLEMODEL || "Unknown",
                      variant: row.VARIANTDESC || row.VARIANT || "Unknown",
                      color: row.COLORDESC || row.COLOR || "Unknown",
                      vin: String(row.VIN || row.VEHICLEIDENTIFICATIONNUMBER || "").trim(),
                      chassis: String(row.CHASSIS || row.CHASIS || row.CHASSISNO || row.CHASSISNUMBER || "").trim(),
                      engineNo: String(row.ENGINE || row.ENGINENO || row.ENGINENUMBER || "").trim(),
                    },
                    salesExec: row.EMPNAME || row.DSENAME || "Unknown",
                    dseName: row.EMPNAME || row.DSENAME || "Unknown",
                    tlName: row.TEAMLEADNAME || row.TLNAME || "Unknown",
                    status: "DMS Booking Entry",
                    bookingDate: bookingDate,
                    retailDate: row.RETAILDATE || row.RETAIL_DATE || row.RETAIL || null,
                    expectedDelivery: new Date(Date.now() + 15 * 86400000).toISOString(),
                    logs: [
                      {
                        id: `LOG-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 9)}`,
                        stage: "DMS Booking Entry",
                        updatedBy: currentUser?.name || "System Import",
                        updatedAt: new Date().toISOString(),
                        comments: "Imported from CSV",
                      },
                    ],
                  };
                });
              try {
                await addBookings(newBookings);
                setImportMessage({ type: 'success', text: `Successfully imported/updated ${newBookings.length} bookings.` });
              } catch (err: any) {
                setImportMessage({ type: 'error', text: err.message || "Failed to import bookings." });
              }
              setTimeout(() => setImportMessage(null), 5000);
            } else {
              // Bulk update for other roles
              let successCount = 0;
              let errorCount = 0;
              
              const normalizedData = results.data.map((row: any) => {
                const normalizedRow: any = {};
                for (const key in row) {
                  if (Object.prototype.hasOwnProperty.call(row, key)) {
                    const cleanKey = key.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
                    normalizedRow[cleanKey] = row[key];
                    normalizedRow[key] = row[key];
                  }
                }
                return normalizedRow;
              });

              for (const row of normalizedData as any[]) {
                const orderNum = String(row.ORDERNUM || row.ORDERNO || row.ORDERNUMBER || row.SONO || row.SONUMBER || row.TLBOOKINGNUMBER || "").trim();
                if (!orderNum) continue;
                
                const booking = bookings.find(b => b.orderNum === orderNum || b.tlBookingNumber === orderNum);
                if (!booking) {
                  errorCount++;
                  continue;
                }

                // Check if user has access to update this booking's current stage
                if (!ROLE_ACCESS[role].includes(booking.status)) {
                  errorCount++;
                  continue;
                }

                const metadata: any = {};
                if (row.INVOICENUMBER || row.INVNO) metadata.invoiceNumber = row.INVOICENUMBER || row.INVNO;
                if (row.FINANCEREFERENCE) metadata.financeReference = row.FINANCEREFERENCE;
                if (row.INSURANCEPOLICYNUMBER) metadata.insurancePolicyNumber = row.INSURANCEPOLICYNUMBER;
                if (row.RTOREGISTRATIONNUMBER) metadata.rtoRegistrationNumber = row.RTOREGISTRATIONNUMBER;
                if (row.DMSNUMBER) metadata.dmsNumber = row.DMSNUMBER;

                await updateBookingStage(booking.id, row.COMMENTS || "Bulk updated via CSV", metadata);
                successCount++;
              }
              
              if (errorCount > 0) {
                setImportMessage({ type: 'error', text: `Successfully updated ${successCount} bookings. Failed to update ${errorCount} bookings (Not found or no permission).` });
              } else {
                setImportMessage({ type: 'success', text: `Successfully updated ${successCount} bookings.` });
              }
              setTimeout(() => setImportMessage(null), 5000);
            }
          } catch (error) {
            console.error("Import error:", error);
            setImportMessage({ type: 'error', text: "An error occurred during import. Please check the file format." });
            setTimeout(() => setImportMessage(null), 5000);
          } finally {
            // Reset file input
            e.target.value = '';
          }
        },
      });
    }
  };

  const handleRetailUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          try {
            const headers = results.meta.fields || [];
            const retailData = results.data
              .map((row: any) => {
                // Normalize keys by removing all non-alphanumeric characters and converting to uppercase
                const normalizedRow: any = {};
                for (const key in row) {
                  if (Object.prototype.hasOwnProperty.call(row, key)) {
                    const cleanKey = key.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
                    normalizedRow[cleanKey] = row[key];
                    normalizedRow[key] = row[key]; // Keep original
                  }
                }
                return normalizedRow;
              })
              .filter((row: any) => row.ORDERNO || row.ORDERNUM || row.ORDERNUMBER || row.SONO || row.SONUMBER || row.BOOKINGNO || row.TLBOOKINGNUMBER)
              .map((row: any) => {
                let locCd = String(row.LOCCD || row.LOCATIONCODE || row.BRANCH || row.BRANCHCODE || "").trim();
                if (currentUser?.branch?.code) {
                  locCd = currentUser.branch.code;
                }
                return {
                  orderNum: String(row.ORDERNO || row.ORDERNUM || row.ORDERNUMBER || row.SONO || row.SONUMBER || row.BOOKINGNO || row.TLBOOKINGNUMBER || "").trim(),
                  locCd,
                  chassis: String(row.CHASSIS || row.CHASIS || row.CHASSISNO || row.CHASSISNUMBER || "").trim(),
                  engine: String(row.ENGINE || row.ENGINENO || row.ENGINENUMBER || "").trim(),
                  invNo: String(row.INVNO || row.INVOICENO || row.INVOICENUMBER || row.INVOICE || "").trim(),
                  vin: String(row.VIN || row.VEHICLEIDENTIFICATIONNUMBER || "").trim(),
                  retailDate: String(row.RETAILDATE || row.INVDT || row.INVOICEDATE || "").trim()
                };
              });

            if (retailData.length > 0) {
              const token = localStorage.getItem("token");
              const res = await fetch("/api/retail-data", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "x-user-role": role,
                  "x-user-email": currentUser?.email || "",
                  ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify(retailData),
              });

              if (res.ok) {
                setImportMessage({ type: 'success', text: `Successfully imported ${retailData.length} retail records.` });
                await refreshData();
              } else {
                const errorData = await res.json().catch(() => ({}));
                setImportMessage({ type: 'error', text: errorData.message || "Failed to import retail data." });
              }
            } else {
              const headerStr = headers.slice(0, 10).join(", ") + (headers.length > 10 ? "..." : "");
              setImportMessage({ type: 'error', text: `No valid retail data found. Found columns: ${headerStr}. Please ensure it has an Order Number column.` });
            }
          } catch (error) {
            console.error("Retail import error:", error);
            setImportMessage({ type: 'error', text: "An error occurred during retail import." });
          } finally {
            e.target.value = '';
            setTimeout(() => setImportMessage(null), 5000);
          }
        }
      });
    }
  };

  const downloadTemplate = () => {
    let templateData: any[] = [];
    let filename = "import_template.csv";

    if (role === "DMS" || role === "Admin") {
      templateData = [{
        "ENQUIRY NO": "ENQ-12345",
        "ORDER_NUM": "ORD-12345",
        "CUSTOMER_NAME": "John Doe",
        "CITY_DESC": "City Name",
        "MODEL_DESC": "Swift",
        "FUEL_DESC": "Petrol",
        "VARIANT_CD": "VXI",
        "VARIANT_DESC": "VXI",
        "COLOR_CODE": "WHT",
        "COLOR_DESC": "Pearl White",
        "TEAM_LEAD_NAME": "TL001",
        "SALES_MAN_CD": "SE001",
        "EMP_NAME": "DSE001",
        "DISTRICT": "District Name",
        "Phone": "9876543210",
        "Email": "john@example.com",
        "BookingDate": format(new Date(), "yyyy-MM-dd")
      }];
      filename = "booking_creation_template.csv";
    } else if (role === "Cashier") {
      templateData = [{ OrderNum: "ORD-12345", InvoiceNumber: "INV-12345", Comments: "Payment verified" }];
      filename = "cashier_update_template.csv";
    } else if (role === "Finance") {
      templateData = [{ OrderNum: "ORD-12345", FinanceReference: "FIN-98765", Comments: "Finance approved" }];
      filename = "finance_update_template.csv";
    } else if (role === "Insurance") {
      templateData = [{ OrderNum: "ORD-12345", InsurancePolicyNumber: "POL-55555", Comments: "Insurance done" }];
      filename = "insurance_update_template.csv";
    } else if (role === "RTO") {
      templateData = [{ OrderNum: "ORD-12345", RTORegistrationNumber: "TN-01-AB-1234", Comments: "Registration complete" }];
      filename = "rto_update_template.csv";
    } else {
      templateData = [{ OrderNum: "ORD-12345", Comments: "Stage updated" }];
      filename = `${role.toLowerCase()}_update_template.csv`;
    }

    const csv = Papa.unparse(templateData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleNewBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    let orderNum = newBooking.tlBookingNumber.trim();
    if (!orderNum) {
      orderNum = `ORD${new Date().getFullYear()}-${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`;
    }
    
    const locCd = newBooking.locCd.trim();
    const tlBookingNumber = locCd ? `${locCd}-${orderNum}` : orderNum;

    // Check for duplicate based on orderNum AND locCd
    const isDuplicate = bookings.some((b) => b.orderNum === orderNum && b.locCd === locCd);
    if (isDuplicate) {
      setFormError(`Order number ${orderNum} already exists for branch ${locCd || 'Unknown'}.`);
      return;
    }

    const bookingToAdd: Booking = {
      id: `BKG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      tlBookingNumber: tlBookingNumber,
      orderNum: orderNum,
      locCd: locCd || undefined,
      customerId: `CUST-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      customer: {
        id: `CUST-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: newBooking.customerName,
        phone: newBooking.customerPhone || "N/A",
        email: "N/A",
        address: "N/A",
      },
      vehicle: {
        model: newBooking.model,
        variant: newBooking.variant || "N/A",
        color: newBooking.color || "N/A",
      },
      salesExec: newBooking.dseName,
      dseName: newBooking.dseName,
      tlName: newBooking.tlName,
      status: "DMS Booking Entry",
      bookingDate: new Date(newBooking.bookingDate).toISOString(),
      expectedDelivery: new Date(Date.now() + 15 * 86400000).toISOString(),
      logs: [
        {
          id: `LOG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          stage: "DMS Booking Entry",
          updatedBy: role,
          updatedAt: new Date().toISOString(),
          comments: "Manual Booking Created",
        },
      ],
    };

    try {
      await addBookings([bookingToAdd]);
      setIsNewBookingOpen(false);
      setNewBooking({
        tlBookingNumber: "",
        customerName: "",
        customerPhone: "",
        model: "",
        variant: "",
        color: "",
        dseName: "",
        tlName: "",
        locCd: currentUser?.branch?.code || "",
        bookingDate: new Date().toISOString().split("T")[0],
      });
    } catch (err: any) {
      setFormError(err.message || "Failed to add booking");
    }
  };

  const getStatusColor = (status: BookingStatus) => {
    if (status === "Completed") return "bg-green-500";
    if (status === "Delivery Process") return "bg-blue-500";
    if (status === "DMS Booking Entry") return "bg-yellow-500";
    return "bg-slate-500";
  };

  const exportSingleBookingReport = (booking: Booking) => {
    // Generate a detailed timeline report for a single booking
    const csvData = booking.logs.map(log => {
      return {
        "Order Number": booking.orderNum || booking.tlBookingNumber,
        "Customer Name": booking.customer.name,
        "Vehicle Model": booking.vehicle.model,
        "VIN": booking.vehicle.vin || "-",
        "Chassis Number": booking.vehicle.chassis || "-",
        "Engine Number": booking.vehicle.engineNo || "-",
        "Invoice Number": booking.invoiceNumber || "-",
        "Stage": log.stage,
        "Action By (Role/User)": log.updatedBy,
        "Date & Time": safeFormatDate(log.updatedAt, "dd MMM yyyy, hh:mm a"),
        "Comments": log.comments || "-",
        "Metadata": log.metadata ? JSON.stringify(log.metadata) : "-"
      };
    });

    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `booking_report_${booking.orderNum || booking.tlBookingNumber}_${format(new Date(), "yyyyMMdd_HHmm")}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportMasterReport = () => {
    if (!masterReportFromDate || !masterReportToDate) {
      alert("Please select both From and To dates.");
      return;
    }

    const start = new Date(masterReportFromDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(masterReportToDate);
    end.setHours(23, 59, 59, 999);

    const filteredBookings = bookings.filter(b => {
      const bDate = new Date(b.bookingDate);
      return bDate >= start && bDate <= end;
    });

    if (filteredBookings.length === 0) {
      alert("No bookings found in this date range.");
      return;
    }

    const calculateAging = (logs: any[]) => {
      if (!logs || logs.length === 0) return "0d 0h 0m";
      const start = new Date(logs[0].updatedAt);
      const completedLog = logs.find(l => l.stage === "Completed" || l.stage === "PSF Completed");
      const end = completedLog ? new Date(completedLog.updatedAt) : new Date();
      const diffMs = end.getTime() - start.getTime();
      const totalMinutes = Math.floor(diffMs / (1000 * 60));
      const days = Math.floor(totalMinutes / (60 * 24));
      const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
      const minutes = totalMinutes % 60;
      return `${days}d ${hours}h ${minutes}m`;
    };

    const csvData = filteredBookings.map(b => {
      const row: any = {
        "Order Number": b.orderNum || b.tlBookingNumber,
        "Customer Name": b.customer?.name || b.customerName || "-",
        "Customer Phone": b.customer?.phone || "-",
        "Vehicle Model": b.vehicle?.model || b.modelDesc || "-",
        "Vehicle Variant": b.vehicle?.variant || b.variantDesc || "-",
        "Vehicle Color": b.vehicle?.color || b.colorDesc || "-",
        "VIN": b.vehicle?.vin || "-",
        "Chassis Number": b.vehicle?.chassis || "-",
        "Engine Number": b.vehicle?.engineNo || "-",
        "Invoice Number": b.invoiceNumber || "-",
        "DSE Name": b.dseName || "-",
        "TL Name": b.tlName || "-",
        "Current Status": b.status || "-",
        "Pending Reason": b.pendingReason || "-",
        "Booking Date": safeFormatDate(b.bookingDate, "dd MMM yyyy"),
        "Total Aging": calculateAging(b.logs || [])
      };

      WORKFLOW_STAGES.forEach(stage => {
        const log = (b.logs || []).find(l => l.stage === stage);
        if (log) {
          row[`${stage} - Action By`] = log.updatedBy || "-";
          row[`${stage} - Date & Time`] = safeFormatDate(log.updatedAt, "dd MMM yyyy, hh:mm a");
          row[`${stage} - Comments`] = log.comments || "-";
          if (log.metadata && typeof log.metadata === 'object' && Object.keys(log.metadata).length > 0) {
            row[`${stage} - Details`] = Object.entries(log.metadata).map(([k, v]) => `${k}: ${v}`).join(", ");
          } else {
            row[`${stage} - Details`] = "-";
          }
        } else {
          row[`${stage} - Action By`] = "-";
          row[`${stage} - Date & Time`] = "-";
          row[`${stage} - Comments`] = "-";
          row[`${stage} - Details`] = "-";
        }
      });

      return row;
    });

    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `Master_Report_${masterReportFromDate}_to_${masterReportToDate}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setIsMasterReportOpen(false);
  };

  const canUpdateStage = (status: BookingStatus) => {
    if (role === "Admin") return true;
    return ROLE_ACCESS[role] && ROLE_ACCESS[role].includes(status);
  };

  const handleUpdateStage = async () => {
    if (selectedBooking) {
      try {
        await updateBookingStage(selectedBooking.id, comments || "Stage updated", stageMetadata);
        setComments("");
        setStageMetadata({});
        setSelectedBooking(null);
      } catch (err: any) {
        alert(err.message || "Failed to update stage");
      }
    }
  };

  const handleUpdatePendingReason = async () => {
    if (selectedBooking) {
      try {
        await updatePendingReason(selectedBooking.id, pendingReasonInput);
        setPendingReasonInput("");
        setSelectedBooking(null);
      } catch (err: any) {
        alert(err.message || "Failed to update pending reason");
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-3xl font-bold tracking-tight">Bookings</h2>
        <div className="flex items-center gap-2">
          {(role === "DMS" || role === "Admin") && (
            <Dialog open={isNewBookingOpen} onOpenChange={setIsNewBookingOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="h-4 w-4" /> New Booking
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Manual Booking</DialogTitle>
                </DialogHeader>
                  <form onSubmit={handleNewBookingSubmit} className="space-y-4 py-4">
                    {formError && <div className="text-red-500 text-sm font-medium bg-red-50 p-3 rounded-md border border-red-200">{formError}</div>}
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="tlBookingNumber" className="text-slate-700">Order Number</Label>
                        <Input
                          id="tlBookingNumber"
                          placeholder="e.g. 12345 (Auto-generated if empty)"
                          value={newBooking.tlBookingNumber}
                          onChange={(e) => setNewBooking({ ...newBooking, tlBookingNumber: e.target.value })}
                          className="bg-slate-50"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="locCd" className="text-slate-700">Branch Code (LOC_CD)</Label>
                        <Input
                          id="locCd"
                          placeholder="e.g. BR001"
                          value={newBooking.locCd}
                          onChange={(e) => setNewBooking({ ...newBooking, locCd: e.target.value })}
                          className="bg-slate-50"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="customerName" className="text-slate-700">Customer Name <span className="text-red-500">*</span></Label>
                        <Input
                          id="customerName"
                          required
                          placeholder="Enter customer name"
                          value={newBooking.customerName}
                          onChange={(e) => setNewBooking({ ...newBooking, customerName: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="customerPhone" className="text-slate-700">Customer Phone</Label>
                        <Input
                          id="customerPhone"
                          placeholder="Enter phone number"
                          value={newBooking.customerPhone}
                          onChange={(e) => setNewBooking({ ...newBooking, customerPhone: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="model" className="text-slate-700">Vehicle Model <span className="text-red-500">*</span></Label>
                        <Input
                          id="model"
                          required
                          placeholder="e.g. Swift"
                          value={newBooking.model}
                          onChange={(e) => setNewBooking({ ...newBooking, model: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="variant" className="text-slate-700">Variant</Label>
                        <Input
                          id="variant"
                          placeholder="e.g. VXI"
                          value={newBooking.variant}
                          onChange={(e) => setNewBooking({ ...newBooking, variant: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="color" className="text-slate-700">Color</Label>
                        <Input
                          id="color"
                          placeholder="e.g. Pearl White"
                          value={newBooking.color}
                          onChange={(e) => setNewBooking({ ...newBooking, color: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="dseName" className="text-slate-700">DSE Name/Code <span className="text-red-500">*</span></Label>
                        <Input
                          id="dseName"
                          required
                          placeholder="Sales Executive"
                          value={newBooking.dseName}
                          onChange={(e) => setNewBooking({ ...newBooking, dseName: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="tlName" className="text-slate-700">TL Name/Code <span className="text-red-500">*</span></Label>
                        <Input
                          id="tlName"
                        required
                        placeholder="Team Leader"
                        value={newBooking.tlName}
                        onChange={(e) => setNewBooking({ ...newBooking, tlName: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bookingDate" className="text-slate-700">Booking Date <span className="text-red-500">*</span></Label>
                    <Input
                      id="bookingDate"
                      type="date"
                      required
                      value={newBooking.bookingDate}
                      onChange={(e) => setNewBooking({ ...newBooking, bookingDate: e.target.value })}
                    />
                  </div>
                  
                  <div className="pt-4">
                    <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                      Create Booking
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}

          <div className="flex gap-2">
            <Button variant="outline" className="gap-2" onClick={downloadTemplate}>
              <FileDown className="h-4 w-4" /> Download Template
            </Button>
            <div className="relative">
              <Input
                type="file"
                accept=".csv"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                onChange={handleFileUpload}
              />
              <Button variant="outline" className="gap-2">
                <Upload className="h-4 w-4" /> Import CSV
              </Button>
            </div>
            {(role === "DMS" || role === "Admin") && (
              <div className="relative">
                <Input
                  type="file"
                  accept=".csv"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  onChange={handleRetailUpload}
                />
                <Button variant="outline" className="gap-2 bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100">
                  <Upload className="h-4 w-4" /> Import Retail Report
                </Button>
              </div>
            )}
            {importMessage && (
              <div className={`flex items-center px-4 py-2 rounded-md text-sm font-medium ${importMessage.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                {importMessage.type === 'success' ? <CheckCircle2 className="h-4 w-4 mr-2" /> : <AlertCircle className="h-4 w-4 mr-2" />}
                {importMessage.text}
              </div>
            )}
          </div>
          <Button variant="outline" className="gap-2" onClick={() => {
            // Filter export bookings based on role
            let exportBookings = filteredBookings;
            if (role !== "Admin" && role !== "DMS") {
              exportBookings = filteredBookings.filter(b => 
                (ROLE_ACCESS[role] && ROLE_ACCESS[role].includes(b.status)) ||
                b.logs.some(log => log.updatedBy === currentUser?.name) ||
                b.tlName === currentUser?.name ||
                b.dseName === currentUser?.name
              );
            }

            // Check if there are any bookings to export
            if (exportBookings.length === 0) {
              alert("No bookings to export for your account.");
              return;
            }
            
            // Map the booking data to a format suitable for CSV
            const csvData = exportBookings.map(b => {
              const lastLog = b.logs && b.logs.length > 0 ? b.logs[b.logs.length - 1] : null;
              const timeStamp = lastLog ? safeFormatDate(lastLog.updatedAt, "dd MMM yyyy, hh:mm a") : safeFormatDate(b.bookingDate, "dd MMM yyyy, hh:mm a");

              const calculateAging = (logs: any[]) => {
                if (!logs || logs.length === 0) return "0d";
                const start = new Date(logs[0].updatedAt);
                const completedLog = logs.find(l => l.stage === "Completed" || l.stage === "PSF Completed");
                const end = completedLog ? new Date(completedLog.updatedAt) : new Date();
                const diffMs = end.getTime() - start.getTime();
                return `${Math.floor(diffMs / (1000 * 60 * 60 * 24))} days`;
              };

              return {
                "Order Number": b.orderNum || b.tlBookingNumber,
                "Customer Name": b.customer.name,
                "Customer Phone": b.customer.phone,
                "Vehicle Model": b.vehicle.model,
                "Vehicle Variant": b.vehicle.variant,
                "Vehicle Color": b.vehicle.color,
                "VIN": b.vehicle.vin || "-",
                "Chassis Number": b.vehicle.chassis || "-",
                "Engine Number": b.vehicle.engineNo || "-",
                "Invoice Number": b.invoiceNumber || "-",
                "DSE Name": b.dseName,
                "TL Name": b.tlName,
                "Status": b.status,
                "Pending Reason": b.pendingReason || "-",
                "Booking Date": safeFormatDate(b.bookingDate, "dd MMM yyyy"),
                "Aging": calculateAging(b.logs),
                "Last Updated Time Stamp": timeStamp
              };
            });
            
            // Convert JSON data to CSV format using PapaParse
            // JSON data va CSV format ku mathurom
            const csv = Papa.unparse(csvData);
            
            // Create a Blob object to hold the CSV data
            // Download pandrathuku oru file object (Blob) create pandrom
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            
            // Create a temporary anchor link to trigger the download
            // Download trigger panna oru temporary link create pandrom
            const link = document.createElement("a");
            const url = URL.createObjectURL(blob);
            link.setAttribute("href", url);
            
            // Set the downloaded file name with current date and time
            // File name la current date & time add panni set pandrom
            link.setAttribute("download", `bookings_export_${format(new Date(), "yyyyMMdd_HHmm")}.csv`);
            link.style.visibility = 'hidden';
            
            // Append link, click it to download, and remove it
            // Link a click panni download start aana odane remove pannidrom
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }}>
            <FileDown className="h-4 w-4" /> Export CSV
          </Button>
          
          {role === "Admin" && (
            <Dialog open={isMasterReportOpen} onOpenChange={setIsMasterReportOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
                  <FileDown className="h-4 w-4 mr-2" /> Master Report
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Download Master Report</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label>From Date</Label>
                    <Input type="date" value={masterReportFromDate} onChange={e => setMasterReportFromDate(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>To Date</Label>
                    <Input type="date" value={masterReportToDate} onChange={e => setMasterReportToDate(e.target.value)} />
                  </div>
                </div>
                <Button onClick={handleExportMasterReport} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white">
                  Download Report
                </Button>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-5">
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="w-full sm:w-[200px]">
              <Select value={selectedLocCd} onValueChange={setSelectedLocCd}>
                <SelectTrigger className="bg-white border-slate-200 shadow-sm">
                  <SelectValue placeholder="Branch Code" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Branches</SelectItem>
                  {uniqueLocCds.map(loc => (
                    <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
              <Input
                placeholder="Search by Order No, Customer, or Vehicle..."
                className="pl-9 bg-white border-slate-200 shadow-sm"
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>
            <div className="w-full sm:w-[200px]">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="bg-white border-slate-200 shadow-sm">
                  <SelectValue placeholder="Filter by Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Statuses</SelectItem>
                  {WORKFLOW_STAGES.map((stage) => (
                    <SelectItem key={stage} value={stage}>
                      {stage}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-full sm:w-[150px]">
              <Select value={monthFilter} onValueChange={setMonthFilter}>
                <SelectTrigger className="bg-white border-slate-200 shadow-sm">
                  <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Months</SelectItem>
                  {months.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-full sm:w-[120px]">
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger className="bg-white border-slate-200 shadow-sm">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Years</SelectItem>
                  {years.map((y) => (
                    <SelectItem key={y} value={y.toString()}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {(role === "Admin" || role === "DMS") && selectedBookingIds.length > 0 && (
              <div className="flex items-center gap-2 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100 shadow-sm">
                <span className="text-sm font-medium text-blue-700">{selectedBookingIds.length} selected</span>
                <Button variant="ghost" size="sm" className="h-8 text-blue-600 hover:text-blue-800 hover:bg-blue-100/50" onClick={() => setSelectedBookingIds([])}>Clear</Button>
                <Dialog open={isBulkDeleteDialogOpen} onOpenChange={setIsBulkDeleteDialogOpen}>
                  <DialogTrigger asChild>
                    <Button 
                      variant="destructive" 
                      size="sm"
                      className="gap-2 h-8 shadow-sm" 
                    >
                      <Trash2 className="h-4 w-4" /> Delete Selected
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Confirm Bulk Deletion</DialogTitle>
                    </DialogHeader>
                    <div className="py-4">
                      <p className="text-slate-600">Are you sure you want to delete <span className="font-bold text-red-600">{selectedBookingIds.length}</span> selected bookings? This action cannot be undone.</p>
                      <p className="text-xs text-slate-500 mt-2">Note: Only bookings matching your current filters were selected if you used "Select All".</p>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setIsBulkDeleteDialogOpen(false)}>Cancel</Button>
                      <Button variant="destructive" onClick={handleBulkDelete}>Delete All Selected</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-600 uppercase bg-slate-50/80 border-b border-slate-200 sticky top-0 backdrop-blur-sm">
                <tr>
                  {(role === "Admin" || role === "DMS") && (
                    <th className="px-5 py-4 w-10">
                      <input 
                        type="checkbox" 
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-colors"
                        checked={filteredBookings.length > 0 && selectedBookingIds.length === filteredBookings.length}
                        onChange={(e) => handleSelectAll(e.target.checked)}
                      />
                    </th>
                  )}
                  <th className="px-5 py-4 font-medium">Order No.</th>
                  <th className="px-5 py-4 font-medium">Branch</th>
                  <th className="px-5 py-4 font-medium">Customer</th>
                  <th className="px-5 py-4 font-medium">Vehicle</th>
                  <th className="px-5 py-4 font-medium">DSE / TL</th>
                  <th className="px-5 py-4 font-medium">Date</th>
                  <th className="px-5 py-4 font-medium">Status</th>
                  <th className="px-5 py-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((booking) => (
                  <tr key={booking.id} className={`transition-colors hover:bg-slate-50 ${selectedBookingIds.includes(booking.id) ? 'bg-blue-50/50' : ''}`}>
                    {(role === "Admin" || role === "DMS") && (
                      <td className="px-5 py-4">
                        <input 
                          type="checkbox" 
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-colors"
                          checked={selectedBookingIds.includes(booking.id)}
                          onChange={(e) => handleSelectBooking(booking.id, e.target.checked)}
                        />
                      </td>
                    )}
                    <td className="px-5 py-4 font-semibold text-slate-900">{booking.orderNum || booking.tlBookingNumber}</td>
                    <td className="px-5 py-4 text-sm text-slate-600">{booking.locCd || "-"}</td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-900">{booking.customer.name}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{booking.customer.phone}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-900">{booking.vehicle.model} - {booking.vehicle.variant}</div>
                      <div className="text-xs text-slate-600">{booking.vehicle.color}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-900">{booking.dseName}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{booking.tlName}</div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{safeFormatDate(booking.bookingDate, "dd MMM yyyy")}</td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col gap-1.5">
                        <Badge className={`${getStatusColor(booking.status)} text-white border-transparent w-fit shadow-sm`}>
                          {booking.status}
                        </Badge>
                        {booking.pendingReason && (
                          <span className="text-xs text-amber-600 font-medium flex items-center gap-1.5 bg-amber-50 px-2 py-1 rounded-md w-fit">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span className="truncate max-w-[150px]">Pending: {booking.pendingReason}</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {role === "Admin" && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" onClick={() => exportSingleBookingReport(booking)} title="Download Timeline Report">
                            <FileDown className="h-4 w-4" />
                          </Button>
                        )}
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50" onClick={() => {
                              setSelectedBooking(booking);
                              setPendingReasonInput(booking.pendingReason || "");
                            }} title="View Details">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          {selectedBooking?.id === booking.id && (
                            <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto bg-slate-50/50">
                            <DialogHeader className="pb-4 border-b">
                              <div className="flex items-center justify-between pr-6">
                                <div>
                                  <DialogTitle className="text-2xl font-bold text-slate-900">
                                    Booking #{booking.orderNum || booking.tlBookingNumber}
                                  </DialogTitle>
                                  <p className="text-sm text-slate-600 mt-1">
                                    Created on {safeFormatDate(booking.bookingDate, "dd MMM yyyy")}
                                  </p>
                                </div>
                                <div className="flex items-center gap-4">
                                  {role === "Admin" && (
                                    <Button variant="outline" size="sm" onClick={() => exportSingleBookingReport(booking)} className="text-blue-600 border-blue-200 hover:bg-blue-50">
                                      <FileDown className="w-4 h-4 mr-2" />
                                      Timeline Report
                                    </Button>
                                  )}
                                  <Badge className={`${getStatusColor(booking.status)} text-white px-3 py-1 text-sm border-transparent`}>
                                    {booking.status}
                                  </Badge>
                                </div>
                              </div>
                            </DialogHeader>
                            
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 py-6">
                              {/* Left Column: Details */}
                              <div className="lg:col-span-1 space-y-6">
                                {/* Customer Card */}
                                <Card className="shadow-sm border-slate-200">
                                  <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-semibold text-slate-800 flex items-center">
                                      <User className="w-4 h-4 mr-2 text-slate-600" />
                                      Customer Details
                                    </CardTitle>
                                  </CardHeader>
                                  <CardContent className="space-y-4">
                                    <div className="grid grid-cols-1 gap-3">
                                      <div>
                                        <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Name</p>
                                        <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.customer.name}</p>
                                      </div>
                                      <div>
                                        <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Phone</p>
                                        <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.customer.phone}</p>
                                      </div>
                                      {booking.customer.email && (
                                        <div>
                                          <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Email</p>
                                          <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.customer.email}</p>
                                        </div>
                                      )}
                                      {booking.customer.address && (
                                        <div>
                                          <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Address</p>
                                          <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.customer.address}</p>
                                        </div>
                                      )}
                                    </div>
                                  </CardContent>
                                </Card>

                                {/* Vehicle Card */}
                                <Card className="shadow-sm border-slate-200">
                                  <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-semibold text-slate-800 flex items-center">
                                      <Car className="w-4 h-4 mr-2 text-slate-600" />
                                      Vehicle Details
                                    </CardTitle>
                                  </CardHeader>
                                  <CardContent className="space-y-4">
                                    <div className="grid grid-cols-2 gap-3">
                                      <div className="col-span-2">
                                        <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Model</p>
                                        <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.vehicle.model}</p>
                                      </div>
                                      <div className="col-span-2">
                                        <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Variant</p>
                                        <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.vehicle.variant}</p>
                                      </div>
                                      {booking.vehicle.color && (
                                        <div>
                                          <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Color</p>
                                          <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.vehicle.color}</p>
                                        </div>
                                      )}
                                      {(() => {
                                        const invoiceStageIndex = WORKFLOW_STAGES.indexOf("Invoice Generation");
                                        const currentStageIndex = WORKFLOW_STAGES.indexOf(booking.status);
                                        const hasReachedInvoice = currentStageIndex >= invoiceStageIndex || booking.logs?.some(l => WORKFLOW_STAGES.indexOf(l.stage) >= invoiceStageIndex);
                                        return hasReachedInvoice ? (
                                          <>
                                            {booking.vehicle.vin && (
                                              <div className="col-span-1">
                                                <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">VIN</p>
                                                <p className="text-sm font-medium text-slate-900 mt-0.5 font-mono">{booking.vehicle.vin}</p>
                                              </div>
                                            )}
                                            {booking.vehicle.chassis && (
                                              <div className="col-span-1">
                                                <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Chassis No.</p>
                                                <p className="text-sm font-medium text-slate-900 mt-0.5 font-mono">{booking.vehicle.chassis}</p>
                                              </div>
                                            )}
                                            {booking.vehicle.engineNo && (
                                              <div className="col-span-1">
                                                <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Engine No.</p>
                                                <p className="text-sm font-medium text-slate-900 mt-0.5 font-mono">{booking.vehicle.engineNo}</p>
                                              </div>
                                            )}
                                          </>
                                        ) : null;
                                      })()}
                                    </div>
                                  </CardContent>
                                </Card>

                                {/* Stage Details Card */}
                                {(booking.dmsNumber || booking.invoiceNumber || booking.financeReference || booking.insurancePolicyNumber || booking.rtoRegistrationNumber) && (
                                  <Card className="shadow-sm border-slate-200">
                                    <CardHeader className="pb-3">
                                      <CardTitle className="text-sm font-semibold text-slate-800 flex items-center">
                                        <Activity className="w-4 h-4 mr-2 text-slate-600" />
                                        Stage Details
                                      </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                      <div className="grid grid-cols-1 gap-3">
                                        {booking.dmsNumber && (
                                          <div>
                                            <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">ORDER NUMBER</p>
                                            <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.dmsNumber}</p>
                                          </div>
                                        )}
                                        <div>
                                          <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Aging</p>
                                          <p className="text-sm font-medium text-slate-900 mt-0.5">
                                            {(() => {
                                              if (!booking.logs || booking.logs.length === 0) return "0d";
                                              const start = new Date(booking.logs[0].updatedAt);
                                              const completedLog = booking.logs.find(l => l.stage === "Completed" || l.stage === "PSF Completed");
                                              const end = completedLog ? new Date(completedLog.updatedAt) : new Date();
                                              const diffMs = end.getTime() - start.getTime();
                                              return `${Math.floor(diffMs / (1000 * 60 * 60 * 24))} days`;
                                            })()}
                                          </p>
                                        </div>
                                        {(() => {
                                          const invoiceStageIndex = WORKFLOW_STAGES.indexOf("Invoice Generation");
                                          const currentStageIndex = WORKFLOW_STAGES.indexOf(booking.status);
                                          const hasReachedInvoice = currentStageIndex >= invoiceStageIndex || booking.logs?.some(l => WORKFLOW_STAGES.indexOf(l.stage) >= invoiceStageIndex);
                                          return hasReachedInvoice && booking.invoiceNumber ? (
                                            <div>
                                              <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Invoice Number</p>
                                              <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.invoiceNumber}</p>
                                            </div>
                                          ) : null;
                                        })()}
                                        {booking.financeReference && (
                                          <div>
                                            <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Finance Reference</p>
                                            <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.financeReference}</p>
                                          </div>
                                        )}
                                        {booking.insurancePolicyNumber && (
                                          <div>
                                            <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Insurance Policy</p>
                                            <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.insurancePolicyNumber}</p>
                                          </div>
                                        )}
                                        {booking.rtoRegistrationNumber && (
                                          <div>
                                            <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">RTO Reg Number</p>
                                            <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.rtoRegistrationNumber}</p>
                                          </div>
                                        )}
                                      </div>
                                    </CardContent>
                                  </Card>
                                )}

                                {/* Sales Team Card */}
                                <Card className="shadow-sm border-slate-200">
                                  <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-semibold text-slate-800 flex items-center">
                                      <Users className="w-4 h-4 mr-2 text-slate-600" />
                                      Sales Team
                                    </CardTitle>
                                  </CardHeader>
                                  <CardContent className="space-y-4">
                                    <div className="grid grid-cols-1 gap-3">
                                      <div>
                                        <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">DSE</p>
                                        <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.dseName}</p>
                                      </div>
                                      <div>
                                        <p className="text-xs font-medium text-slate-600 uppercase tracking-wider">Team Leader</p>
                                        <p className="text-sm font-medium text-slate-900 mt-0.5">{booking.tlName}</p>
                                      </div>
                                    </div>
                                  </CardContent>
                                </Card>
                              </div>

                              {/* Right Column: Workflow Timeline */}
                              <div className="lg:col-span-2">
                                <Card className="shadow-sm border-slate-200 h-full">
                                  <CardHeader className="pb-4 border-b">
                                    <CardTitle className="text-lg font-semibold text-slate-800 flex items-center">
                                      <Activity className="w-5 h-5 mr-2 text-slate-600" />
                                      Workflow Progress
                                    </CardTitle>
                                  </CardHeader>
                                  <CardContent className="pt-6">
                                    <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-slate-200 before:via-slate-200 before:to-transparent">
                                      {WORKFLOW_STAGES.map((stage, index) => {
                                        const log = booking.logs.find((l) => l.stage === stage);
                                        const isCurrent = booking.status === stage;
                                        const isPast = booking.logs.some((l) => l.stage === stage) && !isCurrent;
                                        
                                        if (!isPast && !isCurrent && index > WORKFLOW_STAGES.indexOf(booking.status) + 1) {
                                          return null; // Hide future stages beyond the next one
                                        }

                                        return (
                                          <div key={stage} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                                            <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 bg-white shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10 ${isPast ? 'border-emerald-500 text-emerald-500 bg-emerald-50' : isCurrent ? 'border-blue-600 text-blue-600 bg-blue-50' : 'border-slate-200 text-slate-500'}`}>
                                              {isPast ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                                            </div>
                                            <div className={`w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-5 rounded-xl border shadow-sm transition-all ${isCurrent ? 'border-blue-200 bg-blue-50/50 ring-1 ring-blue-100' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                                              <div className="flex items-center justify-between space-x-2 mb-2">
                                                <div className={`font-semibold text-base ${isCurrent ? 'text-blue-700' : 'text-slate-800'}`}>{stage}</div>
                                                {log && <time className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-1 rounded-md">{safeFormatDate(log.updatedAt, "dd MMM, HH:mm")}</time>}
                                              </div>
                                              
                                              {isCurrent && booking.pendingReason && (
                                                <div className="mt-2 mb-3 flex items-start space-x-2 text-sm text-amber-800 bg-amber-100 p-3 rounded-md border border-amber-200">
                                                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                                                  <div>
                                                    <p className="font-semibold text-amber-900">Pending Reason:</p>
                                                    <p>{booking.pendingReason}</p>
                                                  </div>
                                                </div>
                                              )}

                                              {log && (
                                                <div className="mt-3 space-y-2">
                                                  {log.comments && (
                                                    <p className="text-sm text-slate-600 bg-slate-50 p-3 rounded-md border border-slate-100">
                                                      "{log.comments}"
                                                    </p>
                                                  )}
                                                  <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                                                    <div className="flex items-center">
                                                      <User className="w-3 h-3 mr-1" />
                                                      Processed by: <span className="font-medium text-slate-700 ml-1">{log.updatedBy}</span>
                                                    </div>
                                                    <Button 
                                                      variant="ghost" 
                                                      size="sm" 
                                                      className="h-6 px-2 text-[10px] text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                                      onClick={() => handleEditLog(log)}
                                                    >
                                                      <Pencil className="w-3 h-3 mr-1" /> Edit
                                                    </Button>
                                                  </div>
                                                </div>
                                              )}
                                              
                                              {isCurrent && canUpdateStage(stage) && stage !== "Completed" && (
                                                <div className="mt-5 space-y-3 border-t border-blue-100 pt-4">
                                                  <div className="space-y-2">
                                                    <label className="text-xs font-medium text-slate-700">Add Processing Notes</label>
                                                    <div className="flex flex-wrap gap-1.5 mb-2">
                                                      {(() => {
                                                        let options: string[] = [];
                                                        switch (stage) {
                                                          case "DMS Booking Entry":
                                                            options = ["Dms Booking Punched", "Dms Booking Not Punched"];
                                                            break;
                                                          case "Payment Verification":
                                                            options = ["Payment Received", "Part Payment Received", "Payment Pending"];
                                                            break;
                                                          case "Finance Login":
                                                            options = ["File Logged", "Query Raised", "Login Pending"];
                                                            break;
                                                          case "Bank Processing":
                                                            options = ["DO Received", "DO Pending", "Bank Query"];
                                                            break;
                                                          case "Invoice Generation":
                                                            options = ["Invoice Generated", "Stock Not Available", "Invoice Pending"];
                                                            break;
                                                          case "Insurance Punching":
                                                            options = ["Policy Punched", "Cover Note Issued", "Insurance Pending"];
                                                            break;
                                                          case "RTO Registration":
                                                            options = ["Tax Paid", "Reg Done", "RTO Pending"];
                                                            break;
                                                          case "Delivery Process":
                                                            options = ["Vehicle Ready", "Delivery Done", "Gate Pass Issued"];
                                                            break;
                                                          case "PSF":
                                                            options = ["Feedback Taken", "Customer Happy", "Follow-up Required"];
                                                            break;
                                                          default:
                                                            options = ["Processed", "Updated", "Verified"];
                                                        }
                                                        return options.map(opt => (
                                                          <Button 
                                                            key={opt}
                                                            size="sm" 
                                                            variant="outline" 
                                                            className={`text-[10px] h-7 px-2 ${opt.includes("Punched") || opt.includes("Received") || opt.includes("Done") || opt.includes("Generated") || opt.includes("Ready") ? 'border-blue-200 text-blue-600 hover:bg-blue-50' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                                                            onClick={() => setComments(opt)}
                                                          >
                                                            {opt}
                                                          </Button>
                                                        ));
                                                      })()}
                                                    </div>
                                                    <Input 
                                                      placeholder="Enter any comments or reference numbers..." 
                                                      value={comments}
                                                      onChange={(e) => setComments(e.target.value)}
                                                      className="text-sm bg-white border-slate-300 focus-visible:ring-blue-500"
                                                    />
                                                  </div>

                                                  {stage === "DMS Booking Entry" && (
                                                    <div className="space-y-2">
                                                      <label className="text-xs font-medium text-slate-700">ORDER NUMBER</label>
                                                      <Input 
                                                        placeholder="Enter ORDER NUMBER..." 
                                                        value={stageMetadata.dmsNumber || ""}
                                                        onChange={(e) => setStageMetadata({ ...stageMetadata, dmsNumber: e.target.value })}
                                                        className="text-sm bg-white border-slate-300 focus-visible:ring-blue-500"
                                                      />
                                                    </div>
                                                  )}

                                                  {stage === "Invoice Generation" && (
                                                    <div className="space-y-2">
                                                      <label className="text-xs font-medium text-slate-700">Invoice Number</label>
                                                      <Input 
                                                        placeholder="Enter Invoice Number..." 
                                                        value={stageMetadata.invoiceNumber || ""}
                                                        onChange={(e) => setStageMetadata({ ...stageMetadata, invoiceNumber: e.target.value })}
                                                        className="text-sm bg-white border-slate-300 focus-visible:ring-blue-500"
                                                      />
                                                    </div>
                                                  )}

                                                  {stage === "Finance Login" && (
                                                    <div className="space-y-2">
                                                      <label className="text-xs font-medium text-slate-700">Finance Reference</label>
                                                      <Input 
                                                        placeholder="Enter Finance Reference..." 
                                                        value={stageMetadata.financeReference || ""}
                                                        onChange={(e) => setStageMetadata({ ...stageMetadata, financeReference: e.target.value })}
                                                        className="text-sm bg-white border-slate-300 focus-visible:ring-blue-500"
                                                      />
                                                    </div>
                                                  )}

                                                  {stage === "Insurance Punching" && (
                                                    <div className="space-y-2">
                                                      <label className="text-xs font-medium text-slate-700">Insurance Policy Number</label>
                                                      <Input 
                                                        placeholder="Enter Policy Number..." 
                                                        value={stageMetadata.insurancePolicyNumber || ""}
                                                        onChange={(e) => setStageMetadata({ ...stageMetadata, insurancePolicyNumber: e.target.value })}
                                                        className="text-sm bg-white border-slate-300 focus-visible:ring-blue-500"
                                                      />
                                                    </div>
                                                  )}

                                                  {stage === "RTO Registration" && (
                                                    <div className="space-y-2">
                                                      <label className="text-xs font-medium text-slate-700">RTO Registration Number</label>
                                                      <Input 
                                                        placeholder="Enter RTO Reg Number..." 
                                                        value={stageMetadata.rtoRegistrationNumber || ""}
                                                        onChange={(e) => setStageMetadata({ ...stageMetadata, rtoRegistrationNumber: e.target.value })}
                                                        className="text-sm bg-white border-slate-300 focus-visible:ring-blue-500"
                                                      />
                                                    </div>
                                                  )}

                                                  <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-sm" onClick={handleUpdateStage}>
                                                    Mark as Completed & Proceed
                                                  </Button>
                                                  
                                                  <div className="space-y-2 pt-4 border-t border-slate-100">
                                                    <label className="text-xs font-medium text-slate-700">Delay Reason (If Pending)</label>
                                                    <div className="flex flex-wrap gap-1.5 mb-2">
                                                      {(() => {
                                                        let pendingOptions: string[] = [];
                                                        switch (stage) {
                                                          case "DMS Booking Entry":
                                                            pendingOptions = ["Customer Details Missing", "System Issue", "Approval Pending"];
                                                            break;
                                                          case "Payment Verification":
                                                            pendingOptions = ["Payment Not Reflected", "Cheque Bounce", "Partial Payment Only"];
                                                            break;
                                                          case "Finance Login":
                                                            pendingOptions = ["Documents Pending", "CIBIL Issue", "Customer Not Responding"];
                                                            break;
                                                          case "Bank Processing":
                                                            pendingOptions = ["Bank Server Down", "Query from Bank", "Field Investigation Pending"];
                                                            break;
                                                          case "Invoice Generation":
                                                            pendingOptions = ["Stock Not Available", "Price Mismatch", "System Error"];
                                                            break;
                                                          case "Insurance Punching":
                                                            pendingOptions = ["Portal Down", "Customer Details Mismatch", "Payment Pending for Insurance"];
                                                            break;
                                                          case "RTO Registration":
                                                            pendingOptions = ["Tax Payment Failed", "RTO Server Down", "Documents Missing"];
                                                            break;
                                                          case "Delivery Process":
                                                            pendingOptions = ["Accessory Fitment Pending", "Customer Postponed", "Vehicle PDI Failed"];
                                                            break;
                                                          case "PSF":
                                                            pendingOptions = ["Customer Not Reachable", "Customer Busy", "Issue Raised by Customer"];
                                                            break;
                                                          default:
                                                            pendingOptions = ["Awaiting Customer Response", "System Issue", "Internal Approval Pending"];
                                                        }
                                                        return pendingOptions.map(opt => (
                                                          <Button 
                                                            key={opt}
                                                            size="sm" 
                                                            variant="outline" 
                                                            className="text-[10px] h-7 px-2 border-amber-200 text-amber-700 hover:bg-amber-50"
                                                            onClick={() => setPendingReasonInput(opt)}
                                                          >
                                                            {opt}
                                                          </Button>
                                                        ));
                                                      })()}
                                                    </div>
                                                    <Input 
                                                      placeholder="Enter reason for delay..." 
                                                      value={pendingReasonInput}
                                                      onChange={(e) => setPendingReasonInput(e.target.value)}
                                                      className="text-sm bg-white border-slate-300 focus-visible:ring-amber-500"
                                                    />
                                                    <Button 
                                                      variant="outline" 
                                                      className="w-full border-amber-200 text-amber-700 hover:bg-amber-50" 
                                                      onClick={handleUpdatePendingReason}
                                                    >
                                                      Update Pending Reason
                                                    </Button>
                                                  </div>
                                                </div>
                                              )}
                                              {isCurrent && !canUpdateStage(stage) && stage !== "Completed" && (
                                                <div className="mt-4 flex items-start space-x-2 text-sm text-amber-700 bg-amber-50 p-3 rounded-md border border-amber-200">
                                                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                                                  <p>Waiting for <strong>{stage}</strong> team to process this step.</p>
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </CardContent>
                                </Card>
                              </div>
                            </div>
                          </DialogContent>
                        )}
                      </Dialog>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50" onClick={() => handleEditClick(booking)} title="Edit Booking">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {(role === "Admin" || role === "DMS") && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => handleDeleteClick(booking)} title="Delete Booking">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredBookings.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-600">
                      No bookings found matching your criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Edit Booking Dialog */}
      <Dialog open={isEditBookingOpen} onOpenChange={(open) => {
        setIsEditBookingOpen(open);
        if (!open) setBookingToEdit(null);
      }}>
        {bookingToEdit && (
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Edit Booking #{bookingToEdit.orderNum || bookingToEdit.tlBookingNumber}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleEditSubmit} className="space-y-6 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Customer Name</Label>
                  <Input
                    required
                    value={bookingToEdit.customer.name}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      customer: { ...bookingToEdit.customer, name: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Customer Phone</Label>
                  <Input
                    value={bookingToEdit.customer.phone || ""}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      customer: { ...bookingToEdit.customer, phone: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Vehicle Model</Label>
                  <Input
                    required
                    value={bookingToEdit.vehicle.model}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      vehicle: { ...bookingToEdit.vehicle, model: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Vehicle Variant</Label>
                  <Input
                    value={bookingToEdit.vehicle.variant || ""}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      vehicle: { ...bookingToEdit.vehicle, variant: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Vehicle Color</Label>
                  <Input
                    value={bookingToEdit.vehicle.color || ""}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      vehicle: { ...bookingToEdit.vehicle, color: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>VIN</Label>
                  <Input
                    value={bookingToEdit.vehicle.vin || ""}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      vehicle: { ...bookingToEdit.vehicle, vin: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Chassis No.</Label>
                  <Input
                    value={bookingToEdit.vehicle.chassis || ""}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      vehicle: { ...bookingToEdit.vehicle, chassis: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Engine No.</Label>
                  <Input
                    value={bookingToEdit.vehicle.engineNo || ""}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      vehicle: { ...bookingToEdit.vehicle, engineNo: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>DSE Name</Label>
                  <Input
                    required
                    value={bookingToEdit.dseName}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      dseName: e.target.value
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>TL Name</Label>
                  <Input
                    required
                    value={bookingToEdit.tlName}
                    onChange={(e) => setBookingToEdit({
                      ...bookingToEdit,
                      tlName: e.target.value
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Current Status</Label>
                  <Select 
                    value={bookingToEdit.status} 
                    onValueChange={(val) => setBookingToEdit({
                      ...bookingToEdit,
                      status: val
                    })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Status" />
                    </SelectTrigger>
                    <SelectContent>
                      {WORKFLOW_STAGES.map(stage => (
                        <SelectItem key={stage} value={stage}>{stage}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsEditBookingOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Save Changes</Button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* Delete Booking Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={(open) => {
        setIsDeleteDialogOpen(open);
        if (!open) setBookingToDelete(null);
      }}>
        {bookingToDelete && (
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle className="text-red-600 flex items-center">
                <AlertCircle className="w-5 h-5 mr-2" />
                Confirm Deletion
              </DialogTitle>
            </DialogHeader>
            <div className="py-4">
              <p className="text-slate-700">
                Are you sure you want to delete booking <strong>#{bookingToDelete.orderNum || bookingToDelete.tlBookingNumber}</strong>?
              </p>
              <p className="text-sm text-slate-600 mt-2">
                This action cannot be undone. This will permanently delete the booking and all associated logs.
              </p>
            </div>
            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={confirmDelete}>
                Delete Booking
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Log Edit Dialog */}
      <Dialog open={isEditLogOpen} onOpenChange={setIsEditLogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Pencil className="w-5 h-5 mr-2 text-blue-600" />
              Edit Log Entry
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateLog} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Comments</Label>
              <Input 
                value={logToEdit?.comments || ""} 
                onChange={e => setLogToEdit(prev => prev ? {...prev, comments: e.target.value} : null)} 
                className="focus-visible:ring-blue-500"
                placeholder="Enter comments..."
              />
            </div>
            {logToEdit?.metadata && Object.keys(logToEdit.metadata).length > 0 && (
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <Label className="text-sm font-semibold text-slate-900">Metadata Fields</Label>
                {Object.keys(logToEdit.metadata).map(key => (
                  <div key={key} className="space-y-1.5">
                    <Label className="text-xs font-medium text-slate-600 uppercase tracking-wider">{key.replace(/([A-Z])/g, ' $1').trim()}</Label>
                    <Input 
                      value={logToEdit.metadata[key] || ""} 
                      onChange={e => setLogToEdit(prev => {
                        if (!prev) return null;
                        return {
                          ...prev,
                          metadata: { ...prev.metadata, [key]: e.target.value }
                        };
                      })} 
                      className="text-sm focus-visible:ring-blue-500"
                    />
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setIsEditLogOpen(false)}>Cancel</Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-700">Update Log</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
