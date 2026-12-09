import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/DashboardLayout";
import { useStore } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { applyTheme, getSavedTheme, THEME_OPTIONS, type AppTheme } from "@/lib/theme";
import { Palette, Save, Upload } from "lucide-react";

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

  useEffect(() => {
    setShopName(shopSettings.shopName);
    setOwnerName(shopSettings.ownerName || "");
    setPhone(shopSettings.phone || "");
    setEmail(shopSettings.email || "");
    setAddress(shopSettings.address || "");
    setGstin(shopSettings.gstin || "");
    setLogoUrl(shopSettings.logoUrl || "");
  }, [shopSettings]);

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
    </>
  );
}
