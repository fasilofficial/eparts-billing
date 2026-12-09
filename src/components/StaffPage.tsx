import { useState, useMemo } from "react";
import { PageHeader } from "@/components/DashboardLayout";
import { useStore, fmtDate, fmtMoney, type Staff, type Repair, type RepairItem } from "@/lib/store";
import {
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Phone,
  Mail,
  Award,
  Landmark,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/ConfirmProvider";
import { ImageLightbox } from "./ImageLightbox";
import { ExportExcelButton } from "@/components/admin/ExportExcelButton";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkActionBar } from "@/components/ui/BulkActionBar";

interface StaffFormData {
  branchId: string;
  name: string;
  phone: string;
  email: string;
  role: string;
  status: "Active" | "Inactive";
}

const emptyStaffForm = (defaultBranchId: string): StaffFormData => ({
  branchId: defaultBranchId,
  name: "",
  phone: "",
  email: "",
  role: "Technician",
  status: "Active",
});

export function StaffPage({ mode }: { mode: "admin" | "branch" }) {
  const {
    session,
    branches,
    staff,
    repairs,
    addStaff,
    updateStaff,
    deleteStaff,
    deleteStaffMembers,
    updateRepair,
  } = useStore();
  const confirm = useConfirm();

  const isAdmin = mode === "admin";
  const defaultBranchId = isAdmin
    ? session?.defaultBranchId || branches[0]?.id || ""
    : session?.branchId || "";

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [branchFilter, setBranchFilter] = useState(isAdmin ? "all" : defaultBranchId);
  const [statusFilter, setStatusFilter] = useState("all");
  const [staffFilter, setStaffFilter] = useState("all");
  const [datePeriod, setDatePeriod] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedStaff, setExpandedStaff] = useState<Record<string, boolean>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);
  const [lightbox, setLightbox] = useState<{
    isOpen: boolean;
    photos: string[];
    currentIndex: number;
  }>({
    isOpen: false,
    photos: [],
    currentIndex: 0,
  });

  const getPeriodDates = (period: string) => {
    const now = new Date();
    const format = (d: Date) => d.toLocaleDateString("sv-SE");
    switch (period) {
      case "today":
        return { from: format(now), to: format(now) };
      case "yesterday": {
        const y = new Date(now);
        y.setDate(y.getDate() - 1);
        return { from: format(y), to: format(y) };
      }
      case "week": {
        const start = new Date(now);
        const day = start.getDay();
        const diff = start.getDate() - day + (day === 0 ? -6 : 1);
        start.setDate(diff);
        return { from: format(start), to: format(now) };
      }
      case "month": {
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        return { from: format(start), to: format(now) };
      }
      case "year": {
        const start = new Date(now.getFullYear(), 0, 1);
        return { from: format(start), to: format(now) };
      }
      default:
        return { from: "", to: "" };
    }
  };

  const applyDatePeriod = (period: string) => {
    setDatePeriod(period);
    if (period === "all") {
      setDateFrom("");
      setDateTo("");
    } else if (period === "custom") {
      // Keep existing custom dates
    } else {
      const { from, to } = getPeriodDates(period);
      setDateFrom(from);
      setDateTo(to);
    }
  };

  const isInDateRange = (dateStr?: string, from?: string, to?: string) => {
    if (!dateStr) return false;
    const cleanDateStr = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr + "T12:00:00" : dateStr;
    const d = new Date(cleanDateStr);
    if (isNaN(d.getTime())) return false;
    if (from) {
      const fromD = new Date(from + "T00:00:00");
      if (d.getTime() < fromD.getTime()) return false;
    }
    if (to) {
      const toD = new Date(to + "T23:59:59.999");
      if (d.getTime() > toD.getTime()) return false;
    }
    return true;
  };

  const staffOptions = useMemo(() => {
    return staff.filter((s) => {
      if (!isAdmin && s.branchId !== defaultBranchId) return false;
      if (isAdmin && branchFilter !== "all" && s.branchId !== branchFilter) return false;
      return true;
    });
  }, [staff, isAdmin, branchFilter, defaultBranchId]);

  const filteredStaff = useMemo(() => {
    return staff.filter((s) => {
      if (!isAdmin && s.branchId !== defaultBranchId) return false;
      if (isAdmin && branchFilter !== "all" && s.branchId !== branchFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (staffFilter !== "all" && s.id !== staffFilter) return false;
      return true;
    });
  }, [staff, isAdmin, branchFilter, defaultBranchId, statusFilter, staffFilter]);

  const toggleExpand = (id: string) => {
    setExpandedStaff((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Helper to get workload (repair items assigned to a staff) based on assigned task date
  const getStaffWorkload = (staffId: string) => {
    const targetStaff = staff.find((s) => s.id === staffId);
    const workload: { repair: Repair; item: RepairItem }[] = [];
    repairs.forEach((repair) => {
      const assignedDate = repair.entryDate || repair.createdAt;
      if ((dateFrom || dateTo) && !isInDateRange(assignedDate, dateFrom, dateTo)) {
        return;
      }
      repair.items.forEach((item) => {
        const isAssigned =
          item.assignedToId === staffId ||
          (!item.assignedToId && targetStaff && item.assignedTo === targetStaff.name);
        if (isAssigned) {
          workload.push({ repair, item });
        }
      });
    });
    return workload;
  };

  const handleSave = async (data: StaffFormData) => {
    try {
      if (editing) {
        await updateStaff(editing.id, data);
        toast.success("Staff updated");
      } else {
        await addStaff(data);
        toast.success("Staff created");
      }
      setOpen(false);
      setEditing(null);
    } catch (e: any) {
      toast.error(e.message || "Failed to save staff");
    }
  };

  const scopedIds = useMemo(() => filteredStaff.map((s) => s.id), [filteredStaff]);
  const isAllSelected = filteredStaff.length > 0 && filteredStaff.every((s) => selectedIds.includes(s.id));
  const isSomeSelected = filteredStaff.some((s) => selectedIds.includes(s.id)) && !isAllSelected;

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds((prev) => prev.filter((id) => !scopedIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...scopedIds])));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleBulkDelete = async () => {
    const count = selectedIds.length;
    if (count === 0) return;
    if (
      !(await confirm({
        title: `Delete ${count} staff member${count > 1 ? "s" : ""}?`,
        description: `Are you sure you want to delete ${count} selected staff member${count > 1 ? "s" : ""}? This action cannot be undone.`,
      }))
    ) {
      return;
    }

    try {
      setIsDeletingBulk(true);
      await deleteStaffMembers(selectedIds);
      toast.success(`${count} staff member${count > 1 ? "s" : ""} deleted`);
      setSelectedIds([]);
    } catch (e: any) {
      toast.error(e.message || "Failed to delete selected staff members");
    } finally {
      setIsDeletingBulk(false);
    }
  };

  const handleDelete = async (s: Staff) => {
    if (
      !(await confirm({
        title: "Delete staff member?",
        description: `Are you sure you want to delete ${s.name}?`,
      }))
    )
      return;
    try {
      await deleteStaff(s.id);
      toast.success("Staff member removed");
      setSelectedIds((prev) => prev.filter((id) => id !== s.id));
    } catch (e: any) {
      toast.error(e.message || "Failed to delete staff");
    }
  };

  const handleItemStatusChange = async (
    repair: Repair,
    targetItem: RepairItem,
    newStatus: string,
  ) => {
    try {
      const updatedItems = repair.items.map((it) => {
        const isMatch =
          it.id && targetItem.id
            ? it.id === targetItem.id
            : it === targetItem ||
              (it.brand === targetItem.brand &&
                it.item === targetItem.item &&
                it.serialNumber === targetItem.serialNumber);
        return isMatch ? { ...it, status: newStatus } : it;
      });
      await updateRepair(repair.id, {
        branchId: repair.branchId,
        customerId: repair.customerId,
        customerName: repair.customerName,
        status: repair.status,
        entryDate: repair.entryDate,
        items: updatedItems,
      });
      toast.success(`${targetItem.brand} ${targetItem.item} status updated to ${newStatus}`);
    } catch (e: any) {
      toast.error(e.message || "Failed to update item status");
    }
  };

  const exportHeaders = [
    "Staff Name",
    "Role",
    "Branch",
    "Status",
    "Repair Number",
    "Customer Name",
    "Assigned Item",
    "Item Status",
    "Issues",
    "Assigned Date",
    "Due Date",
    "Repair Status",
  ];

  const exportRows = useMemo(() => {
    const rows: string[][] = [];
    filteredStaff.forEach((s) => {
      const branch = branches.find((b) => b.id === s.branchId);
      const workload = getStaffWorkload(s.id);
      if (workload.length === 0) {
        rows.push([
          s.name,
          s.role || "",
          branch ? branch.name : "",
          s.status,
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
        ]);
      } else {
        workload.forEach(({ repair, item }) => {
          rows.push([
            s.name,
            s.role || "",
            branch ? branch.name : "",
            s.status,
            repair.number,
            repair.customerName,
            `${item.brand} ${item.item}`,
            item.status || "Open",
            item.issues?.join(", ") || "-",
            fmtDate(repair.entryDate || repair.createdAt),
            item.expectedCompletionDate ? fmtDate(item.expectedCompletionDate) : "-",
            repair.status,
          ]);
        });
      }
    });
    return rows;
  }, [filteredStaff, branches, repairs, dateFrom, dateTo, staff]);

  return (
    <>
      <PageHeader
        eyebrow="Staff"
        title="Staff & Workload"
        description="Manage branch technicians and view repair item assignments"
        actions={
          <div className="flex gap-2">
            <ExportExcelButton
              filename="staff-workload-report"
              headers={exportHeaders}
              rows={exportRows}
            />
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm text-paper hover:opacity-90 cursor-pointer"
            >
              <Plus className="size-4" /> Add Staff
            </button>
          </div>
        }
      />

      <div className="mb-6 grid gap-3 sm:flex sm:flex-wrap sm:items-center">
        {isAdmin && (
          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setStaffFilter("all");
            }}
            className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
          >
            <option value="all">All branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        >
          <option value="all">All status</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
        <select
          value={staffFilter}
          onChange={(e) => setStaffFilter(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        >
          <option value="all">All staff</option>
          {staffOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.role})
            </option>
          ))}
        </select>

        <select
          value={datePeriod}
          onChange={(e) => applyDatePeriod(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        >
          <option value="all">All assigned dates</option>
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="week">This Week</option>
          <option value="month">This Month</option>
          <option value="year">This Year</option>
          <option value="custom">Custom Range</option>
        </select>

        {datePeriod === "custom" && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
            />
            <span className="text-muted-foreground text-xs">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </div>
        )}

        {datePeriod !== "all" && (
          <button
            type="button"
            onClick={() => applyDatePeriod("all")}
            className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground transition cursor-pointer"
            title="Reset date filter"
          >
            <X className="size-3.5" />
            Clear date
          </button>
        )}
        <div className="flex items-center gap-2 sm:ml-auto">
          {filteredStaff.length > 0 && (
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer hover:text-foreground">
              <Checkbox
                checked={isAllSelected ? true : isSomeSelected ? "indeterminate" : false}
                onCheckedChange={toggleSelectAll}
              />
              <span>Select all</span>
            </label>
          )}
          <div className="text-xs text-muted-foreground">
            {filteredStaff.length} staff members found
          </div>
        </div>
      </div>

      <BulkActionBar
        selectedCount={selectedIds.length}
        totalCount={filteredStaff.length}
        onClearSelection={() => setSelectedIds([])}
        onSelectAll={() => setSelectedIds(scopedIds)}
        onDelete={handleBulkDelete}
        isDeleting={isDeletingBulk}
        entityLabel="staff members"
        className="mb-4"
      />

      <div className="grid gap-4">
        {filteredStaff.map((s) => {
          const branch = branches.find((b) => b.id === s.branchId);
          const workload = getStaffWorkload(s.id);
          const activeWorkload = workload.filter(
            (w) =>
              (w.item.status || w.repair.status) !== "Delivered" &&
              (w.item.status || w.repair.status) !== "Cancelled",
          );
          const deliveredCount = workload.filter(
            (w) => (w.item.status || w.repair.status) === "Delivered",
          ).length;
          const staffRevenue = workload.reduce(
            (sum, w) =>
              (w.item.status || w.repair.status) === "Cancelled"
                ? sum
                : sum + (w.item.serviceCost || 0) + (w.item.partsCost || 0),
            0,
          );
          const isExpanded = !!expandedStaff[s.id];
          const isSelected = selectedIds.includes(s.id);

          return (
            <article
              key={s.id}
              className={`rounded-xl border bg-card p-5 shadow-soft transition ${
                isSelected
                  ? "border-primary/50 ring-2 ring-primary/20 bg-primary/5 dark:bg-primary/10"
                  : "border-border hover:shadow-soft"
              }`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="pt-2">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelect(s.id)}
                      aria-label={`Select ${s.name}`}
                    />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-2xl">{s.name}</h2>
                      <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground font-medium">
                        {s.role}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          s.status === "Active"
                            ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                            : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {s.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="size-3" /> {s.phone}
                        </span>
                      )}
                      {s.email && (
                        <span className="flex items-center gap-1">
                          <Mail className="size-3" /> {s.email}
                        </span>
                      )}
                      {branch && (
                        <span className="flex items-center gap-1 font-medium">
                          <Landmark className="size-3" /> {branch.name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4 sm:text-right">
                  <div className="flex items-center gap-4">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        Open
                      </div>
                      <div className="num text-base font-bold">{activeWorkload.length}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        Delivered
                      </div>
                      <div className="num text-base font-bold text-emerald-600">
                        {deliveredCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        Revenue
                      </div>
                      <div className="num text-base font-bold">{fmtMoney(staffRevenue)}</div>
                    </div>
                  </div>
                  <div className="flex gap-1 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(s);
                        setOpen(true);
                      }}
                      className="rounded-md p-1.5 hover:bg-accent cursor-pointer"
                      title="Edit staff"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s)}
                      className="rounded-md p-1.5 text-destructive hover:bg-accent cursor-pointer"
                      title="Delete staff"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Workload Section */}
              <div className="mt-4 border-t border-border/60 pt-4">
                <button
                  type="button"
                  onClick={() => toggleExpand(s.id)}
                  className="flex w-full items-center justify-between text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  <span className="flex items-center gap-2">
                    <Award className="size-4" />
                    {isExpanded
                      ? "Hide Assigned Tasks"
                      : datePeriod !== "all"
                        ? `View Assigned Tasks (${workload.length} in period)`
                        : `View Assigned Tasks (${workload.length})`}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="size-4" />
                  ) : (
                    <ChevronDown className="size-4" />
                  )}
                </button>

                {isExpanded && (
                  <div className="mt-3 grid gap-2">
                    {workload.map(({ repair, item }, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col gap-3 rounded-lg border border-border/70 bg-background px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold">{repair.number}</span>
                            <span className="text-muted-foreground font-medium">
                              {repair.customerName}
                            </span>
                          </div>
                          <div className="font-medium text-foreground">
                            {item.brand} {item.item}
                          </div>
                          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground pt-1">
                            <span>Issues: {item.issues.join(", ")}</span>
                            <span>· Assigned: {fmtDate(repair.entryDate || repair.createdAt)}</span>
                            {item.expectedCompletionDate && (
                              <span>· Due: {fmtDate(item.expectedCompletionDate)}</span>
                            )}
                          </div>
                          {item.photos && item.photos.length > 0 && (
                            <div className="mt-2.5 space-y-1">
                              <div className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                                Attached Photos:
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {item.photos.map((photo, pIdx) => {
                                  const isUrl = photo.startsWith("http");
                                  return isUrl ? (
                                    <button
                                      key={pIdx}
                                      type="button"
                                      onClick={() => {
                                        const urls = repair.items
                                          .flatMap((it) => it.photos)
                                          .filter((p) => p.startsWith("http"));
                                        const idx = urls.indexOf(photo);
                                        setLightbox({
                                          isOpen: true,
                                          photos: urls,
                                          currentIndex: idx >= 0 ? idx : 0,
                                        });
                                      }}
                                      className="block size-14 rounded-md border border-border overflow-hidden bg-muted hover:opacity-80 transition"
                                      title="Click to preview image"
                                    >
                                      <img src={photo} alt="" className="size-full object-cover" />
                                    </button>
                                  ) : (
                                    <span
                                      key={pIdx}
                                      className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-[10px] font-mono border border-border text-muted-foreground"
                                    >
                                      📄 {photo} (Legacy)
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs uppercase tracking-wider text-muted-foreground">
                            Item Status:
                          </span>
                          <select
                            value={item.status || "Open"}
                            onChange={(e) => handleItemStatusChange(repair, item, e.target.value)}
                            className="rounded-md border border-border bg-card px-2.5 py-1 text-xs font-semibold outline-none focus:border-ink"
                          >
                            <option>Open</option>
                            <option>In Progress</option>
                            <option>Waiting for Parts</option>
                            <option>Ready</option>
                            <option>Delivered</option>
                            <option>Cancelled</option>
                          </select>
                        </div>
                      </div>
                    ))}
                    {workload.length === 0 && (
                      <div className="text-xs text-muted-foreground py-4 text-center border border-dashed border-border rounded-lg bg-background">
                        {datePeriod !== "all"
                          ? "No tasks assigned to this staff member in the selected date range."
                          : "No tasks assigned to this staff member."}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}

        {filteredStaff.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
            No staff members found.
          </div>
        )}
      </div>

      {open && (
        <StaffDialog
          isAdmin={isAdmin}
          branches={branches}
          initial={editing}
          defaultBranchId={defaultBranchId}
          onClose={() => {
            setOpen(false);
            setEditing(null);
          }}
          onSave={handleSave}
        />
      )}

      <ImageLightbox
        isOpen={lightbox.isOpen}
        photos={lightbox.photos}
        currentIndex={lightbox.currentIndex}
        onClose={() => setLightbox((prev) => ({ ...prev, isOpen: false }))}
        onChangeIndex={(idx) => setLightbox((prev) => ({ ...prev, currentIndex: idx }))}
      />
    </>
  );
}

function StaffDialog({
  isAdmin,
  branches,
  initial,
  defaultBranchId,
  onClose,
  onSave,
}: {
  isAdmin: boolean;
  branches: { id: string; name: string }[];
  initial: Staff | null;
  defaultBranchId: string;
  onClose: () => void;
  onSave: (data: StaffFormData) => void;
}) {
  const [branchId, setBranchId] = useState(initial?.branchId ?? defaultBranchId);
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [role, setRole] = useState(initial?.role ?? "Technician");
  const [status, setStatus] = useState<"Active" | "Inactive">(initial?.status ?? "Active");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchId) {
      toast.error("Please select a branch");
      return;
    }
    if (!name.trim()) {
      toast.error("Please enter a name");
      return;
    }
    onSave({
      branchId,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      role: role.trim(),
      status,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-paper"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">
              {initial ? "Edit Profile" : "New Registration"}
            </div>
            <h2 className="font-display text-2xl">
              {initial ? "Edit staff member" : "Add staff member"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 hover:bg-accent text-muted-foreground hover:text-foreground"
          >
            <Plus className="size-4 rotate-45" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-4">
          {isAdmin && (
            <label className="grid gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Branch *
              </span>
              <select
                required
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              >
                <option value="">Select branch</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Full Name *
            </span>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. John Doe"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Role / Title
            </span>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Technician, Senior Repairman"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Phone Number
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +91 9876543210"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Email Address
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. john@erepair.in"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Status
            </span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "Active" | "Inactive")}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink font-medium"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </label>

          <div className="mt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-1/2 rounded-md border border-border px-4 py-2 text-sm hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="w-1/2 rounded-md bg-ink px-4 py-2 text-sm text-paper hover:opacity-90 font-medium"
            >
              {initial ? "Save changes" : "Register staff"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
