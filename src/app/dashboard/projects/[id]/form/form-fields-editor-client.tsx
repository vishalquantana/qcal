"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Loader2,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FormField {
  id: string;
  label: string;
  type: "text" | "email" | "phone" | "textarea";
  required: number;
  sortOrder: number;
}

interface FormFieldsEditorClientProps {
  projectId: string;
  projectName: string;
  fields: FormField[];
  isOwner: boolean;
}

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "textarea", label: "Text Area" },
] as const;

export function FormFieldsEditorClient({
  projectId,
  projectName,
  fields,
  isOwner,
}: FormFieldsEditorClientProps) {
  const router = useRouter();

  // Separate implicit from custom fields
  const implicitFields = fields.filter((f) => f.id.startsWith("__"));
  const initialCustomFields = fields.filter((f) => !f.id.startsWith("__"));

  const [customFields, setCustomFields] = useState<FormField[]>(
    initialCustomFields.map((f, idx) => ({
      ...f,
      sortOrder: idx,
    })),
  );

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleAddField = useCallback(() => {
    const newField: FormField = {
      id: `temp-${Date.now()}`,
      label: "",
      type: "text",
      required: 0,
      sortOrder: customFields.length,
    };
    setCustomFields((prev) => [...prev, newField]);
  }, [customFields.length]);

  const handleRemoveField = useCallback((index: number) => {
    setCustomFields((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      return updated.map((f, i) => ({ ...f, sortOrder: i }));
    });
  }, []);

  const handleUpdateField = useCallback(
    (index: number, updates: Partial<FormField>) => {
      setCustomFields((prev) =>
        prev.map((f, i) => (i === index ? { ...f, ...updates } : f)),
      );
    },
    [],
  );

  const handleMoveUp = useCallback((index: number) => {
    if (index === 0) return;
    setCustomFields((prev) => {
      const updated = [...prev];
      [updated[index - 1], updated[index]] = [
        updated[index],
        updated[index - 1],
      ];
      return updated.map((f, i) => ({ ...f, sortOrder: i }));
    });
  }, []);

  const handleMoveDown = useCallback((index: number) => {
    setCustomFields((prev) => {
      if (index >= prev.length - 1) return prev;
      const updated = [...prev];
      [updated[index], updated[index + 1]] = [
        updated[index + 1],
        updated[index],
      ];
      return updated.map((f, i) => ({ ...f, sortOrder: i }));
    });
  }, []);

  const handleSave = useCallback(async () => {
    // Validate that all fields have labels
    for (let i = 0; i < customFields.length; i++) {
      if (!customFields[i].label.trim()) {
        setError(`Field ${i + 1} is missing a label`);
        return;
      }
    }

    setIsSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const payload = customFields.map((f) => ({
        label: f.label.trim(),
        type: f.type,
        required: f.required ? true : false,
        sortOrder: f.sortOrder,
      }));

      const res = await fetch(`/api/projects/${projectId}/fields`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to save form fields");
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
  }, [customFields, projectId, router]);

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
            <h1 className="text-2xl font-bold tracking-tight">
              Booking Form Fields
            </h1>
            <p className="text-muted-foreground text-sm">{projectName}</p>
          </div>
        </div>
        {isOwner && (
          <Button onClick={handleSave} disabled={isSaving} size="sm">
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
          Form fields saved successfully!
        </div>
      )}

      <div className="space-y-4">
        {/* Implicit Fields (Name + Email) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Default Fields</CardTitle>
            <CardDescription>
              These fields are always included in the booking form and cannot be
              removed
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {implicitFields.map((field) => (
              <div
                key={field.id}
                className="flex items-center gap-3 rounded-md border bg-muted/50 px-4 py-3"
              >
                <Lock className="text-muted-foreground size-4 shrink-0" />
                <div className="flex-1">
                  <span className="text-sm font-medium">{field.label}</span>
                  <span className="text-muted-foreground ml-2 text-xs">
                    ({field.type})
                  </span>
                </div>
                <span className="text-muted-foreground text-xs">Required</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Custom Fields */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Custom Fields</CardTitle>
            <CardDescription>
              Add additional fields to collect information from clients when they
              book
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {customFields.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-sm">
                No custom fields yet. Click &quot;Add Field&quot; below to add
                one.
              </p>
            ) : (
              <div className="space-y-3">
                {customFields.map((field, index) => (
                  <div
                    key={field.id}
                    className="flex items-start gap-3 rounded-md border p-4"
                  >
                    {/* Reorder buttons */}
                    {isOwner && (
                      <div className="flex flex-col gap-0.5 pt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="size-6 p-0"
                          onClick={() => handleMoveUp(index)}
                          disabled={index === 0}
                          aria-label="Move field up"
                        >
                          <ChevronUp className="size-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="size-6 p-0"
                          onClick={() => handleMoveDown(index)}
                          disabled={index === customFields.length - 1}
                          aria-label="Move field down"
                        >
                          <ChevronDown className="size-3" />
                        </Button>
                      </div>
                    )}

                    {/* Field config */}
                    <div className="grid flex-1 gap-3 sm:grid-cols-3">
                      {/* Label */}
                      <div className="space-y-1">
                        <Label className="text-xs">Label</Label>
                        <Input
                          value={field.label}
                          onChange={(e) =>
                            handleUpdateField(index, { label: e.target.value })
                          }
                          disabled={!isOwner}
                          placeholder="Field label"
                          className="h-9"
                        />
                      </div>

                      {/* Type */}
                      <div className="space-y-1">
                        <Label className="text-xs">Type</Label>
                        <Select
                          value={field.type}
                          onValueChange={(value) =>
                            handleUpdateField(index, {
                              type: value as FormField["type"],
                            })
                          }
                          disabled={!isOwner}
                        >
                          <SelectTrigger className="h-9 w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {FIELD_TYPES.map((ft) => (
                              <SelectItem key={ft.value} value={ft.value}>
                                {ft.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Required + Delete */}
                      <div className="flex items-end gap-3">
                        <div className="flex items-center gap-2 pb-1">
                          <Checkbox
                            id={`required-${field.id}`}
                            checked={field.required === 1}
                            onCheckedChange={(checked) =>
                              handleUpdateField(index, {
                                required: checked ? 1 : 0,
                              })
                            }
                            disabled={!isOwner}
                          />
                          <Label
                            htmlFor={`required-${field.id}`}
                            className="text-xs"
                          >
                            Required
                          </Label>
                        </div>

                        {isOwner && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="ml-auto size-9 p-0 text-red-500 hover:text-red-600"
                            onClick={() => handleRemoveField(index)}
                            aria-label="Remove field"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add field button */}
            {isOwner && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleAddField}
                className="w-full"
              >
                <Plus className="size-4" />
                Add Field
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
