import { fmtDate, fmtMoney, type Bill, type IntakeReceipt, type Repair, type RepairItem, type ShopSettings } from "./store";

export interface WhatsAppStatusResponse {
  status: "idle" | "connecting" | "qr" | "connected" | "replaced" | "logged_out";
  phone: string | null;
  name: string | null;
  qrDataUrl: string | null;
  lastError: string | null;
  hasCredentials: boolean;
}

function cleanBaseUrl(url?: string) {
  return (url || "").trim().replace(/\/+$/, "");
}

function buildHeaders(apiKey?: string) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey?.trim()) {
    headers["x-api-key"] = apiKey.trim();
  }
  return headers;
}

async function waRequest<T>(
  gatewayUrl: string | undefined,
  apiKey: string | undefined,
  path: string,
  method: "GET" | "POST" = "GET",
  body?: unknown,
): Promise<T> {
  const base = cleanBaseUrl(gatewayUrl);
  if (!base) {
    throw new Error("WhatsApp Gateway URL is not configured in Settings.");
  }
  const res = await fetch(`${base}${path}`, {
    method,
    headers: buildHeaders(apiKey),
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `WhatsApp gateway error (${res.status})`);
  }
  return data as T;
}

export function fetchWhatsAppStatus(gatewayUrl?: string, apiKey?: string) {
  return waRequest<WhatsAppStatusResponse>(gatewayUrl, apiKey, "/status", "GET");
}

export function connectWhatsApp(gatewayUrl?: string, apiKey?: string) {
  return waRequest<WhatsAppStatusResponse>(gatewayUrl, apiKey, "/connect", "POST");
}

export function disconnectWhatsApp(gatewayUrl?: string, apiKey?: string) {
  return waRequest<WhatsAppStatusResponse>(gatewayUrl, apiKey, "/disconnect", "POST");
}

export function sendWhatsAppMessage(
  settings: Pick<ShopSettings, "waGatewayUrl" | "waApiKey">,
  to: string,
  text: string,
) {
  return waRequest<{ ok: boolean; id: string | null; to: string }>(
    settings.waGatewayUrl,
    settings.waApiKey,
    "/send",
    "POST",
    { to, text },
  );
}

export function sendWhatsAppDocument(
  settings: Pick<ShopSettings, "waGatewayUrl" | "waApiKey">,
  to: string,
  doc: { base64: string; filename: string; mimetype?: string; caption?: string },
) {
  return waRequest<{ ok: boolean; id: string | null; to: string }>(
    settings.waGatewayUrl,
    settings.waApiKey,
    "/send-document",
    "POST",
    {
      to,
      base64: doc.base64,
      filename: doc.filename,
      mimetype: doc.mimetype || "application/pdf",
      caption: doc.caption,
    },
  );
}

export function buildIntakeWhatsAppMessage(receipt: IntakeReceipt, shopName: string) {
  const device = [receipt.deviceBrand, receipt.deviceModel].filter(Boolean).join(" ");
  const lines = [
    `*${shopName}* — Device Intake Receipt`,
    `Receipt No: *${receipt.number}*`,
    `Customer: ${receipt.customerName}`,
    `Device: ${device}`,
    receipt.serialNumber ? `IMEI/SN: ${receipt.serialNumber}` : null,
    receipt.issues && receipt.issues.length > 0 ? `Issues: ${receipt.issues.join(", ")}` : null,
    receipt.accessories.length > 0 ? `Accessories: ${receipt.accessories.join(", ")}` : null,
    receipt.conditionNotes ? `Note: ${receipt.conditionNotes}` : null,
    "",
    "Your device has been received for inspection. We will share the diagnosis and repair estimate shortly.",
  ];
  return lines.filter((l) => l !== null).join("\n");
}

const GOOGLE_REVIEW_URL = "https://maps.app.goo.gl/Tjz98nxhc8TQgH3K6";

export function buildRepairStatusWhatsAppMessage(
  repair: Repair,
  item: RepairItem,
  shopName: string,
  trackingUrl: string,
) {
  const status = item.status || repair.status || "Open";
  const total = item.serviceCost || 0;
  const lines = [
    `*${shopName}* — Repair Update`,
    `Ticket: *${repair.number}*`,
    `Device: ${item.brand} ${item.item}`.trim(),
    `Status: *${status}*`,
    total > 0 ? `Total Amount: ${fmtMoney(total)}` : null,
    item.expectedCompletionDate ? `Expected Delivery: ${fmtDate(item.expectedCompletionDate)}` : null,
    `Track live status: ${trackingUrl}`,
    status === "Delivered"
      ? `\nThank you for choosing ${shopName}! Please share your feedback with a quick review: ${GOOGLE_REVIEW_URL}`
      : null,
  ];
  return lines.filter((l) => l !== null).join("\n");
}

export function buildTechnicianJobWhatsAppMessage(
  repair: Repair,
  item: RepairItem,
  techName: string,
  shopName: string,
) {
  const lines = [
    `*${shopName}* — New Repair Job Assigned`,
    `Hi ${techName}, you have been assigned:`,
    `Ticket: *${repair.number}*`,
    `Customer: ${repair.customerName}`,
    `Device: ${item.brand} ${item.item}`.trim(),
    item.issues.length > 0 ? `Issues: ${item.issues.join(", ")}` : null,
    item.issueDescription ? `Details: ${item.issueDescription}` : null,
    item.expectedCompletionDate ? `Due Date: ${fmtDate(item.expectedCompletionDate)}` : null,
  ];
  return lines.filter((l) => l !== null).join("\n");
}

export function buildBillWhatsAppMessage(bill: Bill, shopName: string) {
  const itemLines = bill.items.map(
    (it) => `• ${it.name} × ${it.qty} = ${fmtMoney(it.price * it.qty)}`,
  );
  const lines = [
    `*${shopName}* — Invoice ${bill.number}`,
    `Date: ${fmtDate(bill.createdAt)}`,
    `Customer: ${bill.customer || "Walk-in Customer"}`,
    "",
    ...itemLines,
    "",
    `*Total: ${fmtMoney(bill.total)}* (${bill.paymentMethod})`,
    "Thank you for your business!",
  ];
  return lines.join("\n");
}
