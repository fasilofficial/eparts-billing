import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { X, MessageCircle, Printer, Plus } from "lucide-react";
import { useStore, type Customer, type IntakeReceipt } from "@/lib/store";
import { sendWhatsAppDocument } from "@/lib/whatsapp";
import { generateIntakeReceiptPdfBase64 } from "@/lib/pdf";
import { DEFAULT_REPAIR_ISSUES } from "@/lib/repair-options";
import { PatternLockInput } from "./PatternLockInput";

const accessoryOptions = ["Battery", "Case", "SIM", "SD card", "Charger", "Other"];

export function IntakeReceiptModal({
  isAdmin,
  defaultBranchId,
  initialCustomer,
  onClose,
  onCreated,
}: {
  isAdmin: boolean;
  defaultBranchId: string;
  initialCustomer?: Customer | null;
  onClose: () => void;
  onCreated: (receipt: IntakeReceipt) => void;
}) {
  const { branches, customers, staff, addIntakeReceipt, shopSettings } = useStore();
  const [branchId, setBranchId] = useState(initialCustomer?.branchId || defaultBranchId);
  const [customerId, setCustomerId] = useState(initialCustomer?.id || "");
  const [customerName, setCustomerName] = useState(initialCustomer?.name || "");
  const [customerPhone, setCustomerPhone] = useState(initialCustomer?.phone || "");
  const [deviceBrand, setDeviceBrand] = useState("");
  const [deviceModel, setDeviceModel] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [conditionNotes, setConditionNotes] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [draftIssue, setDraftIssue] = useState("");
  const [accessories, setAccessories] = useState<string[]>([]);
  const [deviceLock, setDeviceLock] = useState("");
  const [collectedBy, setCollectedBy] = useState("");
  const [saving, setSaving] = useState(false);

  const branchCustomers = useMemo(
    () => customers.filter((c) => !branchId || c.branchId === branchId),
    [customers, branchId],
  );

  const branchStaff = useMemo(
    () => staff.filter((s) => s.branchId === branchId && s.status === "Active"),
    [staff, branchId],
  );

  const handleSelectCustomer = (id: string) => {
    setCustomerId(id);
    const found = customers.find((c) => c.id === id);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone);
      if (isAdmin && found.branchId) setBranchId(found.branchId);
    }
  };

  const saveReceipt = async (mode: "print" | "whatsapp") => {
    if (!branchId) {
      toast.error("Please select a branch");
      return;
    }
    if (!customerName.trim()) {
      toast.error("Customer name is required");
      return;
    }
    if (!deviceModel.trim()) {
      toast.error("Device model is required");
      return;
    }
    if (mode === "whatsapp" && !shopSettings.waGatewayUrl?.trim()) {
      toast.error("Connect Office WhatsApp in Settings first.");
      return;
    }
    if (mode === "whatsapp" && !customerPhone.trim()) {
      toast.error("Customer phone number is required to send on WhatsApp.");
      return;
    }
    setSaving(true);
    try {
      const receipt = await addIntakeReceipt({
        branchId,
        customerId: customerId || undefined,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        deviceBrand: deviceBrand.trim() || undefined,
        deviceModel: deviceModel.trim(),
        serialNumber: serialNumber.trim() || undefined,
        conditionNotes: conditionNotes.trim() || undefined,
        issues,
        accessories,
        deviceLock: deviceLock || undefined,
        collectedBy: collectedBy || undefined,
        receivedAt: new Date().toISOString(),
      });
      toast.success(`Intake receipt ${receipt.number} created`);

      const shouldSendWa =
        mode === "whatsapp" ||
        Boolean(
          shopSettings.waGatewayUrl?.trim() &&
            shopSettings.waAutoSendIntake &&
            receipt.customerPhone?.trim(),
        );

      if (shouldSendWa && receipt.customerPhone?.trim()) {
        try {
          const branch = branches.find((b) => b.id === receipt.branchId);
          const base64 = generateIntakeReceiptPdfBase64(receipt, shopSettings, branch);
          await sendWhatsAppDocument(shopSettings, receipt.customerPhone, {
            base64,
            filename: `${receipt.number}.pdf`,
            caption: `${shopSettings.shopName} — Device Intake Receipt (${receipt.number})`,
          });
          toast.success(`Intake receipt PDF sent to ${receipt.customerPhone} on WhatsApp`);
        } catch (waErr: any) {
          toast.error(waErr.message || "Receipt saved, but WhatsApp PDF send failed");
        }
      }

      if (mode === "whatsapp") {
        onClose();
      } else {
        onCreated(receipt);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to create intake receipt");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await saveReceipt("print");
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="mx-auto my-8 w-full max-w-2xl rounded-xl border border-border bg-card p-6 shadow-paper"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="font-display text-2xl">Device Intake Receipt</h2>
            <p className="text-xs text-muted-foreground">
              Issue proof of phone received before creating a full repair entry.
            </p>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {isAdmin && (
              <label className="grid min-w-0 gap-1.5">
                <span className="text-xs uppercase tracking-wider text-muted-foreground">
                  Branch *
                </span>
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Existing Customer (Optional)
              </span>
              <select
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              >
                <option value="">-- Select or type below --</option>
                {branchCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </label>

            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Customer Name *
              </span>
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
                placeholder="Customer name"
                className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>

            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Customer Phone
              </span>
              <input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>

            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Device Brand
              </span>
              <input
                value={deviceBrand}
                onChange={(e) => setDeviceBrand(e.target.value)}
                placeholder="e.g. Apple, Samsung, Vivo"
                className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>

            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Device Model *
              </span>
              <input
                value={deviceModel}
                onChange={(e) => setDeviceModel(e.target.value)}
                required
                placeholder="e.g. iPhone 14 Pro, Galaxy S23"
                className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>

            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Serial / IMEI (Optional)
              </span>
              <input
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="IMEI or serial number"
                className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>

            <label className="grid min-w-0 gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Received By
              </span>
              <select
                value={collectedBy}
                onChange={(e) => setCollectedBy(e.target.value)}
                className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              >
                <option value="">Select staff</option>
                {branchStaff.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-2">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              Reported Issues
            </span>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set([...DEFAULT_REPAIR_ISSUES, ...issues])).map((iss) => {
                const active = issues.includes(iss);
                return (
                  <button
                    key={iss}
                    type="button"
                    onClick={() =>
                      setIssues((prev) =>
                        active ? prev.filter((x) => x !== iss) : [...prev, iss],
                      )
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs transition ${
                      active
                        ? "bg-ink text-paper border-ink"
                        : "bg-card text-muted-foreground border-border hover:bg-accent"
                    }`}
                  >
                    {iss}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                value={draftIssue}
                onChange={(e) => setDraftIssue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const v = draftIssue.trim();
                    if (v && !issues.includes(v)) setIssues((prev) => [...prev, v]);
                    setDraftIssue("");
                  }
                }}
                placeholder="Add custom issue..."
                className="flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-ink"
              />
              <button
                type="button"
                onClick={() => {
                  const v = draftIssue.trim();
                  if (v && !issues.includes(v)) setIssues((prev) => [...prev, v]);
                  setDraftIssue("");
                }}
                className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent"
              >
                <Plus className="size-3.5" /> Add
              </button>
            </div>
          </div>

          <div className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              Received Accessories
            </span>
            <div className="flex flex-wrap gap-1.5">
              {accessoryOptions.map((acc) => {
                const selected = accessories.includes(acc);
                return (
                  <button
                    key={acc}
                    type="button"
                    onClick={() =>
                      setAccessories((prev) =>
                        selected ? prev.filter((a) => a !== acc) : [...prev, acc],
                      )
                    }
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

          <div className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              Device Lock (PIN / Pattern - Optional)
            </span>
            <PatternLockInput value={deviceLock} onChange={setDeviceLock} />
          </div>

          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              Physical Condition / Initial Note (Optional)
            </span>
            <textarea
              value={conditionNotes}
              onChange={(e) => setConditionNotes(e.target.value)}
              rows={2}
              placeholder="e.g. Back glass cracked, customer reports no power..."
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </label>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border px-4 py-2 text-sm hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveReceipt("whatsapp")}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 text-white px-4 py-2 text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              <MessageCircle className="size-4" />
              {saving ? "Sending..." : "Save & Send WhatsApp"}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-md bg-ink text-paper px-5 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-50"
            >
              <Printer className="size-4" />
              {saving ? "Saving..." : "Save & Print Receipt"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
