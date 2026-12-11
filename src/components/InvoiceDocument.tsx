import { useEffect, useState } from "react";
import logoUrl from "/logo.png";
import { fmtDate, fmtMoney, useStore, type Bill, type Branch } from "@/lib/store";
import { ThermalReceiptDocument } from "./ThermalReceiptDocument";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { sendWhatsAppDocument } from "@/lib/whatsapp";
import { generateInvoicePdfBase64 } from "@/lib/pdf";

export function InvoiceDocument({ bill, branch }: { bill: Bill; branch?: Branch }) {
  const { shopSettings, customers } = useStore();
  const customer = customers.find((c) => c.id === bill.customerId);
  const [format, setFormat] = useState<"a4" | "thermal">(() => {
    if (typeof window === "undefined") return "a4";
    return (localStorage.getItem("eparts-invoice-format") as "a4" | "thermal") || "a4";
  });
  const [sendingWa, setSendingWa] = useState(false);

  useEffect(() => {
    const onSync = () => {
      const saved = (localStorage.getItem("eparts-invoice-format") as "a4" | "thermal") || "a4";
      setFormat(saved);
    };
    window.addEventListener("eparts-invoice-format-change", onSync);
    return () => window.removeEventListener("eparts-invoice-format-change", onSync);
  }, []);

  const changeFormat = (next: "a4" | "thermal") => {
    setFormat(next);
    try {
      localStorage.setItem("eparts-invoice-format", next);
      window.dispatchEvent(new CustomEvent("eparts-invoice-format-change"));
    } catch {}
  };

  const handleSendWhatsApp = async () => {
    if (!shopSettings.waGatewayUrl?.trim()) {
      toast.error("Connect Office WhatsApp in Settings first.");
      return;
    }
    const cust = customers.find((c) => c.id === bill.customerId);
    const phone = cust?.phone || window.prompt("Enter customer WhatsApp phone number:");
    if (!phone?.trim()) return;
    setSendingWa(true);
    try {
      const base64 = generateInvoicePdfBase64(bill, shopSettings, branch, customer);
      await sendWhatsAppDocument(shopSettings, phone, {
        base64,
        filename: `${bill.number}.pdf`,
        caption: `${shopSettings.shopName} — Invoice ${bill.number}`,
      });
      toast.success("Bill PDF sent on WhatsApp");
    } catch (err: any) {
      toast.error(err.message || "Failed to send WhatsApp message");
    } finally {
      setSendingWa(false);
    }
  };

  const companyName =
    shopSettings.shopName || import.meta.env.VITE_COMPANY_NAME || "E REPAIR INNOVATIVE";
  const addressLines = (
    shopSettings.address ||
    import.meta.env.VITE_COMPANY_ADDRESS ||
    "ERepair Innovative|Shalom Building LIC Junction,|Pattom, Thiruvananthapuram,|Kerala. Pin 695004"
  ).split("|");
  const logoSrc = shopSettings.logoUrl || logoUrl;
  const taxPercent = bill.subtotal > 0 ? Math.round((bill.tax / bill.subtotal) * 100) : 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2 print:hidden">
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => changeFormat("a4")}
            className={`rounded px-3 py-1 transition ${
              format === "a4"
                ? "bg-card text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            A4 Invoice
          </button>
          <button
            type="button"
            onClick={() => changeFormat("thermal")}
            className={`rounded px-3 py-1 transition ${
              format === "thermal"
                ? "bg-card text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            80mm Thermal
          </button>
        </div>
        <button
          type="button"
          disabled={sendingWa}
          onClick={handleSendWhatsApp}
          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <MessageCircle className="size-3.5" />
          {sendingWa ? "Sending..." : "Send WhatsApp"}
        </button>
      </div>

      {format === "thermal" ? (
        <ThermalReceiptDocument bill={bill} branch={branch} />
      ) : (
        <div className="mx-auto w-full max-w-2xl bg-white text-black border border-border print-area">
          <div className="p-5 sm:p-10">
            {/* Header: Logo + company info left, invoice meta right */}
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
                    {shopSettings.phone && <div>Tel: {shopSettings.phone}</div>}
                    {shopSettings.gstin && <div>GSTIN: {shopSettings.gstin}</div>}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-xs uppercase tracking-widest text-neutral-500">Invoice</div>
                <div className="font-semibold text-sm mt-0.5">{bill.number}</div>
                <div className="text-[11px] text-neutral-500 mt-0.5">{fmtDate(bill.createdAt)}</div>
              </div>
            </div>

            {/* Divider */}
            <div className="my-6 border-t border-neutral-200" />

            {/* From / Billed to */}
            <div className="grid gap-6 text-xs sm:grid-cols-2">
              <div>
                <div className="uppercase tracking-widest text-neutral-500">From</div>
                <div className="mt-1.5 font-medium">{branch?.name ?? companyName}</div>
                <div className="text-neutral-600 whitespace-pre-line">
                  {branch?.address ?? addressLines.join("\n")}
                </div>
                {branch?.email && <div className="text-neutral-600">{branch.email}</div>}
              </div>
              <div>
                <div className="uppercase tracking-widest text-neutral-500">Billed to</div>
                <div className="mt-1.5 font-medium">{bill.customer || "Walk-in customer"}</div>
                {customer?.phone && <div className="text-neutral-600">{customer.phone}</div>}
                {customer?.email && <div className="text-neutral-600">{customer.email}</div>}
                {customer?.address && (
                  <div className="text-neutral-600 whitespace-pre-line">{customer.address}</div>
                )}
                <div className="text-neutral-600 mt-0.5">Payment: {bill.paymentMethod}</div>
              </div>
            </div>

            {/* Items table */}
            <div className="responsive-table mt-8">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-[10px] uppercase tracking-widest text-neutral-500">
                    <th className="py-2 font-medium">Item</th>
                    <th className="py-2 font-medium text-right">Qty</th>
                    <th className="py-2 font-medium text-right">Price</th>
                    <th className="py-2 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items.map((it, i) => (
                    <tr key={i} className="border-b border-neutral-100">
                      <td className="py-3">
                        <div className="font-medium text-neutral-800">{it.name}</div>
                        {it.warranty && (
                          <div className="text-[10px] text-neutral-500 font-medium italic mt-0.5">
                            Warranty/Guarantee: {it.warranty}
                          </div>
                        )}
                      </td>
                      <td className="py-3 text-right num">{it.qty}</td>
                      <td className="py-3 text-right num">{fmtMoney(it.price)}</td>
                      <td className="py-3 text-right num">{fmtMoney(it.price * it.qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="mt-6 ml-auto w-full max-w-64 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-500">Subtotal</span>
                <span className="num">{fmtMoney(bill.subtotal)}</span>
              </div>
              {(bill.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Discount</span>
                  <span className="num">-{fmtMoney(bill.discountAmount || 0)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-neutral-500">Tax ({taxPercent}%)</span>
                <span className="num">{fmtMoney(bill.tax)}</span>
              </div>
              <div className="flex justify-between border-t border-neutral-200 pt-2 font-display text-xl">
                <span>Total</span>
                <span className="num">{fmtMoney(bill.total)}</span>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-10 border-t border-neutral-200 pt-4 text-[10px] text-neutral-500">
              <div className="uppercase tracking-widest">
                Thank you for your business · {bill.number}
              </div>
              <div className="mt-1">
                {companyName} &nbsp;|&nbsp; {addressLines.slice(1).join(", ")}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
