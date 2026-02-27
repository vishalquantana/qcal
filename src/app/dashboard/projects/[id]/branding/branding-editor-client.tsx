"use client";

import { useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Upload, X, Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import type { ProjectBranding } from "@/lib/types";

interface BrandingEditorClientProps {
  projectId: string;
  projectName: string;
  branding: ProjectBranding;
  isOwner: boolean;
}

export function BrandingEditorClient({
  projectId,
  projectName,
  branding,
  isOwner,
}: BrandingEditorClientProps) {
  const router = useRouter();

  const [primaryColor, setPrimaryColor] = useState(branding.primaryColor);
  const [customText, setCustomText] = useState(branding.customText ?? "");
  const [logoUrl, setLogoUrl] = useState(branding.logoUrl);
  const [bannerUrl, setBannerUrl] = useState(branding.bannerUrl);

  const [logoPreview, setLogoPreview] = useState<string | null>(
    branding.logoUrl,
  );
  const [bannerPreview, setBannerPreview] = useState<string | null>(
    branding.bannerUrl,
  );

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // Validate file type
      if (!file.type.startsWith("image/")) {
        setError("Logo must be an image file");
        return;
      }

      // Validate file size (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        setError("Logo file size must be under 2MB");
        return;
      }

      setIsUploadingLogo(true);
      setError(null);

      try {
        // Show local preview immediately
        const localPreview = URL.createObjectURL(file);
        setLogoPreview(localPreview);

        // Upload via server API
        const ext = file.name.split(".").pop() || "png";
        const path = `projects/${projectId}/logo-${Date.now()}.${ext}`;
        const fd = new FormData();
        fd.append("file", file);
        fd.append("path", path);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        if (!res.ok) throw new Error("Upload failed");
        const { url } = await res.json();

        setLogoUrl(url);
        setLogoPreview(url);
      } catch (err) {
        console.error("Logo upload error:", err);
        setError("Failed to upload logo. Please try again.");
        setLogoPreview(branding.logoUrl);
      } finally {
        setIsUploadingLogo(false);
      }
    },
    [projectId, branding.logoUrl],
  );

  const handleBannerUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (!file.type.startsWith("image/")) {
        setError("Banner must be an image file");
        return;
      }

      // Max 5MB for banner
      if (file.size > 5 * 1024 * 1024) {
        setError("Banner file size must be under 5MB");
        return;
      }

      setIsUploadingBanner(true);
      setError(null);

      try {
        const localPreview = URL.createObjectURL(file);
        setBannerPreview(localPreview);

        const ext = file.name.split(".").pop() || "png";
        const path = `projects/${projectId}/banner-${Date.now()}.${ext}`;
        const fd = new FormData();
        fd.append("file", file);
        fd.append("path", path);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        if (!res.ok) throw new Error("Upload failed");
        const { url } = await res.json();

        setBannerUrl(url);
        setBannerPreview(url);
      } catch (err) {
        console.error("Banner upload error:", err);
        setError("Failed to upload banner. Please try again.");
        setBannerPreview(branding.bannerUrl);
      } finally {
        setIsUploadingBanner(false);
      }
    },
    [projectId, branding.bannerUrl],
  );

  const handleRemoveLogo = useCallback(() => {
    setLogoUrl(null);
    setLogoPreview(null);
    if (logoInputRef.current) {
      logoInputRef.current.value = "";
    }
  }, []);

  const handleRemoveBanner = useCallback(() => {
    setBannerUrl(null);
    setBannerPreview(null);
    if (bannerInputRef.current) {
      bannerInputRef.current.value = "";
    }
  }, []);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await fetch(`/api/projects/${projectId}/branding`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryColor,
          customText: customText || null,
          logoUrl,
          bannerUrl,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to save branding");
        return;
      }

      setSuccess(true);
      router.refresh();
      setTimeout(() => setSuccess(false), 3000);
    } catch {
      setError("An unexpected error occurred");
    } finally {
      setIsSaving(false);
    }
  }, [projectId, primaryColor, customText, logoUrl, bannerUrl, router]);

  const isUploading = isUploadingLogo || isUploadingBanner;

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/dashboard/projects/${projectId}`}>
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Branding</h1>
            <p className="text-muted-foreground text-sm">{projectName}</p>
          </div>
        </div>
        {isOwner && (
          <Button
            onClick={handleSave}
            disabled={isSaving || isUploading}
            size="sm"
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="size-4" />
                Save Changes
              </>
            )}
          </Button>
        )}
      </div>

      {/* Status messages */}
      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          Branding saved successfully!
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Editor Panel */}
        <div className="space-y-6">
          {/* Primary Color */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Primary Color</CardTitle>
              <CardDescription>
                The accent color used on your booking page
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  disabled={!isOwner}
                  className="h-10 w-14 cursor-pointer rounded border p-1"
                />
                <Input
                  value={primaryColor}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (/^#[0-9a-fA-F]{0,6}$/.test(val)) {
                      setPrimaryColor(val);
                    }
                  }}
                  disabled={!isOwner}
                  className="w-28 font-mono"
                  maxLength={7}
                  placeholder="#2563eb"
                />
              </div>
            </CardContent>
          </Card>

          {/* Custom Text */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Welcome Text</CardTitle>
              <CardDescription>
                Displayed at the top of your booking page
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                disabled={!isOwner}
                placeholder="Welcome! Pick a time that works for you."
                rows={3}
              />
            </CardContent>
          </Card>

          {/* Logo Upload */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Logo</CardTitle>
              <CardDescription>
                Your brand logo (recommended: 200x200px, max 2MB)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {logoPreview ? (
                <div className="relative inline-block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="h-24 w-24 rounded-lg border object-contain"
                  />
                  {isOwner && (
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      aria-label="Remove logo"
                      className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white shadow hover:bg-red-600"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
              ) : (
                isOwner && (
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={isUploadingLogo}
                    className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                  >
                    {isUploadingLogo ? (
                      <Loader2 className="size-5 animate-spin" />
                    ) : (
                      <>
                        <Upload className="size-5" />
                        <span className="text-xs">Upload</span>
                      </>
                    )}
                  </button>
                )
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </CardContent>
          </Card>

          {/* Banner Upload */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Banner</CardTitle>
              <CardDescription>
                A banner image for your booking page header (recommended:
                1200x300px, max 5MB)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {bannerPreview ? (
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bannerPreview}
                    alt="Banner preview"
                    className="h-32 w-full rounded-lg border object-cover"
                  />
                  {isOwner && (
                    <button
                      type="button"
                      onClick={handleRemoveBanner}
                      aria-label="Remove banner"
                      className="absolute right-2 top-2 rounded-full bg-red-500 p-1 text-white shadow hover:bg-red-600"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
              ) : (
                isOwner && (
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    disabled={isUploadingBanner}
                    className="flex h-32 w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                  >
                    {isUploadingBanner ? (
                      <Loader2 className="size-5 animate-spin" />
                    ) : (
                      <>
                        <Upload className="size-5" />
                        <span className="text-xs">Upload banner image</span>
                      </>
                    )}
                  </button>
                )
              )}
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                onChange={handleBannerUpload}
                className="hidden"
              />
            </CardContent>
          </Card>
        </div>

        {/* Live Preview Panel */}
        <div className="space-y-4">
          <div>
            <Label className="text-base font-semibold">Live Preview</Label>
            <p className="text-muted-foreground text-sm">
              How your booking page header will look
            </p>
          </div>
          <Card className="overflow-hidden">
            <div className="flex flex-col">
              {/* Banner area */}
              {bannerPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={bannerPreview}
                  alt="Banner"
                  className="h-36 w-full object-cover"
                />
              ) : (
                <div
                  className="h-36 w-full"
                  style={{
                    background: `linear-gradient(135deg, ${primaryColor}22 0%, ${primaryColor}44 100%)`,
                  }}
                />
              )}

              {/* Content area */}
              <div className="p-6">
                <div className="flex items-start gap-4">
                  {/* Logo */}
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoPreview}
                      alt="Logo"
                      className="-mt-12 h-16 w-16 rounded-lg border-2 border-white bg-white object-contain shadow"
                    />
                  ) : (
                    <div
                      className="-mt-12 flex h-16 w-16 items-center justify-center rounded-lg border-2 border-white shadow"
                      style={{ backgroundColor: primaryColor }}
                    >
                      <span className="text-lg font-bold text-white">
                        {projectName.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="flex-1 pt-1">
                    <h3 className="text-lg font-semibold">{projectName}</h3>
                    {customText && (
                      <p className="text-muted-foreground mt-1 text-sm">
                        {customText}
                      </p>
                    )}
                  </div>
                </div>

                {/* Mock booking UI */}
                <div className="mt-6 space-y-3">
                  <p className="text-sm font-medium">Select a duration</p>
                  <div className="flex gap-2">
                    {[15, 30, 60].map((d) => (
                      <div
                        key={d}
                        className="rounded-md border px-3 py-1.5 text-sm transition-colors"
                        style={{
                          borderColor: d === 30 ? primaryColor : undefined,
                          color: d === 30 ? primaryColor : undefined,
                          backgroundColor:
                            d === 30 ? `${primaryColor}10` : undefined,
                        }}
                      >
                        {d} min
                      </div>
                    ))}
                  </div>

                  <div className="mt-4">
                    <div
                      className="inline-block rounded-md px-4 py-2 text-sm font-medium text-white"
                      style={{ backgroundColor: primaryColor }}
                    >
                      Continue
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
