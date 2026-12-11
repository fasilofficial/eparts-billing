import { jsPDF } from "jspdf";
import {
  fmtDate,
  type Bill,
  type Branch,
  type Customer,
  type IntakeReceipt,
  type ShopSettings,
} from "./store";

function formatPdfMoney(n: number) {
  return `Rs. ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateIntakeReceiptPdfBase64(
  receipt: IntakeReceipt,
  shopSettings: ShopSettings,
  branch?: Branch,
): string {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const companyName = shopSettings.shopName || "E REPAIR INNOVATIVE";
  const addressLines = (shopSettings.address || "").split("|").filter(Boolean);
  const receivedDateTime = new Date(receipt.receivedAt || receipt.createdAt).toLocaleString(
    "en-IN",
    { dateStyle: "medium", timeStyle: "short" },
  );

  let y = 20;

  // Header left: Company info
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(companyName.toUpperCase(), 15, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100);
  let leftY = y + 5;
  for (const line of addressLines) {
    doc.text(line, 15, leftY);
    leftY += 4;
  }
  if (shopSettings.phone) {
    doc.text(`Tel: ${shopSettings.phone}`, 15, leftY);
    leftY += 4;
  }

  // Header right: Receipt meta
  doc.setTextColor(100);
  doc.setFontSize(9);
  doc.text("DEVICE INTAKE RECEIPT", 195, y, { align: "right" });
  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(receipt.number, 195, y + 6, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(fmtDate(receipt.receivedAt || receipt.createdAt), 195, y + 11, { align: "right" });

  y = Math.max(leftY, y + 16) + 4;
  doc.setDrawColor(220);
  doc.line(15, y, 195, y);
  y += 8;

  // Customer & Received At
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text("CUSTOMER", 15, y);
  doc.text("RECEIVED AT", 110, y);
  y += 5;

  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(receipt.customerName, 15, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(branch?.name || companyName, 110, y);
  y += 5;

  doc.setFontSize(9);
  doc.setTextColor(80);
  if (receipt.customerPhone) {
    doc.text(receipt.customerPhone, 15, y);
  }
  doc.text(receivedDateTime, 110, y);
  y += 5;
  if (receipt.collectedBy) {
    doc.text(`Received by: ${receipt.collectedBy}`, 110, y);
    y += 5;
  }

  y += 5;

  // Device box
  const deviceTitle = [receipt.deviceBrand, receipt.deviceModel].filter(Boolean).join(" ");
  const boxStartY = y;
  y += 7;
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text("DEVICE RECEIVED FOR INSPECTION", 20, y);
  y += 6;

  doc.setFontSize(10);
  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.text(`Device: ${deviceTitle}`, 20, y);
  doc.setFont("helvetica", "normal");
  doc.text(`Serial / IMEI: ${receipt.serialNumber || "-"}`, 115, y);
  y += 6;

  doc.setFontSize(9);
  doc.text(
    `Accessories Received: ${receipt.accessories.length > 0 ? receipt.accessories.join(", ") : "None"}`,
    20,
    y,
  );
  y += 6;

  if (receipt.conditionNotes) {
    const wrapped = doc.splitTextToSize(`Condition / Note: ${receipt.conditionNotes}`, 165);
    doc.text(wrapped, 20, y);
    y += wrapped.length * 4.5 + 2;
  }

  doc.setDrawColor(210);
  doc.roundedRect(15, boxStartY, 180, y - boxStartY + 3, 2, 2);
  y += 12;

  // Disclaimer
  doc.setFontSize(8.5);
  doc.setTextColor(90);
  const disclaimer = doc.splitTextToSize(
    "Note: This receipt serves as proof that the above device has been received for diagnostic inspection. Exact repair issues, parts required, and final cost estimate will be communicated after inspection. Please present this receipt when collecting your device.",
    174,
  );
  doc.text(disclaimer, 18, y);
  y += disclaimer.length * 4.5 + 22;

  // Signatures
  doc.setDrawColor(180);
  doc.line(15, y, 75, y);
  doc.line(135, y, 195, y);
  doc.setFontSize(8.5);
  doc.setTextColor(110);
  doc.text("Customer Signature", 15, y + 5);
  doc.text("Authorized Receiver", 195, y + 5, { align: "right" });

  const dataUri = doc.output("datauristring");
  return dataUri.split(",")[1] || "";
}

export function generateInvoicePdfBase64(
  bill: Bill,
  shopSettings: ShopSettings,
  branch?: Branch,
  customer?: Customer,
): string {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const companyName = shopSettings.shopName || "E REPAIR INNOVATIVE";
  const addressLines = (shopSettings.address || "").split("|").filter(Boolean);
  const taxPercent = bill.subtotal > 0 ? Math.round((bill.tax / bill.subtotal) * 100) : 0;

  let y = 20;

  // Header left
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(companyName.toUpperCase(), 15, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100);
  let leftY = y + 5;
  for (const line of addressLines) {
    doc.text(line, 15, leftY);
    leftY += 4;
  }
  if (shopSettings.phone) {
    doc.text(`Tel: ${shopSettings.phone}`, 15, leftY);
    leftY += 4;
  }
  if (shopSettings.gstin) {
    doc.text(`GSTIN: ${shopSettings.gstin}`, 15, leftY);
    leftY += 4;
  }

  // Header right
  doc.setTextColor(100);
  doc.setFontSize(9);
  doc.text("INVOICE", 195, y, { align: "right" });
  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(bill.number, 195, y + 6, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(fmtDate(bill.createdAt), 195, y + 11, { align: "right" });

  y = Math.max(leftY, y + 16) + 4;
  doc.setDrawColor(220);
  doc.line(15, y, 195, y);
  y += 8;

  // From / Billed to
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text("FROM", 15, y);
  doc.text("BILLED TO", 110, y);
  y += 5;

  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(branch?.name || companyName, 15, y);
  doc.text(bill.customer || "Walk-in Customer", 110, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(80);
  let rightY = y;
  if (customer?.phone) {
    doc.text(customer.phone, 110, rightY);
    rightY += 4;
  }
  if (customer?.email) {
    doc.text(customer.email, 110, rightY);
    rightY += 4;
  }
  if (customer?.address) {
    const addr = doc.splitTextToSize(customer.address, 80);
    doc.text(addr, 110, rightY);
    rightY += addr.length * 4;
  }
  doc.text(`Payment: ${bill.paymentMethod}`, 110, rightY);
  rightY += 4;

  let fromY = y;
  if (branch?.address) {
    const bAddr = doc.splitTextToSize(branch.address, 85);
    doc.text(bAddr, 15, fromY);
    fromY += bAddr.length * 4;
  }
  if (branch?.email) {
    doc.text(branch.email, 15, fromY);
    fromY += 4;
  }

  y = Math.max(fromY, rightY) + 8;

  // Items header
  doc.setDrawColor(200);
  doc.line(15, y, 195, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(100);
  doc.text("ITEM", 15, y);
  doc.text("QTY", 125, y, { align: "right" });
  doc.text("PRICE", 158, y, { align: "right" });
  doc.text("AMOUNT", 195, y, { align: "right" });
  y += 3;
  doc.line(15, y, 195, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(0);
  doc.setFontSize(9.5);
  for (const it of bill.items) {
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    const nameLines = doc.splitTextToSize(it.name, 95);
    doc.text(nameLines, 15, y);
    doc.text(String(it.qty), 125, y, { align: "right" });
    doc.text(formatPdfMoney(it.price), 158, y, { align: "right" });
    doc.text(formatPdfMoney(it.price * it.qty), 195, y, { align: "right" });
    y += nameLines.length * 4.5;
    if (it.warranty) {
      doc.setFontSize(8);
      doc.setTextColor(110);
      doc.text(`Warranty/Guarantee: ${it.warranty}`, 15, y);
      doc.setFontSize(9.5);
      doc.setTextColor(0);
      y += 4;
    }
    y += 2;
  }

  y += 4;
  doc.setDrawColor(220);
  doc.line(120, y, 195, y);
  y += 6;

  doc.setFontSize(9.5);
  doc.text("Subtotal", 120, y);
  doc.text(formatPdfMoney(bill.subtotal), 195, y, { align: "right" });
  y += 5;

  if ((bill.discountAmount ?? 0) > 0) {
    doc.text("Discount", 120, y);
    doc.text(`-${formatPdfMoney(bill.discountAmount || 0)}`, 195, y, { align: "right" });
    y += 5;
  }

  doc.text(`Tax (${taxPercent}%)`, 120, y);
  doc.text(formatPdfMoney(bill.tax), 195, y, { align: "right" });
  y += 3;

  doc.setDrawColor(180);
  doc.line(120, y, 195, y);
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("TOTAL", 120, y);
  doc.text(formatPdfMoney(bill.total), 195, y, { align: "right" });
  y += 15;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(110);
  doc.text(`Thank you for your business · ${bill.number}`, 15, y);

  const dataUri = doc.output("datauristring");
  return dataUri.split(",")[1] || "";
}
