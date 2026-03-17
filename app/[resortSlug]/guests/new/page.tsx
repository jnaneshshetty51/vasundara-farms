"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";

const schema = z.object({
  firstName: z.string().min(1, "Required"),
  lastName: z.string().min(1, "Required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional(),
  nationality: z.string().optional(),
  documentType: z.string().optional(),
  documentNo: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function NewGuestPage() {
  const params = useParams();
  const router = useRouter();
  const resortSlug = params.resortSlug as string;

  const form = useForm<FormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(schema) as any,
    defaultValues: { country: "India" },
  });

  const createGuest = api.guest.create.useMutation({
    onSuccess: (guest) => {
      toast.success(`Guest profile created for ${guest.firstName} ${guest.lastName}`);
      router.push(`/${resortSlug}/guests/${guest.id}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const onSubmit = (data: FormData) => {
    createGuest.mutate({
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email || undefined,
      phone: data.phone || undefined,
      nationality: data.nationality || undefined,
      documentType: data.documentType as Parameters<typeof createGuest.mutate>[0]["documentType"] || undefined,
      documentNo: data.documentNo || undefined,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      gender: data.gender as Parameters<typeof createGuest.mutate>[0]["gender"] || undefined,
      address: data.address || undefined,
      city: data.city || undefined,
      country: data.country || undefined,
      notes: data.notes || undefined,
    });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/${resortSlug}/guests`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h2 className="text-xl font-bold text-gray-900">New Guest Profile</h2>
          <p className="text-sm text-gray-500 mt-0.5">Create a new guest record</p>
        </div>
      </div>

      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <form onSubmit={(form.handleSubmit as any)(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Personal Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>First Name *</Label>
                <Input {...form.register("firstName")} className="mt-1" placeholder="John" />
                {form.formState.errors.firstName && (
                  <p className="text-xs text-red-500 mt-1">{form.formState.errors.firstName.message}</p>
                )}
              </div>
              <div>
                <Label>Last Name *</Label>
                <Input {...form.register("lastName")} className="mt-1" placeholder="Smith" />
                {form.formState.errors.lastName && (
                  <p className="text-xs text-red-500 mt-1">{form.formState.errors.lastName.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Email</Label>
                <Input type="email" {...form.register("email")} className="mt-1" placeholder="john@example.com" />
                {form.formState.errors.email && (
                  <p className="text-xs text-red-500 mt-1">{form.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <Label>Phone</Label>
                <Input {...form.register("phone")} className="mt-1" placeholder="+91 98765 43210" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Date of Birth</Label>
                <Input type="date" {...form.register("dateOfBirth")} className="mt-1" />
              </div>
              <div>
                <Label>Gender</Label>
                <Select onValueChange={(v) => form.setValue("gender", v)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MALE">Male</SelectItem>
                    <SelectItem value="FEMALE">Female</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Nationality</Label>
                <Input {...form.register("nationality")} className="mt-1" placeholder="Indian" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Identity Document</CardTitle>
            <CardDescription>For government-mandated guest registration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Document Type</Label>
                <Select onValueChange={(v) => form.setValue("documentType", v)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PASSPORT">Passport</SelectItem>
                    <SelectItem value="NATIONAL_ID">National ID / Aadhaar</SelectItem>
                    <SelectItem value="DRIVERS_LICENSE">Driver&apos;s License</SelectItem>
                    <SelectItem value="VISA">Visa</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Document Number</Label>
                <Input {...form.register("documentNo")} className="mt-1" placeholder="A123456789" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Address</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Street Address</Label>
              <Input {...form.register("address")} className="mt-1" placeholder="123 Main Street" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>City</Label>
                <Input {...form.register("city")} className="mt-1" placeholder="Mumbai" />
              </div>
              <div>
                <Label>Country</Label>
                <Input {...form.register("country")} className="mt-1" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              {...form.register("notes")}
              placeholder="Any internal notes about this guest..."
              rows={3}
            />
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" asChild>
            <Link href={`/${resortSlug}/guests`}>Cancel</Link>
          </Button>
          <Button
            type="submit"
            disabled={createGuest.isPending}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            {createGuest.isPending ? "Creating..." : "Create Guest Profile"}
          </Button>
        </div>
      </form>
    </div>
  );
}
