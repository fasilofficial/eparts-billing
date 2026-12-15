import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/DashboardLayout";
import { useStore, DEFAULT_INTAKE_TERMS_EN, DEFAULT_INTAKE_TERMS_ML } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { applyTheme, getSavedTheme, THEME_OPTIONS, type AppTheme } from "@/lib/theme";
import {
  connectWhatsApp,
  disconnectWhatsApp,
  fetchWhatsAppStatus,
  sendWhatsAppMessage,
  type WhatsAppStatusResponse,
} from "@/lib/whatsapp";
import { MessageCircle, Palette, QrCode, RefreshCw, Save, Send, Unplug, Upload } from "lucide-react";

export function SettingsPage() {
  const { shopSettings, updateShopSettings } = useStore();
  const [shopName, setShopName] = useState(shopSettings.shopName);
  const [ownerName, setOwnerName] = useState(shopSettings.ownerName || "");
  const [phone, setPhone] = useState(shopSettings.phone || "");
  const [email, setEmail] = useState(shopSettings.email || "");
  const [address, setAddress] = useState(shopSettings.address || "");
  const [gstin, setGstin] = useState(shopSettings.gstin || "");
  const [logoUrl, setLogoUrl] = useState(shopSettings.logoUrl || "");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState<AppTheme>(() => getSavedTheme());

  // Office WhatsApp state
  const [waGatewayUrl, setWaGatewayUrl] = useState(shopSettings.waGatewayUrl || "");
  const [waApiKey, setWaApiKey] = useState(shopSettings.waApiKey || "");
  const [waAutoNotifyCustomer, setWaAutoNotifyCustomer] = useState(
    Boolean(shopSettings.waAutoNotifyCustomer),
  );
  const [waAutoNotifyTech, setWaAutoNotifyTech] = useState(Boolean(shopSettings.waAutoNotifyTech));
  const [waAutoSendIntake, setWaAutoSendIntake] = useState(Boolean(shopSettings.waAutoSendIntake));
  const [intakeTermsEn, setIntakeTermsEn] = useState(
    shopSettings.intakeTermsEn ?? DEFAULT_INTAKE_TERMS_EN,
  );
  const [intakeTermsMl, setIntakeTermsMl] = useState(
    shopSettings.intakeTermsMl ?? DEFAULT_INTAKE_TERMS_ML,
  );
  const [waStatus, setWaStatus] = useState<WhatsAppStatusResponse | null>(null);
  const [waBusy, setWaBusy] = useState(false);
  const [waTestPhone, setWaTestPhone] = useState("");
  const [waSendingTest, setWaSendingTest] = useState(false);

  useEffect(() => {
    setShopName(shopSettings.shopName);
    setOwnerName(shopSettings.ownerName || "");
    setPhone(shopSettings.phone || "");
    setEmail(shopSettings.email || "");
    setAddress(shopSettings.address || "");
    setGstin(shopSettings.gstin || "");
    setLogoUrl(shopSettings.logoUrl || "");
    setWaGatewayUrl(shopSettings.waGatewayUrl || "");
    setWaApiKey(shopSettings.waApiKey || "");
    setWaAutoNotifyCustomer(Boolean(shopSettings.waAutoNotifyCustomer));
    setWaAutoNotifyTech(Boolean(shopSettings.waAutoNotifyTech));
    setWaAutoSendIntake(Boolean(shopSettings.waAutoSendIntake));
    setIntakeTermsEn(shopSettings.intakeTermsEn ?? DEFAULT_INTAKE_TERMS_EN);
    setIntakeTermsMl(shopSettings.intakeTermsMl ?? DEFAULT_INTAKE_TERMS_ML);
  }, [shopSettings]);

  const refreshWaStatus = async (quiet = false) => {
    if (!waGatewayUrl.trim()) return;
    try {
      const s = await fetchWhatsAppStatus(waGatewayUrl, waApiKey);
      setWaStatus(s);
    } catch (err: any) {
      if (!quiet) toast.error(err.message || "Could not reach WhatsApp gateway");
    }
  };

  useEffect(() => {
    if (!waGatewayUrl.trim()) return;
    refreshWaStatus(true);
  }, [shopSettings.waGatewayUrl]);

  useEffect(() => {
    if (!waStatus || (waStatus.status !== "qr" && waStatus.status !== "connecting")) return;
    const id = setInterval(() => {
      refreshWaStatus(true);
    }, 2000);
    return () => clearInterval(id);
  }, [waStatus?.status, waGatewayUrl, waApiKey]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      toast.error("Shop name is required");
      return;
    }
    setSaving(true);
    try {
      let nextLogo = logoUrl;
      if (logoFile) {
        const ext = logoFile.name.split(".").pop() || "png";
        const fileName = `shop-logo-${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("repairs")
          .upload(fileName, logoFile, { cacheControl: "3600", upsert: true });
        if (uploadErr) throw new Error(uploadErr.message);
        const {
          data: { publicUrl },
        } = supabase.storage.from("repairs").getPublicUrl(fileName);
        nextLogo = publicUrl;
      }

      await updateShopSettings({
        shopName: shopName.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        gstin: gstin.trim(),
        logoUrl: nextLogo,
        waGatewayUrl: waGatewayUrl.trim(),
        waApiKey: waApiKey.trim(),
        waAutoNotifyCustomer,
        waAutoNotifyTech,
        waAutoSendIntake,
        intakeTermsEn: intakeTermsEn.trim(),
        intakeTermsMl: intakeTermsMl.trim(),
      });
      setLogoFile(null);
      toast.success("Shop settings saved");
    } catch (err: any) {
      toast.error(err.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Configuration"
        title="Shop Settings"
        description="Manage your store branding, receipt details, and interface theme."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 rounded-xl border border-border bg-card p-6 space-y-5"
        >
          <h2 className="font-display text-xl">Store Profile & Receipts</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Shop Name *
              </span>
              <input
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                required
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Owner Name
              </span>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Phone
              </span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Email
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>
            <label className="grid gap-1.5 sm:col-span-2">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                GSTIN (optional)
              </span>
              <input
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="e.g. 32ABCDE1234F1Z5"
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>
            <label className="grid gap-1.5 sm:col-span-2">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Address (use | for line breaks on invoices)
              </span>
              <textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={3}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs uppercase tracking-wider text-muted-foreground block">
              Shop Logo (shown on A4 invoices, 80mm thermal receipts & public tracking)
            </span>
            <div className="flex flex-wrap items-center gap-4">
              {(logoFile ? URL.createObjectURL(logoFile) : logoUrl) && (
                <img
                  src={logoFile ? URL.createObjectURL(logoFile) : logoUrl}
                  alt="Shop logo preview"
                  className="h-14 w-auto rounded border border-border bg-white p-1 object-contain"
                />
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-accent transition">
                <Upload className="size-3.5" />
                Upload Logo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl("");
                    setLogoFile(null);
                  }}
                  className="text-xs text-destructive hover:underline"
                >
                  Remove logo
                </button>
              )}
            </div>
          </div>

          <div className="space-y-4 pt-3 border-t border-border">
            <h3 className="font-display text-lg">Intake Receipt Terms &amp; Conditions</h3>
            <p className="text-xs text-muted-foreground">
              Printed and included in WhatsApp PDFs for Device Intake Receipts. Supports both English
              and Malayalam.
            </p>
            <label className="grid gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Terms &amp; Conditions (English)
              </span>
              <textarea
                value={intakeTermsEn}
                onChange={(e) => setIntakeTermsEn(e.target.value)}
                rows={6}
                placeholder="Enter English terms and conditions..."
                className="rounded-md border border-border bg-background px-3 py-2 text-xs leading-relaxed outline-none focus:border-ink"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Terms &amp; Conditions (Malayalam / മലയാളം)
              </span>
              <textarea
                value={intakeTermsMl}
                onChange={(e) => setIntakeTermsMl(e.target.value)}
                rows={3}
                placeholder="മലയാളം നിബന്ധനകൾ ഇവിടെ നൽകുക..."
                className="rounded-md border border-border bg-background px-3 py-2 text-xs leading-relaxed outline-none focus:border-ink"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-border flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-md bg-ink text-paper px-5 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-50"
            >
              <Save className="size-4" />
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </form>

        <section className="rounded-xl border border-border bg-card p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <Palette className="size-4 text-muted-foreground" />
            <h2 className="font-display text-xl">Appearance</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Choose a color theme for this device.
          </p>
          <div className="grid gap-2">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTheme(opt.id);
                  applyTheme(opt.id);
                }}
                className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm transition ${
                  theme === opt.id
                    ? "border-primary bg-accent font-medium"
                    : "border-border bg-background hover:bg-accent/50"
                }`}
              >
                <span>{opt.label}</span>
                {theme === opt.id && (
                  <span className="size-2 rounded-full bg-primary" />
                )}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Office WhatsApp Connector */}
      <section className="mt-6 rounded-xl border border-border bg-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <MessageCircle className="size-5 text-emerald-600" />
              <h2 className="font-display text-xl">Office WhatsApp Connection</h2>
              {waStatus?.status === "connected" && (
                <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/40 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Connected {waStatus.phone ? `(${waStatus.phone})` : ""}
                </span>
              )}
              {waStatus && waStatus.status !== "connected" && (
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground capitalize">
                  {waStatus.status.replace("_", " ")}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Link your office phone via QR code (WhatsApp → Linked devices) to send repair updates,
              intake receipts, and technician job alerts.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!waGatewayUrl.trim() || waBusy}
              onClick={() => refreshWaStatus(false)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-50"
            >
              <RefreshCw className="size-3.5" /> Refresh Status
            </button>
            {waStatus?.status === "connected" ? (
              <button
                type="button"
                disabled={waBusy}
                onClick={async () => {
                  setWaBusy(true);
                  try {
                    const s = await disconnectWhatsApp(waGatewayUrl, waApiKey);
                    setWaStatus(s);
                    toast.success("Office WhatsApp disconnected");
                  } catch (err: any) {
                    toast.error(err.message || "Failed to disconnect");
                  } finally {
                    setWaBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                <Unplug className="size-3.5" /> Unlink Device
              </button>
            ) : (
              <button
                type="button"
                disabled={!waGatewayUrl.trim() || waBusy}
                onClick={async () => {
                  setWaBusy(true);
                  try {
                    await updateShopSettings({
                      waGatewayUrl: waGatewayUrl.trim(),
                      waApiKey: waApiKey.trim(),
                      waAutoNotifyCustomer,
                      waAutoNotifyTech,
                      waAutoSendIntake,
                    });
                    const s = await connectWhatsApp(waGatewayUrl, waApiKey);
                    setWaStatus(s);
                  } catch (err: any) {
                    toast.error(err.message || "Failed to start WhatsApp pairing");
                  } finally {
                    setWaBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <QrCode className="size-3.5" /> Connect Office WhatsApp
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              WhatsApp Gateway URL
            </span>
            <input
              value={waGatewayUrl}
              onChange={(e) => setWaGatewayUrl(e.target.value)}
              placeholder="e.g. https://wa.yourshop.com or http://localhost:3001"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              Gateway API Key
            </span>
            <input
              type="password"
              value={waApiKey}
              onChange={(e) => setWaApiKey(e.target.value)}
              placeholder="Matches WA_API_KEY in whatsapp-gateway"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={waAutoNotifyCustomer}
              onChange={(e) => setWaAutoNotifyCustomer(e.target.checked)}
              className="size-4 rounded border-border"
            />
            Auto-notify customer when repair item is marked Ready or Delivered
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={waAutoNotifyTech}
              onChange={(e) => setWaAutoNotifyTech(e.target.checked)}
              className="size-4 rounded border-border"
            />
            Auto-notify technician when assigned a new repair job
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={waAutoSendIntake}
              onChange={(e) => setWaAutoSendIntake(e.target.checked)}
              className="size-4 rounded border-border"
            />
            Auto-send Device Intake Receipt to customer on WhatsApp when created
          </label>
        </div>

        {waStatus?.status === "qr" && waStatus.qrDataUrl && (
          <div className="flex flex-col sm:flex-row items-center gap-5 rounded-lg border border-border bg-muted/20 p-4">
            <img
              src={waStatus.qrDataUrl}
              alt="Scan WhatsApp QR"
              className="size-48 rounded-lg border border-border bg-white p-2"
            />
            <div className="space-y-1.5 text-sm">
              <div className="font-semibold">Scan with your Office Phone</div>
              <ol className="list-decimal list-inside text-xs text-muted-foreground space-y-1">
                <li>Open WhatsApp on your office phone.</li>
                <li>
                  Go to <strong>Settings → Linked devices → Link a device</strong>.
                </li>
                <li>Point the camera at this QR code. It refreshes automatically.</li>
              </ol>
            </div>
          </div>
        )}

        {waStatus?.lastError && (
          <div className="rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            {waStatus.lastError}
          </div>
        )}

        {waStatus?.status === "connected" && (
          <div className="flex flex-wrap items-end gap-2 pt-3 border-t border-border">
            <label className="grid gap-1 flex-1 min-w-[200px]">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Send Test Message
              </span>
              <input
                value={waTestPhone}
                onChange={(e) => setWaTestPhone(e.target.value)}
                placeholder="Recipient phone (e.g. +919876543210)"
                className="rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-ink"
              />
            </label>
            <button
              type="button"
              disabled={!waTestPhone.trim() || waSendingTest}
              onClick={async () => {
                setWaSendingTest(true);
                try {
                  await sendWhatsAppMessage(
                    { waGatewayUrl, waApiKey },
                    waTestPhone,
                    `Test message from ${shopName} (${new Date().toLocaleTimeString()})`,
                  );
                  toast.success("Test WhatsApp message sent!");
                } catch (err: any) {
                  toast.error(err.message || "Failed to send test message");
                } finally {
                  setWaSendingTest(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-ink px-4 py-2 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
            >
              <Send className="size-3.5" />
              {waSendingTest ? "Sending..." : "Send Test"}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
