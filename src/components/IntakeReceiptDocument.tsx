import { useState } from "react";
import logoUrl from "/logo.png";
import { fmtDate, useStore, type Branch, type IntakeReceipt } from "@/lib/store";
import { Printer, X, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { sendWhatsAppDocument } from "@/lib/whatsapp";
import { generateIntakeReceiptPdfBase64 } from "@/lib/pdf";

export function IntakeReceiptDocument({
  receipt,
  branch,
  format: controlledFormat,
  onFormatChange,
}: {
  receipt: IntakeReceipt;
  branch?: Branch;
  format?: "a4" | "thermal";
  onFormatChange?: (next: "a4" | "thermal") => void;
}) {
  const { shopSettings } = useStore();
  const [internalFormat, setInternalFormat] = useState<"a4" | "thermal">("thermal");
  const format = controlledFormat ?? internalFormat;
  const setFormat = onFormatChange ?? setInternalFormat;

  const companyName =
    shopSettings.shopName || import.meta.env.VITE_COMPANY_NAME || "E REPAIR INNOVATIVE";
  const addressLines = (
    shopSettings.address ||
    import.meta.env.VITE_COMPANY_ADDRESS ||
    "ERepair Innovative|Shalom Building LIC Junction,|Pattom, Thiruvananthapuram,|Kerala. Pin 695004"
  )
    .split("|")
    .filter(Boolean);
  const logoSrc = shopSettings.logoUrl || logoUrl;
  const termsEn = (shopSettings.intakeTermsEn || "").trim();
  const termsMl = (shopSettings.intakeTermsMl || "").trim();
  const receivedDateTime = new Date(receipt.receivedAt || receipt.createdAt).toLocaleString(
    "en-IN",
    {
      dateStyle: "medium",
      timeStyle: "short",
    },
  );

  return (
    <div className="space-y-3">
      <div className="flex justify-center print:hidden">
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setFormat("thermal")}
            className={`rounded px-3 py-1 transition ${
              format === "thermal"
                ? "bg-card text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            80mm Thermal
          </button>
          <button
            type="button"
            onClick={() => setFormat("a4")}
            className={`rounded px-3 py-1 transition ${
              format === "a4"
                ? "bg-card text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            A4 Receipt
          </button>
        </div>
      </div>

      {format === "thermal" ? (
        <div className="mx-auto w-full max-w-[302px] bg-white text-black border border-border p-4 font-mono text-[11px] leading-snug print-area print:border-none print:max-w-[80mm] print:p-2">
          <div className="text-center space-y-1">
            {logoSrc && (
              <img
                src={logoSrc}
                alt={companyName}
                className="mx-auto h-10 w-auto object-contain mb-1"
              />
            )}
            <div className="font-bold text-xs uppercase tracking-wide">{companyName}</div>
            {branch?.name && <div className="text-[10px] font-semibold">{branch.name}</div>}
            {(branch?.address ? branch.address.split("\n") : addressLines).map(
              (line: string, i: number) => (
              <div key={i} className="text-[10px] text-neutral-600">
                {line}
              </div>
            ))}
            <div className="text-[10px] text-neutral-600">
              Tel: {shopSettings.phone || "+91 86065 18867"}
            </div>
          </div>

          <div className="my-2 border-t border-dashed border-neutral-400" />

          <div className="text-center">
            <div className="font-bold text-xs uppercase tracking-wider">
              Device Intake Receipt
            </div>
            <div className="text-[9px] text-neutral-600">Proof of Device Received</div>
          </div>

          <div className="my-2 border-t border-dashed border-neutral-400" />

          <div className="space-y-1 text-[10px]">
            <div className="flex justify-between">
              <span className="text-neutral-600">Receipt No:</span>
              <span className="font-bold">{receipt.number}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">Received:</span>
              <span>{receivedDateTime}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">Customer:</span>
              <span className="font-semibold text-right">{receipt.customerName}</span>
            </div>
            {receipt.customerPhone && (
              <div className="flex justify-between">
                <span className="text-neutral-600">Phone:</span>
                <span>{receipt.customerPhone}</span>
              </div>
            )}
          </div>

          <div className="my-2 border-t border-dashed border-neutral-400" />

          <div className="space-y-1 text-[10px]">
            <div>
              <span className="text-neutral-600">Device: </span>
              <span className="font-bold">
                {[receipt.deviceBrand, receipt.deviceModel].filter(Boolean).join(" ")}
              </span>
            </div>
            {receipt.serialNumber && (
              <div>
                <span className="text-neutral-600">IMEI / SN: </span>
                <span>{receipt.serialNumber}</span>
              </div>
            )}
            {receipt.issues && receipt.issues.length > 0 && (
              <div>
                <span className="text-neutral-600">Issues: </span>
                <span>{receipt.issues.join(", ")}</span>
              </div>
            )}
            {receipt.accessories.length > 0 && (
              <div>
                <span className="text-neutral-600">Accessories: </span>
                <span>{receipt.accessories.join(", ")}</span>
              </div>
            )}
            {receipt.conditionNotes && (
              <div>
                <span className="text-neutral-600">Condition / Note: </span>
                <span>{receipt.conditionNotes}</span>
              </div>
            )}
            {receipt.collectedBy && (
              <div>
                <span className="text-neutral-600">Received By: </span>
                <span>{receipt.collectedBy}</span>
              </div>
            )}
          </div>

          <div className="my-2.5 border-t border-dashed border-neutral-400" />

          {(termsEn || termsMl) && (
            <div className="space-y-1.5 text-[8.5px] text-neutral-700 leading-snug">
              <div className="font-bold uppercase tracking-wider text-center text-[9px]">
                Terms &amp; Conditions
              </div>
              {termsEn && <div className="whitespace-pre-line">{termsEn}</div>}
              {termsMl && (
                <div className="whitespace-pre-line pt-1 border-t border-dotted border-neutral-300 font-sans text-[9px]">
                  {termsMl}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="mx-auto w-full max-w-2xl bg-white text-black border border-border print-area">
          <div className="p-6 sm:p-10 space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={logoSrc}
                  alt={companyName}
                  className="h-14 w-auto object-contain"
                  style={{ maxWidth: 80 }}
                />
                <div>
                  <div className="font-bold text-sm leading-tight tracking-wide uppercase">
                    {companyName}
                  </div>
                  <div className="mt-0.5 text-[10px] text-neutral-500 leading-snug">
                    {addressLines.map((line: string, i: number) => (
                      <div key={i}>{line}</div>
                    ))}
                    <div>Tel: {shopSettings.phone || "+91 86065 18867"}</div>
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-xs uppercase tracking-widest text-neutral-500">
                  Device Intake Receipt
                </div>
                <div className="font-semibold text-base mt-0.5">{receipt.number}</div>
                <div className="text-[11px] text-neutral-500 mt-0.5">
                  {fmtDate(receipt.receivedAt || receipt.createdAt)}
                </div>
              </div>
            </div>

            <div className="border-t border-neutral-200" />

            {/* Customer & Branch */}
            <div className="grid gap-6 text-xs sm:grid-cols-2">
              <div>
                <div className="uppercase tracking-widest text-neutral-500">Customer</div>
                <div className="mt-1.5 font-semibold text-sm">{receipt.customerName}</div>
                {receipt.customerPhone && (
                  <div className="text-neutral-600">{receipt.customerPhone}</div>
                )}
              </div>
              <div>
                <div className="uppercase tracking-widest text-neutral-500">Received At</div>
                <div className="mt-1.5 font-medium">{branch?.name ?? companyName}</div>
                <div className="text-neutral-600">{receivedDateTime}</div>
                {receipt.collectedBy && (
                  <div className="text-neutral-600">Received by: {receipt.collectedBy}</div>
                )}
              </div>
            </div>

            {/* Device Table */}
            <div className="rounded-lg border border-neutral-200 p-4 space-y-2.5 text-sm">
              <div className="text-[10px] uppercase tracking-widest text-neutral-500">
                Device Received for Inspection
              </div>
              <div className="grid gap-2 sm:grid-cols-2 text-xs">
                <div>
                  <span className="text-neutral-500">Device: </span>
                  <span className="font-semibold">
                    {[receipt.deviceBrand, receipt.deviceModel].filter(Boolean).join(" ")}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500">Serial / IMEI: </span>
                  <span className="font-medium">{receipt.serialNumber || "—"}</span>
                </div>
                {receipt.issues && receipt.issues.length > 0 && (
                  <div className="sm:col-span-2">
                    <span className="text-neutral-500">Reported Issues: </span>
                    <span className="font-medium">{receipt.issues.join(", ")}</span>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <span className="text-neutral-500">Accessories Received: </span>
                  <span className="font-medium">
                    {receipt.accessories.length > 0 ? receipt.accessories.join(", ") : "None"}
                  </span>
                </div>
                {receipt.conditionNotes && (
                  <div className="sm:col-span-2">
                    <span className="text-neutral-500">Condition / Customer Note: </span>
                    <span>{receipt.conditionNotes}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Terms & Conditions (English & Malayalam) */}
            {(termsEn || termsMl) && (
              <div className="rounded-md bg-neutral-50 border border-neutral-200 p-3.5 space-y-2 text-[10.5px] text-neutral-700 leading-relaxed">
                <div className="font-bold uppercase tracking-wider text-neutral-900 text-[11px]">
                  Terms &amp; Conditions
                </div>
                {termsEn && <div className="whitespace-pre-line">{termsEn}</div>}
                {termsMl && (
                  <div className="whitespace-pre-line pt-2 border-t border-neutral-200 text-[11px]">
                    {termsMl}
                  </div>
                )}
              </div>
            )}

            {/* Signatures */}
            <div className="pt-8 grid grid-cols-2 gap-8 text-xs text-neutral-500">
              <div className="border-t border-neutral-300 pt-2">Customer Signature</div>
              <div className="border-t border-neutral-300 pt-2 text-right">
                Authorized Receiver
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function IntakeReceiptPrintModal({
  receipt,
  branch,
  onClose,
}: {
  receipt: IntakeReceipt;
  branch?: Branch;
  onClose: () => void;
}) {
  const { shopSettings } = useStore();
  const [sendingWa, setSendingWa] = useState(false);
  const [format, setFormat] = useState<"a4" | "thermal">("thermal");

  const handleSendWhatsApp = async () => {
    if (!shopSettings.waGatewayUrl?.trim()) {
      toast.error("Connect Office WhatsApp in Settings first.");
      return;
    }
    const phone =
      receipt.customerPhone?.trim() || window.prompt("Enter customer WhatsApp phone number:")?.trim();
    if (!phone) return;
    setSendingWa(true);
    try {
      const base64 = generateIntakeReceiptPdfBase64(receipt, shopSettings, branch);
      await sendWhatsAppDocument(shopSettings, phone, {
        base64,
        filename: `${receipt.number}.pdf`,
        caption: `${shopSettings.shopName} — Device Intake Receipt (${receipt.number})`,
      });
      toast.success("Intake receipt PDF sent on WhatsApp");
    } catch (err: any) {
      toast.error(err.message || "Failed to send WhatsApp message");
    } finally {
      setSendingWa(false);
    }
  };

  return (
    <>
      <div className="print-only-wrapper">
        <IntakeReceiptDocument
          receipt={receipt}
          branch={branch}
          format={format}
          onFormatChange={setFormat}
        />
      </div>

      <div
        className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4 backdrop-blur-sm no-print"
        onClick={onClose}
      >
        <div
          className="mx-auto my-6 w-full max-w-3xl space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 shadow-paper">
            <div className="font-semibold text-sm">
              Intake Receipt · {receipt.number}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={sendingWa}
                onClick={handleSendWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <MessageCircle className="size-4" />
                {sendingWa ? "Sending..." : "Send WhatsApp"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-sm font-medium text-paper hover:opacity-90"
              >
                <Printer className="size-4" /> Print Receipt
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md p-1.5 hover:bg-accent"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
          <IntakeReceiptDocument
            receipt={receipt}
            branch={branch}
            format={format}
            onFormatChange={setFormat}
          />
        </div>
      </div>
    </>
  );
}
