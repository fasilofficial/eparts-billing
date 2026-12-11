import logoUrl from "/logo.png";
import { fmtDate, fmtMoney, useStore, type Bill, type Branch } from "@/lib/store";

export function ThermalReceiptDocument({ bill, branch }: { bill: Bill; branch?: Branch }) {
  const { shopSettings, customers } = useStore();
  const customer = customers.find((c) => c.id === bill.customerId);
  const companyName = shopSettings.shopName || "E REPAIR INNOVATIVE";
  const addressLines = (shopSettings.address || "").split("|").filter(Boolean);
  const logoSrc = shopSettings.logoUrl || logoUrl;

  return (
    <div className="mx-auto w-full max-w-[302px] bg-white text-black border border-border p-4 font-mono text-[11px] leading-snug print-area print:border-none print:max-w-[80mm] print:p-2">
      {/* Header */}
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
        {(branch?.address ? branch.address.split("\n") : addressLines).map((line, i) => (
          <div key={i} className="text-[10px] text-neutral-600">
            {line}
          </div>
        ))}
        {shopSettings.phone && (
          <div className="text-[10px] text-neutral-600">Tel: {shopSettings.phone}</div>
        )}
        {shopSettings.gstin && (
          <div className="text-[10px] text-neutral-600">GSTIN: {shopSettings.gstin}</div>
        )}
      </div>

      <div className="my-2.5 border-t border-dashed border-neutral-400" />

      {/* Meta */}
      <div className="space-y-0.5 text-[10px]">
        <div className="flex justify-between">
          <span className="text-neutral-600">Bill No:</span>
          <span className="font-bold">{bill.number}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600">Date:</span>
          <span>{fmtDate(bill.createdAt)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600">Customer:</span>
          <span className="truncate max-w-[160px]">{bill.customer || "Walk-in Customer"}</span>
        </div>
        {customer?.phone && (
          <div className="flex justify-between">
            <span className="text-neutral-600">Phone:</span>
            <span>{customer.phone}</span>
          </div>
        )}
        {customer?.address && (
          <div className="flex justify-between gap-2">
            <span className="text-neutral-600 shrink-0">Address:</span>
            <span className="text-right">{customer.address}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-neutral-600">Payment:</span>
          <span>{bill.paymentMethod}</span>
        </div>
      </div>

      <div className="my-2.5 border-t border-dashed border-neutral-400" />

      {/* Items */}
      <table className="w-full text-[10px]">
        <thead>
          <tr className="border-b border-dashed border-neutral-400 text-left">
            <th className="py-1 font-semibold">Item</th>
            <th className="py-1 text-right font-semibold">Qty</th>
            <th className="py-1 text-right font-semibold">Amt</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((it, idx) => (
            <tr key={idx} className="border-b border-dotted border-neutral-300 align-top">
              <td className="py-1 pr-1">
                <div className="font-medium">{it.name}</div>
                <div className="text-[9px] text-neutral-500">
                  {it.qty} × {fmtMoney(it.price)}
                </div>
                {it.warranty && (
                  <div className="text-[9px] italic text-neutral-500">Warr: {it.warranty}</div>
                )}
              </td>
              <td className="py-1 text-right">{it.qty}</td>
              <td className="py-1 text-right font-medium">{fmtMoney(it.price * it.qty)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="my-2.5 border-t border-dashed border-neutral-400" />

      {/* Totals */}
      <div className="space-y-1 text-[11px]">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{fmtMoney(bill.subtotal)}</span>
        </div>
        {(bill.discountAmount ?? 0) > 0 && (
          <div className="flex justify-between text-neutral-600">
            <span>Discount</span>
            <span>-{fmtMoney(bill.discountAmount || 0)}</span>
          </div>
        )}
        {bill.tax > 0 && (
          <div className="flex justify-between text-neutral-600">
            <span>Tax</span>
            <span>{fmtMoney(bill.tax)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-dashed border-neutral-400 pt-1.5 text-xs font-bold">
          <span>TOTAL</span>
          <span>{fmtMoney(bill.total)}</span>
        </div>
      </div>

      <div className="my-3 border-t border-dashed border-neutral-400" />

      {/* Footer */}
      <div className="text-center text-[9px] text-neutral-500 space-y-0.5">
        <div>Thank you for your business!</div>
        <div>{companyName}</div>
      </div>
    </div>
  );
}
