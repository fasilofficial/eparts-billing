import { useMemo, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/DashboardLayout";
import { useStore, fmtDate, fmtMoney, type Repair, type RepairItem, type IntakeReceipt } from "@/lib/store";
import { Pencil, Plus, Trash2, Wrench, X, SlidersHorizontal, Receipt, Link2, Phone, Lock, PackageCheck, Printer, Smartphone, ArrowRight, MessageCircle, Eye } from "lucide-react";
import { PatternLockInput } from "./PatternLockInput";
import { IntakeReceiptModal } from "./IntakeReceiptModal";
import { IntakeReceiptPrintModal } from "./IntakeReceiptDocument";
import {
  buildRepairStatusWhatsAppMessage,
  buildTechnicianJobWhatsAppMessage,
  sendWhatsAppMessage,
} from "@/lib/whatsapp";
import { toast } from "sonner";
import { useConfirm } from "@/components/ConfirmProvider";
import { supabase } from "@/lib/supabase";
import { ImageLightbox } from "./ImageLightbox";
import { Link, useNavigate } from "@tanstack/react-router";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkActionBar } from "@/components/ui/BulkActionBar";

import { DEFAULT_REPAIR_ISSUES, WARRANTY_OPTIONS } from "@/lib/repair-options";

const defaultIssues = DEFAULT_REPAIR_ISSUES;

const accessoryOptions = ["Battery", "Case", "SIM", "SD card", "Charger", "Other"];

const repairStatusList = [
  "Open",
  "In Progress",
  "Waiting for Parts",
  "Ready",
  "Delivered",
  "Cancelled",
];

const itemStatusColors: Record<string, string> = {
  Open: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/50",
  "In Progress":
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
  "Waiting for Parts":
    "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900/50",
  Ready:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
  Delivered:
    "bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-900/40 dark:text-slate-300 dark:border-slate-800/50",
  Cancelled:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
};

type DraftItem = RepairItem & { draftIssue: string; newFiles?: File[] };
type RepairFormData = {
  branchId: string;
  customerId?: string;
  customerName: string;
  status: string;
  entryDate?: string;
  items: RepairItem[];
};

const emptyItem = (): DraftItem => ({
  brand: "",
  item: "",
  quantity: 1,
  serialNumber: "",
  issues: [],
  issueDescription: "",
  photos: [],
  underWarranty: false,
  warrantyPeriod: "No Warranty",
  partsCost: undefined,
  serviceCost: undefined,
  assignedTo: "Unassigned",
  expectedCompletionDate: "",
  status: "Open",
  deviceLock: "",
  accessories: [],
  collectedBy: "",
  internalComponents: [],
  draftIssue: "",
});

export function RepairsPage({ mode }: { mode: "admin" | "branch" }) {
  const {
    session,
    branches,
    customers,
    repairs,
    addRepair,
    updateRepair,
    deleteRepair,
    deleteRepairs,
    intakeReceipts,
    updateIntakeReceipt,
    deleteIntakeReceipt,
    staff,
    shopSettings,
  } = useStore();
  const confirm = useConfirm();
  const isAdmin = mode === "admin";
  const defaultBranchId = isAdmin
    ? session?.defaultBranchId || branches[0]?.id || ""
    : session?.branchId || "";
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Repair | null>(null);
  const [viewing, setViewing] = useState<Repair | null>(null);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [printingIntake, setPrintingIntake] = useState<IntakeReceipt | null>(null);
  const [convertingIntake, setConvertingIntake] = useState<IntakeReceipt | null>(null);
  const [query, setQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState(isAdmin ? "all" : defaultBranchId);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [customerFilter, setCustomerFilter] = useState("all");
  const [modelFilter, setModelFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [datePeriod, setDatePeriod] = useState("all");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [expectedFrom, setExpectedFrom] = useState("");
  const [expectedTo, setExpectedTo] = useState("");
  const [amountMin, setAmountMin] = useState("");
  const [amountMax, setAmountMax] = useState("");
  const [lightbox, setLightbox] = useState<{
    isOpen: boolean;
    photos: string[];
    currentIndex: number;
  }>({
    isOpen: false,
    photos: [],
    currentIndex: 0,
  });

  const closeDialog = () => {
    setOpen(false);
    setEditing(null);
  };

  const activeStaff = useMemo(() => {
    return staff.filter((s) => {
      if (!isAdmin && s.branchId !== session?.branchId) return false;
      if (isAdmin && branchFilter !== "all" && s.branchId !== branchFilter) return false;
      return s.status === "Active";
    });
  }, [staff, isAdmin, branchFilter, session?.branchId]);

  const getPeriodDates = (period: string) => {
    const now = new Date();
    const format = (d: Date) => d.toLocaleDateString("sv-SE");
    switch (period) {
      case "today":
        return { from: format(now), to: format(now) };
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
      setCreatedFrom("");
      setCreatedTo("");
    } else if (period === "custom") {
      // Keep existing custom dates, or keep empty
    } else {
      const { from, to } = getPeriodDates(period);
      setCreatedFrom(from);
      setCreatedTo(to);
    }
  };

  const uniqueModels = useMemo(() => {
    const modelsSet = new Set<string>();
    repairs.forEach((repair) => {
      if (!isAdmin && repair.branchId !== session?.branchId) return;
      if (isAdmin && branchFilter !== "all" && repair.branchId !== branchFilter) return;

      repair.items.forEach((item) => {
        const fullName = `${item.brand} ${item.item}`.trim();
        if (fullName) {
          modelsSet.add(fullName);
        }
      });
    });
    return Array.from(modelsSet).sort((a, b) => a.localeCompare(b));
  }, [repairs, isAdmin, branchFilter, session?.branchId]);

  const scopedRepairs = useMemo(
    () =>
      repairs.filter((repair) => {
        if (!isAdmin && repair.branchId !== session?.branchId) return false;
        if (isAdmin && branchFilter !== "all" && repair.branchId !== branchFilter) return false;
        if (statusFilter !== "all") {
          const ticketMatches = repair.status === statusFilter;
          const itemMatches = repair.items.some(
            (item) => (item.status || "Open") === statusFilter,
          );
          if (!ticketMatches && !itemMatches) return false;
        }
        if (customerFilter !== "all" && repair.customerName !== customerFilter) return false;

        if (modelFilter !== "all") {
          const hasModelMatch = repair.items.some((item) => {
            const fullName = `${item.brand} ${item.item}`.trim();
            return fullName === modelFilter;
          });
          if (!hasModelMatch) return false;
        }

        if (assigneeFilter !== "all") {
          const hasAssigneeMatch = repair.items.some((item) => {
            if (assigneeFilter === "Unassigned") {
              return !item.assignedTo || item.assignedTo === "Unassigned";
            }
            return item.assignedToId === assigneeFilter || item.assignedTo === assigneeFilter;
          });
          if (!hasAssigneeMatch) return false;
        }

        if (createdFrom) {
          const t = new Date(repair.entryDate || repair.createdAt).getTime();
          if (t < new Date(createdFrom).getTime()) return false;
        }
        if (createdTo) {
          const t = new Date(repair.entryDate || repair.createdAt).getTime();
          if (t >= new Date(createdTo).getTime() + 86400000) return false;
        }

        if (expectedFrom || expectedTo) {
          const hasExpectedCompletionMatch = repair.items.some((item) => {
            if (!item.expectedCompletionDate) return false;
            const t = new Date(item.expectedCompletionDate).getTime();
            if (expectedFrom && t < new Date(expectedFrom).getTime()) return false;
            if (expectedTo && t >= new Date(expectedTo).getTime() + 86400000) return false;
            return true;
          });
          if (!hasExpectedCompletionMatch) return false;
        }

        const totalAmount = repair.items.reduce((sum, item) => sum + (item.serviceCost || 0), 0);
        if (amountMin && totalAmount < Number(amountMin)) return false;
        if (amountMax && totalAmount > Number(amountMax)) return false;

        const itemText = repair.items
          .map((item) => `${item.brand} ${item.item} ${item.serialNumber ?? ""}`)
          .join(" ");
        return `${repair.number} ${repair.customerName} ${itemText}`
          .toLowerCase()
          .includes(query.toLowerCase());
      }),
    [
      branchFilter,
      isAdmin,
      query,
      repairs,
      session?.branchId,
      statusFilter,
      customerFilter,
      modelFilter,
      assigneeFilter,
      createdFrom,
      createdTo,
      expectedFrom,
      expectedTo,
      amountMin,
      amountMax,
    ],
  );

  const scopedIds = useMemo(() => scopedRepairs.map((r) => r.id), [scopedRepairs]);
  const isAllSelected = scopedRepairs.length > 0 && scopedRepairs.every((r) => selectedIds.includes(r.id));
  const isSomeSelected = scopedRepairs.some((r) => selectedIds.includes(r.id)) && !isAllSelected;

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
        title: `Delete ${count} repair record${count > 1 ? "s" : ""}?`,
        description: `Are you sure you want to delete ${count} selected repair record${count > 1 ? "s" : ""}? This action cannot be undone.`,
      }))
    ) {
      return;
    }

    try {
      setIsDeletingBulk(true);
      await deleteRepairs(selectedIds);
      toast.success(`${count} repair record${count > 1 ? "s" : ""} deleted`);
      setSelectedIds([]);
    } catch (e: any) {
      toast.error(e.message || "Failed to delete selected repairs");
    } finally {
      setIsDeletingBulk(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Repairs"
        title="Repairs & Jobs"
        description="Create and track repair jobs with multiple devices, issues, photos, costs, and branch ownership."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIntakeOpen(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent sm:w-auto cursor-pointer"
            >
              <Smartphone className="size-4" /> Intake receipt
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setConvertingIntake(null);
                setOpen(true);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm text-paper hover:opacity-90 sm:w-auto cursor-pointer"
            >
              <Plus className="size-4" /> New repair
            </button>
          </div>
        }
      />

      {(() => {
        const hasExistingRepair = (rec: IntakeReceipt) => {
          if (rec.repairId && repairs.some((r) => r.id === rec.repairId)) return true;
          const recTime = new Date(rec.receivedAt || rec.createdAt).getTime();
          const recDay = new Date(rec.receivedAt || rec.createdAt).toDateString();
          const recName = rec.customerName.trim().toLowerCase();
          const recModel = rec.deviceModel.trim().toLowerCase();
          return repairs.some((r) => {
            if (r.branchId !== rec.branchId) return false;
            const sameCustomer =
              (rec.customerId && r.customerId === rec.customerId) ||
              r.customerName.trim().toLowerCase() === recName;
            if (!sameCustomer) return false;
            const repairTime = new Date(r.entryDate || r.createdAt).getTime();
            const sameOrLater =
              repairTime >= recTime - 3600_000 ||
              new Date(r.entryDate || r.createdAt).toDateString() === recDay;
            if (!sameOrLater) return false;
            return r.items.some((it) => {
              const itemModel = `${it.brand} ${it.item}`.trim().toLowerCase();
              const modelMatch =
                !recModel ||
                itemModel.includes(recModel) ||
                recModel.includes(it.item.trim().toLowerCase());
              const serialMatch =
                rec.serialNumber &&
                it.serialNumber &&
                it.serialNumber.trim().toLowerCase() === rec.serialNumber.trim().toLowerCase();
              return modelMatch || Boolean(serialMatch);
            });
          });
        };

        const pendingIntakes = intakeReceipts.filter(
          (rec) =>
            rec.status === "Pending Inspection" &&
            !hasExistingRepair(rec) &&
            (isAdmin ? branchFilter === "all" || rec.branchId === branchFilter : rec.branchId === session?.branchId),
        );
        if (pendingIntakes.length === 0) return null;
        return (
          <section className="mb-6 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-sm flex items-center gap-2">
                  <Smartphone className="size-4 text-amber-600" />
                  Pending Inspection ({pendingIntakes.length})
                </h2>
                <p className="text-xs text-muted-foreground">
                  Devices received with an intake receipt, awaiting inspection before creating a repair entry.
                </p>
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {pendingIntakes.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-lg border border-border bg-background p-3 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold">{rec.number}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {fmtDate(rec.receivedAt)}
                      </span>
                    </div>
                    <div className="mt-1 font-medium text-sm">
                      {[rec.deviceBrand, rec.deviceModel].filter(Boolean).join(" ")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {rec.customerName}
                      {rec.customerPhone ? ` · ${rec.customerPhone}` : ""}
                    </div>
                    {rec.conditionNotes && (
                      <div className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                        {rec.conditionNotes}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border">
                    <button
                      type="button"
                      onClick={() => setPrintingIntake(rec)}
                      className="inline-flex items-center gap-1 rounded border border-border bg-card px-2 py-1 text-xs hover:bg-accent cursor-pointer"
                    >
                      <Printer className="size-3" /> Print
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(null);
                        setConvertingIntake(rec);
                        setOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded bg-ink text-paper px-2.5 py-1 text-xs font-medium hover:opacity-90 cursor-pointer"
                    >
                      Convert to Repair <ArrowRight className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteIntakeReceipt(rec.id);
                          toast.success("Intake receipt removed");
                        } catch (e: any) {
                          toast.error(e.message || "Failed to delete");
                        }
                      }}
                      className="ml-auto rounded p-1 text-destructive hover:bg-accent cursor-pointer"
                      title="Delete intake receipt"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })()}

      <div className="mb-6 grid gap-3 sm:flex sm:flex-wrap sm:items-center">
        <input
          placeholder="Search repair number, customer, item..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full max-w-xs rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        />
        {isAdmin && (
          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setCustomerFilter("all");
              setAssigneeFilter("all");
            }}
            className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
          >
            <option value="all">All branches</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        )}
        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        >
          <option value="all">All assignees</option>
          <option value="Unassigned">Unassigned</option>
          {activeStaff.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        >
          <option value="all">All statuses</option>
          {["Open", "In Progress", "On Hold", "Completed", "Cancelled"].map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <select
          value={customerFilter}
          onChange={(e) => setCustomerFilter(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        >
          <option value="all">All customers</option>
          {customers.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={modelFilter}
          onChange={(e) => setModelFilter(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        >
          <option value="all">All device models</option>
          {uniqueModels.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={datePeriod}
          onChange={(e) => applyDatePeriod(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        >
          <option value="all">All time</option>
          <option value="today">Today</option>
          <option value="week">This Week</option>
          <option value="month">This Month</option>
          <option value="year">This Year</option>
          <option value="custom">Custom Range</option>
        </select>
        {datePeriod === "custom" && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={createdFrom}
              onChange={(e) => setCreatedFrom(e.target.value)}
              className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
            />
            <span className="text-muted-foreground text-xs">to</span>
            <input
              type="date"
              value={createdTo}
              onChange={(e) => setCreatedTo(e.target.value)}
              className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </div>
        )}
        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm font-semibold transition hover:bg-accent cursor-pointer"
        >
          <SlidersHorizontal className="size-4 text-muted-foreground" />
          Filter
          {(statusFilter !== "all" ||
            customerFilter !== "all" ||
            modelFilter !== "all" ||
            assigneeFilter !== "all" ||
            createdFrom ||
            createdTo ||
            expectedFrom ||
            expectedTo ||
            amountMin ||
            amountMax) && <span className="ml-1 flex size-2 rounded-full bg-ink animate-pulse" />}
        </button>
        <div className="flex items-center gap-2 sm:ml-auto">
          {scopedRepairs.length > 0 && (
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer hover:text-foreground">
              <Checkbox
                checked={isAllSelected ? true : isSomeSelected ? "indeterminate" : false}
                onCheckedChange={toggleSelectAll}
              />
              <span>Select all</span>
            </label>
          )}
          <div className="text-xs text-muted-foreground">
            {scopedRepairs.length} repairs
          </div>
        </div>
      </div>

      <BulkActionBar
        selectedCount={selectedIds.length}
        totalCount={scopedRepairs.length}
        onClearSelection={() => setSelectedIds([])}
        onSelectAll={() => setSelectedIds(scopedIds)}
        onDelete={handleBulkDelete}
        isDeleting={isDeletingBulk}
        entityLabel="repairs"
        className="mb-4"
      />

      <div className="grid gap-3">
        {scopedRepairs.map((repair) => {
          const branch = branches.find((b) => b.id === repair.branchId);
          const totalAmount = repair.items.reduce((sum, item) => sum + (item.serviceCost || 0), 0);
          const totalPartsCost = repair.items.reduce((sum, item) => sum + (item.partsCost || 0), 0);
          const totalProfit = totalAmount - totalPartsCost;
          const isSelected = selectedIds.includes(repair.id);
          return (
            <article
              key={repair.id}
              className={`rounded-xl border bg-card p-5 shadow-soft transition ${
                isSelected
                  ? "border-primary/50 ring-2 ring-primary/20 bg-primary/5 dark:bg-primary/10"
                  : "border-border hover:shadow-soft"
              }`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="pt-1.5">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelect(repair.id)}
                      aria-label={`Select ${repair.number}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-2xl">{repair.number}</h2>
                      <span className="rounded-md border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                        {repair.status}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      <Link
                        to={isAdmin ? "/admin/customers" : "/branch/customers"}
                        search={
                          repair.customerId
                            ? { customerId: repair.customerId }
                            : { q: repair.customerName }
                        }
                        className="font-semibold text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300 transition"
                        title={`View customer ${repair.customerName}`}
                      >
                        {repair.customerName}
                      </Link>{" "}
                      · {branch?.name ?? "Unknown branch"} ·{" "}
                      {fmtDate(repair.entryDate || repair.createdAt)}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-start justify-between gap-3 sm:block sm:text-right">
                  <div className="space-y-1 sm:space-y-1.5">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        Total Amount
                      </div>
                      <div className="num text-lg font-bold text-foreground">{fmtMoney(totalAmount)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        Parts Cost
                      </div>
                      <div className="num text-xs font-semibold text-muted-foreground">{fmtMoney(totalPartsCost)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        Profit
                      </div>
                      <div className={`num text-sm font-bold ${totalProfit >= 0 ? "text-emerald-600" : "text-destructive"}`}>
                        {fmtMoney(totalProfit)}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1 sm:mt-3 sm:justify-end">
                    {(() => {
                      const cust = customers.find((c) => c.id === repair.customerId);
                      return cust?.phone ? (
                        <a
                          href={`tel:${cust.phone}`}
                          className="rounded-md p-1.5 hover:bg-accent text-muted-foreground hover:text-foreground transition"
                          aria-label={`Call ${repair.customerName}`}
                          title={`Call ${cust.phone}`}
                        >
                          <Phone className="size-3.5" />
                        </a>
                      ) : null;
                    })()}
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/track/${encodeURIComponent(repair.number)}`;
                        navigator.clipboard?.writeText(url);
                        toast.success(`Tracking link copied: /track/${repair.number}`);
                      }}
                      className="rounded-md p-1.5 hover:bg-accent text-muted-foreground hover:text-foreground transition cursor-pointer"
                      aria-label={`Copy tracking link for ${repair.number}`}
                      title="Copy customer tracking link"
                    >
                      <Link2 className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        navigate({
                          to: isAdmin ? "/admin/billing" : "/branch/billing",
                          search: { repairId: repair.id },
                        })
                      }
                      className="rounded-md p-1.5 hover:bg-accent text-muted-foreground hover:text-foreground transition cursor-pointer"
                      aria-label={`Create bill for ${repair.number}`}
                      title="Create bill for this repair"
                    >
                      <Receipt className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewing(repair)}
                      className="rounded-md p-1.5 hover:bg-accent text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label={`View ${repair.number}`}
                      title="View repair details"
                    >
                      <Eye className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(repair);
                        setOpen(true);
                      }}
                      className="rounded-md p-1.5 hover:bg-accent cursor-pointer"
                      aria-label={`Edit ${repair.number}`}
                      title="Edit repair"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          !(await confirm({
                            title: "Delete repair record?",
                            description: `Are you sure you want to delete repair record ${repair.number}?`,
                          }))
                        )
                          return;
                        try {
                          await deleteRepair(repair.id);
                          toast.success("Repair deleted");
                          setSelectedIds((prev) => prev.filter((id) => id !== repair.id));
                        } catch (e: any) {
                          toast.error(e.message || "Failed to delete repair");
                        }
                      }}
                      className="rounded-md p-1.5 text-destructive hover:bg-accent cursor-pointer"
                      aria-label={`Delete ${repair.number}`}
                      title="Delete repair"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
              <div className="mt-4 grid gap-2">
                {repair.items.map((item, index) => (
                  <div
                    key={item.id ?? index}
                    className="rounded-md border border-border/70 bg-background px-3 py-2 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">
                          {item.brand} {item.item} x{item.quantity}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold border ${
                            itemStatusColors[item.status || "Open"] ||
                            "bg-muted text-muted-foreground border-border"
                          }`}
                        >
                          {item.status || "Open"}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">{item.assignedTo}</span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {item.issues.join(", ")}
                      {item.serialNumber && <span> · SN {item.serialNumber}</span>}
                      {item.collectedBy && <span> · Collected by {item.collectedBy}</span>}
                    </div>
                    {(item.deviceLock || (item.accessories && item.accessories.length > 0)) && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                        {item.deviceLock && (
                          <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 font-mono text-muted-foreground">
                            <Lock className="size-3" />
                            {item.deviceLock}
                          </span>
                        )}
                        {item.accessories && item.accessories.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-muted-foreground">
                            <PackageCheck className="size-3" />
                            {item.accessories.join(", ")}
                          </span>
                        )}
                      </div>
                    )}
                    {item.internalComponents && item.internalComponents.length > 0 && (
                      <div className="mt-1.5 text-[11px] text-muted-foreground">
                        Internal parts:{" "}
                        {item.internalComponents
                          .map((c) => `${c.name} (${fmtMoney(c.cost)})`)
                          .join(", ")}
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {(["Waiting for Parts", "Ready", "Delivered", "Cancelled"] as const).map(
                        (quickStatus) =>
                          (item.status || "Open") !== quickStatus && (
                            <button
                              key={quickStatus}
                              type="button"
                              onClick={async () => {
                                try {
                                  const nextItems = repair.items.map((it, i) =>
                                    i === index ? { ...it, status: quickStatus } : it,
                                  );
                                  await updateRepair(repair.id, {
                                    branchId: repair.branchId,
                                    customerId: repair.customerId,
                                    customerName: repair.customerName,
                                    status: repair.status,
                                    entryDate: repair.entryDate,
                                    items: nextItems,
                                  });
                                  toast.success(`Item marked ${quickStatus}`);
                                  if (
                                    shopSettings.waGatewayUrl &&
                                    shopSettings.waAutoNotifyCustomer &&
                                    (quickStatus === "Ready" || quickStatus === "Delivered")
                                  ) {
                                    const cust = customers.find((c) => c.id === repair.customerId);
                                    if (cust?.phone) {
                                      const trackUrl = `${window.location.origin}/track/${encodeURIComponent(repair.number)}`;
                                      const msg = buildRepairStatusWhatsAppMessage(
                                        repair,
                                        { ...item, status: quickStatus },
                                        shopSettings.shopName,
                                        trackUrl,
                                      );
                                      sendWhatsAppMessage(shopSettings, cust.phone, msg)
                                        .then(() => toast.success(`Customer notified on WhatsApp`))
                                        .catch((err: any) =>
                                          toast.error(err?.message || "Customer WhatsApp notification failed"),
                                        );
                                    }
                                  }
                                } catch (e: any) {
                                  toast.error(e.message || "Failed to update status");
                                }
                              }}
                              className="rounded border border-border/80 bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground transition cursor-pointer"
                            >
                              Mark {quickStatus}
                            </button>
                          ),
                      )}
                      {shopSettings.waGatewayUrl && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              const cust = customers.find((c) => c.id === repair.customerId);
                              const phone = cust?.phone || window.prompt("Enter customer WhatsApp number:");
                              if (!phone?.trim()) return;
                              try {
                                const trackUrl = `${window.location.origin}/track/${encodeURIComponent(repair.number)}`;
                                const msg = buildRepairStatusWhatsAppMessage(
                                  repair,
                                  item,
                                  shopSettings.shopName,
                                  trackUrl,
                                );
                                await sendWhatsAppMessage(shopSettings, phone, msg);
                                toast.success("Customer notified on WhatsApp");
                              } catch (err: any) {
                                toast.error(err.message || "Failed to send WhatsApp");
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition cursor-pointer"
                            title="Send status update to customer on WhatsApp"
                          >
                            <MessageCircle className="size-3" /> Notify Customer
                          </button>
                          {item.assignedTo && item.assignedTo !== "Unassigned" && (
                            <button
                              type="button"
                              onClick={async () => {
                                const tech = staff.find(
                                  (s) => s.id === item.assignedToId || s.name === item.assignedTo,
                                );
                                const phone =
                                  tech?.phone ||
                                  window.prompt(`Enter WhatsApp number for ${item.assignedTo}:`);
                                if (!phone?.trim()) return;
                                try {
                                  const msg = buildTechnicianJobWhatsAppMessage(
                                    repair,
                                    item,
                                    item.assignedTo,
                                    shopSettings.shopName,
                                  );
                                  await sendWhatsAppMessage(shopSettings, phone, msg);
                                  toast.success(`Technician ${item.assignedTo} notified on WhatsApp`);
                                } catch (err: any) {
                                  toast.error(err.message || "Failed to send WhatsApp");
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-50 dark:bg-sky-950/30 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-100 transition cursor-pointer"
                              title="Send job details to assigned technician on WhatsApp"
                            >
                              <MessageCircle className="size-3" /> Notify Tech
                            </button>
                          )}
                        </>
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
                ))}
              </div>
            </article>
          );
        })}
        {scopedRepairs.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
            No repairs yet.
          </div>
        )}
      </div>

      {viewing && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4 backdrop-blur-sm"
          onClick={() => setViewing(null)}
        >
          <div
            className="mx-auto my-6 w-full max-w-3xl rounded-xl border border-border bg-card p-6 shadow-paper space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                    Repair Ticket
                  </span>
                  <span className="rounded-md border border-border px-2 py-0.5 text-[11px] font-medium">
                    {viewing.status}
                  </span>
                </div>
                <h2 className="font-display text-2xl mt-0.5">{viewing.number}</h2>
                <div className="mt-1 text-xs text-muted-foreground">
                  <Link
                    to={isAdmin ? "/admin/customers" : "/branch/customers"}
                    search={
                      viewing.customerId
                        ? { customerId: viewing.customerId }
                        : { q: viewing.customerName }
                    }
                    onClick={() => setViewing(null)}
                    className="font-semibold text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700"
                  >
                    {viewing.customerName}
                  </Link>{" "}
                  · {branches.find((b) => b.id === viewing.branchId)?.name ?? "Unknown branch"} ·{" "}
                  {fmtDate(viewing.entryDate || viewing.createdAt)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewing;
                    setViewing(null);
                    setEditing(target);
                    setOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent cursor-pointer"
                >
                  <Pencil className="size-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = viewing.id;
                    setViewing(null);
                    navigate({
                      to: isAdmin ? "/admin/billing" : "/branch/billing",
                      search: { repairId: id },
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-ink text-paper px-3 py-1.5 text-xs font-medium hover:opacity-90 cursor-pointer"
                >
                  <Receipt className="size-3.5" /> Create Bill
                </button>
                <button
                  type="button"
                  onClick={() => setViewing(null)}
                  className="rounded-md p-1.5 hover:bg-accent cursor-pointer"
                  aria-label="Close"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {(() => {
              const totalAmt = viewing.items.reduce((s, it) => s + (it.serviceCost || 0), 0);
              const partsAmt = viewing.items.reduce((s, it) => s + (it.partsCost || 0), 0);
              const profitAmt = totalAmt - partsAmt;
              return (
                <div className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-muted/20 p-3 text-center">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Total Amount
                    </div>
                    <div className="num text-base font-bold">{fmtMoney(totalAmt)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Parts Cost
                    </div>
                    <div className="num text-base font-semibold text-muted-foreground">
                      {fmtMoney(partsAmt)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Profit
                    </div>
                    <div
                      className={`num text-base font-bold ${
                        profitAmt >= 0 ? "text-emerald-600" : "text-destructive"
                      }`}
                    >
                      {fmtMoney(profitAmt)}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="space-y-3">
              {viewing.items.map((item, idx) => (
                <div
                  key={item.id ?? idx}
                  className="rounded-lg border border-border bg-background p-4 space-y-2.5 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {item.brand} {item.item} ×{item.quantity}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          itemStatusColors[item.status || "Open"] ||
                          "bg-muted text-muted-foreground border-border"
                        }`}
                      >
                        {item.status || "Open"}
                      </span>
                      {item.underWarranty && (
                        <span className="rounded bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                          {item.warrantyPeriod && item.warrantyPeriod !== "No Warranty"
                            ? `Warranty: ${item.warrantyPeriod}`
                            : "Under Warranty"}
                        </span>
                      )}
                    </div>
                    <span className="num font-semibold">{fmtMoney(item.serviceCost || 0)}</span>
                  </div>

                  <div className="grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
                    <div>
                      Technician: <span className="text-foreground">{item.assignedTo || "Unassigned"}</span>
                    </div>
                    {item.collectedBy && (
                      <div>
                        Collected By: <span className="text-foreground">{item.collectedBy}</span>
                      </div>
                    )}
                    {item.serialNumber && (
                      <div>
                        Serial / IMEI: <span className="text-foreground font-mono">{item.serialNumber}</span>
                      </div>
                    )}
                    {item.expectedCompletionDate && (
                      <div>
                        Expected Completion:{" "}
                        <span className="text-foreground">{fmtDate(item.expectedCompletionDate)}</span>
                      </div>
                    )}
                    {item.deviceLock && (
                      <div>
                        Device Lock: <span className="text-foreground font-mono">{item.deviceLock}</span>
                      </div>
                    )}
                    {item.accessories && item.accessories.length > 0 && (
                      <div>
                        Accessories:{" "}
                        <span className="text-foreground">{item.accessories.join(", ")}</span>
                      </div>
                    )}
                  </div>

                  {item.issues.length > 0 && (
                    <div className="text-xs">
                      <span className="text-muted-foreground">Issues: </span>
                      <span>{item.issues.join(", ")}</span>
                    </div>
                  )}

                  {item.issueDescription && (
                    <div className="text-xs text-muted-foreground whitespace-pre-line">
                      {item.issueDescription}
                    </div>
                  )}

                  {item.internalComponents && item.internalComponents.length > 0 && (
                    <div className="text-xs text-muted-foreground">
                      Internal Components:{" "}
                      {item.internalComponents
                        .map((c) => `${c.name} (${fmtMoney(c.cost)})`)
                        .join(", ")}
                    </div>
                  )}

                  {item.photos && item.photos.some((p) => p.startsWith("http")) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {item.photos
                        .filter((p) => p.startsWith("http"))
                        .map((url, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => {
                              const urls = viewing.items
                                .flatMap((it) => it.photos)
                                .filter((p) => p.startsWith("http"));
                              setLightbox({
                                isOpen: true,
                                photos: urls,
                                currentIndex: Math.max(0, urls.indexOf(url)),
                              });
                            }}
                            className="size-14 rounded-md border border-border overflow-hidden bg-muted hover:opacity-80"
                          >
                            <img src={url} alt="" className="size-full object-cover" />
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {open && (
        <RepairDialog
          isAdmin={isAdmin}
          branches={branches}
          customers={customers}
          initial={
            editing ??
            (convertingIntake
              ? {
                  id: "",
                  number: "",
                  branchId: convertingIntake.branchId,
                  customerId: convertingIntake.customerId,
                  customerName: convertingIntake.customerName,
                  status: "Open",
                  createdAt: convertingIntake.receivedAt,
                  entryDate: convertingIntake.receivedAt,
                  items: [
                    {
                      brand: convertingIntake.deviceBrand || "",
                      item: convertingIntake.deviceModel,
                      quantity: 1,
                      serialNumber: convertingIntake.serialNumber,
                      issues: convertingIntake.issues ?? [],
                      issueDescription: convertingIntake.conditionNotes,
                      photos: [],
                      underWarranty: false,
                      assignedTo: "Unassigned",
                      status: "Open",
                      deviceLock: convertingIntake.deviceLock,
                      accessories: convertingIntake.accessories,
                      collectedBy: convertingIntake.collectedBy,
                    },
                  ],
                }
              : null)
          }
          defaultBranchId={defaultBranchId}
          onClose={() => {
            setConvertingIntake(null);
            closeDialog();
          }}
          onSave={async (data) => {
            try {
              if (editing) {
                await updateRepair(editing.id, data);
                toast.success("Repair updated");
                if (shopSettings.waGatewayUrl) {
                  const cust = customers.find((c) => c.id === data.customerId);
                  for (let idx = 0; idx < data.items.length; idx++) {
                    const nextItem = data.items[idx];
                    const prevItem = editing.items[idx];
                    const nextSt = nextItem.status || "Open";
                    const prevSt = prevItem?.status || "Open";
                    if (
                      shopSettings.waAutoNotifyCustomer &&
                      nextSt !== prevSt &&
                      (nextSt === "Ready" || nextSt === "Delivered") &&
                      cust?.phone
                    ) {
                      const trackUrl = `${window.location.origin}/track/${encodeURIComponent(editing.number)}`;
                      const msg = buildRepairStatusWhatsAppMessage(
                        { ...editing, ...data },
                        nextItem,
                        shopSettings.shopName,
                        trackUrl,
                      );
                      sendWhatsAppMessage(shopSettings, cust.phone, msg)
                        .then(() => toast.success("Customer notified on WhatsApp"))
                        .catch((err: any) =>
                          toast.error(err?.message || "Customer WhatsApp notification failed"),
                        );
                    }
                    if (
                      shopSettings.waAutoNotifyTech &&
                      nextItem.assignedTo &&
                      nextItem.assignedTo !== "Unassigned" &&
                      nextItem.assignedTo !== prevItem?.assignedTo
                    ) {
                      const tech = staff.find(
                        (s) => s.id === nextItem.assignedToId || s.name === nextItem.assignedTo,
                      );
                      if (tech?.phone) {
                        const msg = buildTechnicianJobWhatsAppMessage(
                          { ...editing, ...data },
                          nextItem,
                          nextItem.assignedTo,
                          shopSettings.shopName,
                        );
                        sendWhatsAppMessage(shopSettings, tech.phone, msg).catch((err: any) =>
                          toast.error(err?.message || "Technician WhatsApp notification failed"),
                        );
                      }
                    }
                  }
                }
              } else {
                const created = await addRepair(data);
                if (convertingIntake && created) {
                  await updateIntakeReceipt(convertingIntake.id, {
                    status: "Converted to Repair",
                    repairId: created.id,
                  });
                }
                if (created && shopSettings.waGatewayUrl && shopSettings.waAutoNotifyTech) {
                  for (const item of created.items) {
                    if (!item.assignedTo || item.assignedTo === "Unassigned") continue;
                    const tech = staff.find(
                      (s) => s.id === item.assignedToId || s.name === item.assignedTo,
                    );
                    if (tech?.phone) {
                      const msg = buildTechnicianJobWhatsAppMessage(
                        created,
                        item,
                        item.assignedTo,
                        shopSettings.shopName,
                      );
                      sendWhatsAppMessage(shopSettings, tech.phone, msg).catch((err: any) =>
                        toast.error(err?.message || "Technician WhatsApp notification failed"),
                      );
                    }
                  }
                }
                toast.success("Repair created");
              }
              setConvertingIntake(null);
              closeDialog();
            } catch (e: any) {
              toast.error(e.message || "Failed to save repair");
            }
          }}
        />
      )}

      {intakeOpen && (
        <IntakeReceiptModal
          isAdmin={isAdmin}
          defaultBranchId={defaultBranchId}
          onClose={() => setIntakeOpen(false)}
          onCreated={(receipt) => {
            setIntakeOpen(false);
            setPrintingIntake(receipt);
          }}
        />
      )}

      {printingIntake && (
        <IntakeReceiptPrintModal
          receipt={printingIntake}
          branch={branches.find((b) => b.id === printingIntake.branchId)}
          onClose={() => setPrintingIntake(null)}
        />
      )}

      <ImageLightbox
        isOpen={lightbox.isOpen}
        photos={lightbox.photos}
        currentIndex={lightbox.currentIndex}
        onClose={() => setLightbox((prev) => ({ ...prev, isOpen: false }))}
        onChangeIndex={(idx) => setLightbox((prev) => ({ ...prev, currentIndex: idx }))}
      />

      {filterOpen && (
        <FilterModal
          status={statusFilter}
          customer={customerFilter}
          model={modelFilter}
          assignee={assigneeFilter}
          datePeriod={datePeriod}
          createdFrom={createdFrom}
          createdTo={createdTo}
          expectedFrom={expectedFrom}
          expectedTo={expectedTo}
          amountMin={amountMin}
          amountMax={amountMax}
          customers={customers.filter((c) => {
            if (!isAdmin && c.branchId !== session?.branchId) return false;
            if (isAdmin && branchFilter !== "all" && c.branchId !== branchFilter) return false;
            return true;
          })}
          models={uniqueModels}
          activeStaff={activeStaff}
          onStatus={setStatusFilter}
          onCustomer={setCustomerFilter}
          onModel={setModelFilter}
          onAssignee={setAssigneeFilter}
          applyDatePeriod={applyDatePeriod}
          onCreatedFrom={(v) => {
            setCreatedFrom(v);
            setDatePeriod("custom");
          }}
          onCreatedTo={(v) => {
            setCreatedTo(v);
            setDatePeriod("custom");
          }}
          onExpectedFrom={setExpectedFrom}
          onExpectedTo={setExpectedTo}
          onAmountMin={setAmountMin}
          onAmountMax={setAmountMax}
          onClose={() => setFilterOpen(false)}
          onClear={() => {
            setStatusFilter("all");
            setCustomerFilter("all");
            setModelFilter("all");
            setAssigneeFilter("all");
            setDatePeriod("all");
            setCreatedFrom("");
            setCreatedTo("");
            setExpectedFrom("");
            setExpectedTo("");
            setAmountMin("");
            setAmountMax("");
          }}
        />
      )}
    </>
  );
}

function RepairDialog({
  isAdmin,
  branches,
  customers,
  initial,
  defaultBranchId,
  onClose,
  onSave,
}: {
  isAdmin: boolean;
  branches: { id: string; name: string }[];
  customers: { id: string; name: string; phone: string; branchId: string }[];
  initial: Repair | null;
  defaultBranchId: string;
  onClose: () => void;
  onSave: (data: RepairFormData) => void;
}) {
  const { staff } = useStore();
  const [branchId, setBranchId] = useState(initial?.branchId ?? defaultBranchId);
  const [customerQuery, setCustomerQuery] = useState(initial?.customerName ?? "");
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [status, setStatus] = useState(initial?.status ?? "Open");
  const [entryDate, setEntryDate] = useState(
    initial?.entryDate
      ? new Date(initial.entryDate).toLocaleDateString("sv-SE")
      : new Date().toLocaleDateString("sv-SE"),
  );
  const [items, setItems] = useState<DraftItem[]>(
    initial?.items.length
      ? initial.items.map((item) => ({ ...item, status: item.status || "Open", draftIssue: "" }))
      : [emptyItem()],
  );
  const [uploading, setUploading] = useState(false);

  const branchStaff = useMemo(() => {
    return staff.filter((s) => s.branchId === branchId && s.status === "Active");
  }, [staff, branchId]);

  const branchCustomers = customers.filter((customer) => customer.branchId === branchId);
  const selectedCustomer = customers.find((customer) => customer.id === customerId);
  const customerOptions = branchCustomers
    .filter((customer) =>
      `${customer.name} ${customer.phone}`.toLowerCase().includes(customerQuery.toLowerCase()),
    )
    .slice(0, 6);

  const updateItem = (index: number, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!branchId) {
      toast.error("Select a branch");
      return;
    }
    const customerName = selectedCustomer?.name || customerQuery.trim();
    if (!customerName) {
      toast.error("Select or type a customer");
      return;
    }

    if (
      items.some(
        (item) =>
          !item.brand.trim() || !item.item.trim() || item.issues.filter(Boolean).length === 0,
      )
    ) {
      toast.error("Every item needs brand, item name, and at least one issue");
      return;
    }

    setUploading(true);
    const toastId = toast.loading("Uploading images...");

    try {
      const cleanItems = await Promise.all(
        items.map(async ({ draftIssue, newFiles, ...item }) => {
          let photos = [...(item.photos || [])];

          if (newFiles && newFiles.length > 0) {
            const uploadPromises = newFiles.map(async (file) => {
              const fileExt = file.name.split(".").pop();
              const uniqueId = Math.random().toString(36).substring(2, 9);
              const fileName = `${uniqueId}-${Date.now()}.${fileExt}`;
              const filePath = `${fileName}`;

              const { error } = await supabase.storage
                .from("repairs")
                .upload(filePath, file, { cacheControl: "3600", upsert: false });

              if (error) throw error;

              const { data: urlData } = supabase.storage.from("repairs").getPublicUrl(filePath);

              return { originalName: file.name, publicUrl: urlData.publicUrl };
            });

            const uploadedFiles = await Promise.all(uploadPromises);

            // Replace local filenames with their public URLs in the photos array
            photos = photos.map((photo) => {
              const uploaded = uploadedFiles.find((u) => u.originalName === photo);
              return uploaded ? uploaded.publicUrl : photo;
            });
          }

          return {
            ...item,
            brand: item.brand.trim(),
            item: item.item.trim(),
            quantity: Number(item.quantity) || 1,
            partsCost: item.partsCost == null ? undefined : Number(item.partsCost),
            serviceCost: item.serviceCost == null ? undefined : Number(item.serviceCost),
            status: item.status || "Open",
            issues: item.issues.filter(Boolean),
            photos,
          };
        }),
      );

      toast.dismiss(toastId);
      onSave({
        branchId,
        customerId: selectedCustomer?.id,
        customerName,
        status,
        entryDate,
        items: cleanItems,
      });
    } catch (err: any) {
      toast.dismiss(toastId);
      toast.error(`Image upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="mx-auto my-6 w-full max-w-5xl rounded-xl border border-border bg-card p-6 shadow-paper"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
              {initial ? "Edit" : "New"}
            </div>
            <h2 className="font-display text-2xl">
              {initial ? `Edit ${initial.number}` : "Create repair"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 hover:bg-accent"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <form className="grid gap-5" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2 items-start">
            {isAdmin && (
              <label className="grid gap-1.5">
                <span className="text-xs uppercase tracking-wider text-muted-foreground">
                  Branch *
                </span>
                <select
                  required
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
                >
                  <option value="">Select branch</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="grid gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Customer *
              </span>
              <input
                required
                list="repair-customers"
                value={selectedCustomer ? selectedCustomer.name : customerQuery}
                onChange={(e) => {
                  setCustomerId("");
                  setCustomerQuery(e.target.value);
                }}
                placeholder="Search existing or type new customer"
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
              <datalist id="repair-customers">
                {customerOptions.map((customer) => (
                  <option key={customer.id} value={customer.name}>
                    {customer.phone}
                  </option>
                ))}
              </datalist>
              {customerOptions.length > 0 && !selectedCustomer && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {customerOptions.map((customer) => (
                    <button
                      type="button"
                      key={customer.id}
                      onClick={() => {
                        setCustomerId(customer.id);
                        setCustomerQuery(customer.name);
                      }}
                      className="rounded-md border border-border px-2 py-1 text-xs hover:bg-accent"
                    >
                      {customer.name}
                    </button>
                  ))}
                </div>
              )}
            </label>
            <label className="grid gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Status
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              >
                <option>Open</option>
                <option>In Progress</option>
                <option>Waiting for Parts</option>
                <option>Ready</option>
                <option>Delivered</option>
                <option>Cancelled</option>
              </select>
            </label>
            <Field
              label="Entry Date"
              type="date"
              value={entryDate}
              onChange={setEntryDate}
              required
            />
          </div>

          <div className="grid gap-4">
            {items.map((item, index) => (
              <section key={index} className="rounded-xl border border-border bg-background p-4">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Wrench className="size-4" />
                    <h3 className="font-medium">Repair item {index + 1}</h3>
                  </div>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                      className="rounded-md p-1.5 text-destructive hover:bg-accent"
                      aria-label="Remove item"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Field
                    label="Brand *"
                    value={item.brand}
                    onChange={(value) => updateItem(index, { brand: value })}
                    required
                  />
                  <Field
                    label="Item *"
                    value={item.item}
                    onChange={(value) => updateItem(index, { item: value })}
                    required
                  />
                  <Field
                    label="Quantity"
                    type="number"
                    value={String(item.quantity)}
                    onChange={(value) => updateItem(index, { quantity: Number(value) || 1 })}
                  />
                  <Field
                    label="Serial number / barcode"
                    value={item.serialNumber ?? ""}
                    onChange={(value) => updateItem(index, { serialNumber: value })}
                  />
                  <Field
                    label="Cost of parts"
                    type="number"
                    step="0.01"
                    value={String(item.partsCost ?? "")}
                    onChange={(value) =>
                      updateItem(index, { partsCost: value === "" ? undefined : Number(value) })
                    }
                  />
                  <Field
                    label="Total amount"
                    type="number"
                    step="0.01"
                    value={String(item.serviceCost ?? "")}
                    onChange={(value) =>
                      updateItem(index, { serviceCost: value === "" ? undefined : Number(value) })
                    }
                  />
                  <label className="grid gap-1.5">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Assigned to
                    </span>
                    <select
                      value={
                        item.assignedToId ||
                        (item.assignedTo !== "Unassigned" ? item.assignedTo : "Unassigned")
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "Unassigned") {
                          updateItem(index, { assignedTo: "Unassigned", assignedToId: undefined });
                        } else {
                          const selected = branchStaff.find((s) => s.id === val);
                          if (selected) {
                            updateItem(index, {
                              assignedTo: selected.name,
                              assignedToId: selected.id,
                            });
                          }
                        }
                      }}
                      className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
                    >
                      <option value="Unassigned">Unassigned</option>
                      {branchStaff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.role ? `(${s.role})` : ""}
                        </option>
                      ))}
                      {item.assignedTo &&
                        item.assignedTo !== "Unassigned" &&
                        !branchStaff.some((s) => s.id === item.assignedToId) && (
                          <option value={item.assignedTo} disabled>
                            {item.assignedTo} (Legacy)
                          </option>
                        )}
                    </select>
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Status
                    </span>
                    <select
                      value={item.status || "Open"}
                      onChange={(e) => updateItem(index, { status: e.target.value })}
                      className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
                    >
                      {repairStatusList.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Field
                    label="Expected completion"
                    type="date"
                    value={item.expectedCompletionDate ?? ""}
                    onChange={(value) => updateItem(index, { expectedCompletionDate: value })}
                  />
                </div>

                <div className="mt-3">
                  <label className="grid gap-1.5 max-w-xs">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Warranty
                    </span>
                    <select
                      value={
                        item.warrantyPeriod || (item.underWarranty ? "1 Month" : "No Warranty")
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        updateItem(index, {
                          warrantyPeriod: val,
                          underWarranty: val !== "No Warranty",
                        });
                      }}
                      className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
                    >
                      {WARRANTY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Collected By & Accessories */}
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Collected By
                    </span>
                    <select
                      value={item.collectedBy ?? ""}
                      onChange={(e) => updateItem(index, { collectedBy: e.target.value })}
                      className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
                    >
                      <option value="">Select staff</option>
                      {branchStaff.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid gap-1.5">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Received Accessories
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {accessoryOptions.map((acc) => {
                        const selected = (item.accessories || []).includes(acc);
                        return (
                          <button
                            key={acc}
                            type="button"
                            onClick={() => {
                              const current = item.accessories || [];
                              updateItem(index, {
                                accessories: selected
                                  ? current.filter((a) => a !== acc)
                                  : [...current, acc],
                              });
                            }}
                            className={`rounded-md border px-2.5 py-1 text-xs transition ${
                              selected
                                ? "bg-ink text-paper border-ink"
                                : "bg-card text-muted-foreground border-border hover:bg-accent"
                            }`}
                          >
                            {acc}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Device Lock & Internal Components */}
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      Device Lock (PIN / Pattern)
                    </span>
                    <PatternLockInput
                      value={item.deviceLock ?? ""}
                      onChange={(val) => updateItem(index, { deviceLock: val })}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs uppercase tracking-wider text-muted-foreground">
                        Internal Components Used
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        Shop only · hidden from customer
                      </span>
                    </div>
                    <div className="space-y-2 rounded-md border border-border bg-muted/20 p-2.5">
                      {(item.internalComponents || []).map((comp, cIdx) => (
                        <div key={comp.id || cIdx} className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Part name"
                            value={comp.name}
                            onChange={(e) => {
                              const next = [...(item.internalComponents || [])];
                              next[cIdx] = { ...comp, name: e.target.value };
                              updateItem(index, { internalComponents: next });
                            }}
                            className="flex-1 rounded-md border border-border bg-card px-2 py-1 text-xs outline-none focus:border-ink"
                          />
                          <input
                            type="number"
                            placeholder="Cost"
                            value={comp.cost}
                            onChange={(e) => {
                              const next = [...(item.internalComponents || [])];
                              next[cIdx] = { ...comp, cost: Number(e.target.value) || 0 };
                              updateItem(index, { internalComponents: next });
                            }}
                            className="w-24 rounded-md border border-border bg-card px-2 py-1 text-xs outline-none focus:border-ink"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = (item.internalComponents || []).filter(
                                (_, i) => i !== cIdx,
                              );
                              updateItem(index, { internalComponents: next });
                            }}
                            className="rounded p-1 text-destructive hover:bg-accent"
                            title="Remove component"
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          const next = [
                            ...(item.internalComponents || []),
                            { id: crypto.randomUUID(), name: "", cost: 0 },
                          ];
                          updateItem(index, { internalComponents: next });
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <Plus className="size-3" />
                        Add component
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <IssuePicker item={item} onChange={(patch) => updateItem(index, patch)} />
                  <div className="grid gap-2">
                    <label className="grid gap-1.5">
                      <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                        Add Photos (up to 10)
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        capture="environment"
                        onChange={(e) => {
                          const files = Array.from(e.target.files || []).slice(0, 10);
                          const existingPhotos = item.photos || [];
                          const newNames = files.map((file) => file.name);
                          updateItem(index, {
                            photos: [...existingPhotos, ...newNames],
                            newFiles: [...(item.newFiles || []), ...files],
                          });
                        }}
                        className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
                      />
                    </label>

                    {((item.photos && item.photos.length > 0) ||
                      (item.newFiles && item.newFiles.length > 0)) && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {item.photos &&
                          item.photos
                            .filter((photo) => !item.newFiles?.some((f) => f.name === photo))
                            .map((photo, pIdx) => {
                              const isUrl = photo.startsWith("http");
                              return (
                                <div
                                  key={`existing-${pIdx}`}
                                  className="relative group size-16 rounded-md border border-border overflow-hidden bg-muted"
                                >
                                  {isUrl ? (
                                    <img src={photo} alt="" className="size-full object-cover" />
                                  ) : (
                                    <div className="size-full flex flex-col items-center justify-center p-1 text-[8px] text-center text-muted-foreground break-all">
                                      <span>📄</span>
                                      <span className="truncate w-full">{photo}</span>
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updatedPhotos = item.photos.filter(
                                        (_, i) => i !== pIdx,
                                      );
                                      updateItem(index, { photos: updatedPhotos });
                                    }}
                                    className="absolute top-0.5 right-0.5 rounded-full bg-ink/75 text-paper p-0.5 opacity-0 group-hover:opacity-100 transition"
                                    title="Remove photo"
                                  >
                                    <X className="size-3" />
                                  </button>
                                </div>
                              );
                            })}

                        {item.newFiles &&
                          item.newFiles.map((file, fIdx) => {
                            const localUrl = URL.createObjectURL(file);
                            return (
                              <div
                                key={`new-${fIdx}`}
                                className="relative group size-16 rounded-md border border-border overflow-hidden bg-muted"
                              >
                                <img src={localUrl} alt="" className="size-full object-cover" />
                                <span className="absolute bottom-0 inset-x-0 bg-ink/60 text-[8px] text-paper text-center truncate py-0.5">
                                  New
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updatedNewFiles =
                                      item.newFiles?.filter((_, i) => i !== fIdx) || [];
                                    const updatedPhotos = item.photos.filter(
                                      (p) => p !== file.name,
                                    );
                                    updateItem(index, {
                                      newFiles: updatedNewFiles,
                                      photos: updatedPhotos,
                                    });
                                  }}
                                  className="absolute top-0.5 right-0.5 rounded-full bg-ink/75 text-paper p-0.5 opacity-0 group-hover:opacity-100 transition"
                                  title="Remove photo"
                                >
                                  <X className="size-3" />
                                </button>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </div>

                <label className="mt-4 grid gap-1.5">
                  <span className="text-xs uppercase tracking-wider text-muted-foreground">
                    Issue description
                  </span>
                  <textarea
                    value={item.issueDescription ?? ""}
                    onChange={(e) => updateItem(index, { issueDescription: e.target.value })}
                    className="min-h-24 rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
                  />
                </label>
              </section>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, emptyItem()])}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-border px-4 py-2 text-sm hover:bg-accent"
            >
              <Plus className="size-4" /> Add another item
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="rounded-md bg-ink px-4 py-2 text-sm text-paper hover:opacity-90 sm:ml-auto disabled:opacity-50"
            >
              {uploading ? "Uploading..." : initial ? "Save changes" : "Create repair"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function IssuePicker({
  item,
  onChange,
}: {
  item: DraftItem;
  onChange: (patch: Partial<DraftItem>) => void;
}) {
  const toggle = (issue: string) => {
    onChange({
      issues: item.issues.includes(issue)
        ? item.issues.filter((existing) => existing !== issue)
        : [...item.issues, issue],
    });
  };

  const allIssues = useMemo(() => {
    const set = new Set(defaultIssues);
    if (item.issues) {
      item.issues.forEach((issue) => {
        if (issue && issue.trim()) {
          set.add(issue.trim());
        }
      });
    }
    return Array.from(set);
  }, [item.issues]);

  return (
    <div className="grid gap-1.5">
      <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
        Issues *
      </span>
      <div className="flex flex-wrap gap-2">
        {allIssues.map((issue) => (
          <button
            type="button"
            key={issue}
            onClick={() => toggle(issue)}
            className={`rounded-md border px-2 py-1 text-xs ${
              item.issues.includes(issue)
                ? "border-ink bg-ink text-paper"
                : "border-border hover:bg-accent"
            }`}
          >
            {issue}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={item.draftIssue}
          onChange={(e) => onChange({ draftIssue: e.target.value })}
          placeholder="Custom issue"
          className="min-w-0 flex-1 rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
        />
        <button
          type="button"
          onClick={() => {
            const issue = item.draftIssue.trim();
            if (!issue) return;
            onChange({ issues: [...item.issues, issue], draftIssue: "" });
          }}
          className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent"
        >
          Add
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  step,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  step?: string;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
      <input
        type={type}
        step={step}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-ink"
      />
    </label>
  );
}

function FilterModal({
  status,
  customer,
  model,
  assignee,
  datePeriod,
  createdFrom,
  createdTo,
  expectedFrom,
  expectedTo,
  amountMin,
  amountMax,
  customers,
  models,
  activeStaff,
  onStatus,
  onCustomer,
  onModel,
  onAssignee,
  applyDatePeriod,
  onCreatedFrom,
  onCreatedTo,
  onExpectedFrom,
  onExpectedTo,
  onAmountMin,
  onAmountMax,
  onClose,
  onClear,
}: {
  status: string;
  customer: string;
  model: string;
  assignee: string;
  datePeriod: string;
  createdFrom: string;
  createdTo: string;
  expectedFrom: string;
  expectedTo: string;
  amountMin: string;
  amountMax: string;
  customers: { id: string; name: string }[];
  models: string[];
  activeStaff: { id: string; name: string }[];
  onStatus: (v: string) => void;
  onCustomer: (v: string) => void;
  onModel: (v: string) => void;
  onAssignee: (v: string) => void;
  applyDatePeriod: (v: string) => void;
  onCreatedFrom: (v: string) => void;
  onCreatedTo: (v: string) => void;
  onExpectedFrom: (v: string) => void;
  onExpectedTo: (v: string) => void;
  onAmountMin: (v: string) => void;
  onAmountMax: (v: string) => void;
  onClose: () => void;
  onClear: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-paper max-h-[calc(100vh-2rem)] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-border/40 pb-3">
          <h2 className="font-display text-2xl">Repair Filters</h2>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 hover:bg-accent text-muted-foreground hover:text-foreground transition cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="grid gap-4">
          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Status
            </span>
            <select
              value={status}
              onChange={(e) => onStatus(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink font-semibold"
            >
              <option value="all">All statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Waiting for Parts">Waiting for Parts</option>
              <option value="Ready">Ready</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>

          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Customer
            </span>
            <select
              value={customer}
              onChange={(e) => onCustomer(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink font-semibold"
            >
              <option value="all">All customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Phone Model
            </span>
            <select
              value={model}
              onChange={(e) => onModel(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink font-semibold"
            >
              <option value="all">All models</option>
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Assignee
            </span>
            <select
              value={assignee}
              onChange={(e) => onAssignee(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink font-semibold"
            >
              <option value="all">All assignees</option>
              <option value="Unassigned">Unassigned</option>
              {activeStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
              Quick Date Range
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                { value: "all", label: "All Time" },
                { value: "today", label: "Today" },
                { value: "week", label: "This Week" },
                { value: "month", label: "This Month" },
                { value: "year", label: "This Year" },
              ].map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => applyDatePeriod(p.value)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    datePeriod === p.value
                      ? "border-ink bg-ink text-paper"
                      : "border-border text-muted-foreground hover:bg-accent cursor-pointer"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 font-sans">
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Entry Date From
              </span>
              <input
                type="date"
                value={createdFrom}
                onChange={(e) => onCreatedFrom(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink w-full font-semibold"
              />
            </label>
            <label className="grid gap-1.5 font-sans">
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Entry Date To
              </span>
              <input
                type="date"
                value={createdTo}
                onChange={(e) => onCreatedTo(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink w-full font-semibold"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 font-sans">
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Expected From
              </span>
              <input
                type="date"
                value={expectedFrom}
                onChange={(e) => onExpectedFrom(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink w-full font-semibold"
              />
            </label>
            <label className="grid gap-1.5 font-sans">
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Expected To
              </span>
              <input
                type="date"
                value={expectedTo}
                onChange={(e) => onExpectedTo(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink w-full font-semibold"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 font-sans">
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Min Amount
              </span>
              <input
                type="number"
                step="0.01"
                placeholder="Min amount"
                value={amountMin}
                onChange={(e) => onAmountMin(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink w-full font-semibold"
              />
            </label>
            <label className="grid gap-1.5 font-sans">
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Max Amount
              </span>
              <input
                type="number"
                step="0.01"
                placeholder="Max amount"
                value={amountMax}
                onChange={(e) => onAmountMax(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink w-full font-semibold"
              />
            </label>
          </div>

          <div className="mt-4 flex justify-end gap-3 pt-3 border-t border-border/60">
            <button
              type="button"
              onClick={() => {
                onClear();
                onClose();
              }}
              className="w-1/2 rounded-md border border-border bg-card py-2 text-center text-sm font-semibold hover:bg-accent transition cursor-pointer"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-1/2 rounded-md bg-ink py-2 text-center text-sm font-semibold text-paper hover:opacity-90 transition cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
