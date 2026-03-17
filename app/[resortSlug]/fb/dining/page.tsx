"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Utensils, Search, Plus, Save, AlertTriangle, Leaf, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

const DIETARY_OPTIONS = [
  "Vegetarian", "Vegan", "Halal", "Kosher", "Gluten-Free",
  "Dairy-Free", "Low-Sodium", "Diabetic", "Keto", "Jain",
];
const ALLERGY_OPTIONS = [
  "Peanuts", "Tree Nuts", "Shellfish", "Fish", "Eggs",
  "Milk", "Wheat/Gluten", "Soy", "Sesame", "Mustard",
];
const TABLE_PREFS = ["Window", "Outdoor", "Indoor", "Private Room", "Bar Seating", "No Preference"];
const SEATING_PREFS = ["High Chair", "Wheelchair Accessible", "Booth", "Regular", "Standing"];
const OCCASIONS = ["Birthday", "Anniversary", "Honeymoon", "Business Dinner", "Proposal", "Baby Shower", "Graduation"];

function TagSelector({ label, options, selected, onChange }: {
  label: string; options: string[];
  selected: string[]; onChange: (v: string[]) => void;
}) {
  const toggle = (opt: string) =>
    onChange(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt]);

  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold">{label}</Label>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt}
            onClick={() => toggle(opt)}
            className={`px-2.5 py-1 text-xs rounded-full border font-medium transition-all
              ${selected.includes(opt)
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"}`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function DiningPreferencesPage() {
  const [search, setSearch] = useState("");
  const [selectedReservation, setSelectedReservation] = useState<any | null>(null);
  const [form, setForm] = useState({
    dietaryNeeds: [] as string[],
    allergies: [] as string[],
    tablePreference: "",
    seatingPreference: "",
    occasions: [] as string[],
    notes: "",
  });

  const { data: reservations = [], isLoading } = api.reservation.list.useQuery({
    status: "CONFIRMED",
    search: search || undefined,
    limit: 30,
  });

  const { data: existingPref } = api.fb.getDiningPreferences.useQuery(
    { reservationId: selectedReservation?.id },
    { enabled: !!selectedReservation }
  );

  useEffect(() => {
    if (!selectedReservation) return;
    if (existingPref !== undefined) {
      if (existingPref) {
        setForm({
          dietaryNeeds: existingPref.dietaryNeeds,
          allergies: existingPref.allergies,
          tablePreference: existingPref.tablePreference ?? "",
          seatingPreference: existingPref.seatingPreference ?? "",
          occasions: existingPref.occasions,
          notes: existingPref.notes ?? "",
        });
      } else {
        setForm({ dietaryNeeds: [], allergies: [], tablePreference: "", seatingPreference: "", occasions: [], notes: "" });
      }
    }
  }, [existingPref, selectedReservation]);

  const upsert = api.fb.upsertDiningPreference.useMutation({
    onSuccess: () => toast.success("Dining preferences saved"),
    onError: (e) => toast.error(e.message),
  });

  const hasHighAllergens = form.allergies.length > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 h-full">
      {/* Reservation list */}
      <div className="lg:col-span-2 space-y-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Utensils className="h-5 w-5 text-indigo-600" /> Dining Preferences
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">Link to in-house reservations</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input placeholder="Search guest or room…" className="pl-9 h-9" value={search}
            onChange={(e) => setSearch(e.target.value)} />
        </div>

        <div className="space-y-1.5 overflow-y-auto max-h-[calc(100vh-260px)]">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
            ))
          ) : (reservations as any[]).length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-sm">No confirmed reservations</div>
          ) : (
            (reservations as any[]).map((res: any) => {
              const isSelected = selectedReservation?.id === res.id;
              return (
                <button
                  key={res.id}
                  onClick={() => setSelectedReservation(res)}
                  className={`w-full text-left p-3 rounded-xl border transition-all
                    ${isSelected ? "border-indigo-400 bg-indigo-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate text-sm">
                        {res.guest?.firstName} {res.guest?.lastName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {res.confirmationNo} · Check-in {format(new Date(res.checkInDate), "dd MMM")}
                      </p>
                    </div>
                    {res.diningPreferences?.length > 0 && (
                      <Leaf className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Preference form */}
      <div className="lg:col-span-3">
        {!selectedReservation ? (
          <div className="h-full flex items-center justify-center text-slate-400 border-2 border-dashed rounded-2xl">
            <div className="text-center">
              <Utensils className="h-10 w-10 mx-auto mb-2 text-slate-300" />
              <p className="font-medium">Select a reservation</p>
              <p className="text-sm mt-1">to set dining preferences</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
            {/* Guest info */}
            <div className="flex items-start justify-between">
              <div>
                <p className="font-bold text-slate-900 text-lg">
                  {selectedReservation.guest?.firstName} {selectedReservation.guest?.lastName}
                </p>
                <p className="text-sm text-slate-500">
                  {selectedReservation.confirmationNo} ·
                  Check-in: {format(new Date(selectedReservation.checkInDate), "dd MMM")} –
                  Check-out: {format(new Date(selectedReservation.checkOutDate), "dd MMM")}
                </p>
              </div>
              {existingPref && (
                <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Preferences Set</Badge>
              )}
            </div>

            {hasHighAllergens && (
              <div className="flex items-center gap-2 p-3 bg-red-50 rounded-xl border border-red-200 text-red-700 text-sm">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span className="font-medium">Allergens noted — flag for kitchen: {form.allergies.join(", ")}</span>
              </div>
            )}

            <TagSelector label="Dietary Needs" options={DIETARY_OPTIONS}
              selected={form.dietaryNeeds}
              onChange={(v) => setForm((f) => ({ ...f, dietaryNeeds: v }))} />

            <TagSelector label="Allergies" options={ALLERGY_OPTIONS}
              selected={form.allergies}
              onChange={(v) => setForm((f) => ({ ...f, allergies: v }))} />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Table Preference</Label>
                <div className="flex flex-wrap gap-1.5">
                  {TABLE_PREFS.map((p) => (
                    <button key={p} onClick={() => setForm((f) => ({ ...f, tablePreference: f.tablePreference === p ? "" : p }))}
                      className={`px-2.5 py-1 text-xs rounded-full border font-medium transition-all
                        ${form.tablePreference === p ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200"}`}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Seating</Label>
                <div className="flex flex-wrap gap-1.5">
                  {SEATING_PREFS.map((p) => (
                    <button key={p} onClick={() => setForm((f) => ({ ...f, seatingPreference: f.seatingPreference === p ? "" : p }))}
                      className={`px-2.5 py-1 text-xs rounded-full border font-medium transition-all
                        ${form.seatingPreference === p ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200"}`}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <TagSelector label="Special Occasions" options={OCCASIONS}
              selected={form.occasions}
              onChange={(v) => setForm((f) => ({ ...f, occasions: v }))} />

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Additional Notes</Label>
              <Textarea placeholder="Birthday cake arrangement, champagne on arrival, dietary coach notes…"
                rows={3} value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>

            <div className="flex justify-end pt-2">
              <Button
                className="gap-2 bg-indigo-600 hover:bg-indigo-700"
                disabled={upsert.isPending}
                onClick={() => upsert.mutate({
                  reservationId: selectedReservation.id,
                  guestId: selectedReservation.guestId ?? undefined,
                  ...form,
                  tablePreference: form.tablePreference || undefined,
                  seatingPreference: form.seatingPreference || undefined,
                  notes: form.notes || undefined,
                })}
              >
                <Save className="h-4 w-4" />
                {upsert.isPending ? "Saving…" : "Save Preferences"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
