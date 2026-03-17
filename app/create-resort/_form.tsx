"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TRPCReactProvider } from "@/lib/trpc/provider";

const schema = z.object({
  name: z.string().min(2, "Resort name must be at least 2 characters"),
  slug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Only lowercase letters, numbers, and hyphens"),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().default("India"),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  timezone: z.string().default("Asia/Kolkata"),
  currency: z.string().default("INR"),
  currencySymbol: z.string().default("₹"),
  checkInTime: z.string().default("14:00"),
  checkOutTime: z.string().default("11:00"),
});

type FormData = z.infer<typeof schema>;

function CreateResortForm() {
  const router = useRouter();
  const [step, setStep] = useState(1);

  const form = useForm<FormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(schema) as any,
    defaultValues: {
      name: "Vasundara Farms",
      slug: "vasundara-farms",
      country: "India",
      timezone: "Asia/Kolkata",
      currency: "INR",
      currencySymbol: "₹",
      checkInTime: "14:00",
      checkOutTime: "11:00",
    },
  });

  const createResort = api.resort.create.useMutation({
    onSuccess: (resort) => {
      toast.success("Vasundara Farms initialised successfully!");
      router.push(`/${resort.slug}/overview`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const onSubmit = (data: FormData) => {
    createResort.mutate(data);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="h-12 w-12 rounded-xl bg-emerald-700 flex items-center justify-center text-2xl">
              🌿
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Vasundara Farms</h1>
          </div>
          <p className="text-gray-600">First-time setup — initialise your property</p>
        </div>

        {/* Steps indicator */}
        <div className="flex items-center gap-2 mb-6">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  s <= step
                    ? "bg-emerald-700 text-white"
                    : "bg-gray-200 text-gray-500"
                }`}
              >
                {s}
              </div>
              {s < 3 && <div className={`flex-1 h-1 ${s < step ? "bg-emerald-700" : "bg-gray-200"}`} style={{ width: "60px" }} />}
            </div>
          ))}
          <div className="ml-4 text-sm text-gray-500">
            {step === 1 && "Basic Info"}
            {step === 2 && "Location"}
            {step === 3 && "Settings"}
          </div>
        </div>

        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <form onSubmit={(form.handleSubmit as any)(onSubmit)}>
          {step === 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>Confirm the property details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="name">Property Name *</Label>
                  <Input
                    id="name"
                    placeholder="Vasundara Farms"
                    {...form.register("name")}
                    className="mt-1"
                  />
                  {form.formState.errors.name && (
                    <p className="text-sm text-red-500 mt-1">{form.formState.errors.name.message}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="slug">URL Slug *</Label>
                  <Input
                    id="slug"
                    placeholder="vasundara-farms"
                    {...form.register("slug")}
                    className="mt-1"
                  />
                  {form.formState.errors.slug && (
                    <p className="text-sm text-red-500 mt-1">{form.formState.errors.slug.message}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" placeholder="+91 98765 43210" {...form.register("phone")} className="mt-1" />
                </div>

                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" placeholder="info@vasundarafarms.com" {...form.register("email")} className="mt-1" />
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="button" className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setStep(2)}>
                    Next →
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <CardHeader>
                <CardTitle>Location</CardTitle>
                <CardDescription>Where is the property located?</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="address">Address</Label>
                  <Input id="address" placeholder="Village Road, Dist." {...form.register("address")} className="mt-1" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="city">City</Label>
                    <Input id="city" placeholder="City" {...form.register("city")} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="state">State</Label>
                    <Input id="state" placeholder="State" {...form.register("state")} className="mt-1" />
                  </div>
                </div>
                <div>
                  <Label htmlFor="country">Country</Label>
                  <Input id="country" {...form.register("country")} className="mt-1" />
                </div>

                <div className="flex justify-between pt-2">
                  <Button type="button" variant="outline" onClick={() => setStep(1)}>
                    ← Back
                  </Button>
                  <Button type="button" className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setStep(3)}>
                    Next →
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <CardHeader>
                <CardTitle>Settings</CardTitle>
                <CardDescription>Configure check-in/out times and currency</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="checkInTime">Check-in Time</Label>
                    <Input id="checkInTime" type="time" {...form.register("checkInTime")} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="checkOutTime">Check-out Time</Label>
                    <Input id="checkOutTime" type="time" {...form.register("checkOutTime")} className="mt-1" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="currency">Currency Code</Label>
                    <Input id="currency" placeholder="INR" {...form.register("currency")} className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="currencySymbol">Currency Symbol</Label>
                    <Input id="currencySymbol" placeholder="₹" {...form.register("currencySymbol")} className="mt-1" />
                  </div>
                </div>

                <div>
                  <Label htmlFor="timezone">Timezone</Label>
                  <Input id="timezone" placeholder="Asia/Kolkata" {...form.register("timezone")} className="mt-1" />
                </div>

                <div className="flex justify-between pt-2">
                  <Button type="button" variant="outline" onClick={() => setStep(2)}>
                    ← Back
                  </Button>
                  <Button type="submit" disabled={createResort.isPending} className="bg-emerald-700 hover:bg-emerald-800">
                    {createResort.isPending ? "Setting up..." : "🌿 Initialise Property"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </form>
      </div>
    </div>
  );
}

export default function CreateResortClientPage() {
  return (
    <TRPCReactProvider>
      <CreateResortForm />
    </TRPCReactProvider>
  );
}
