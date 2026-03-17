"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  FlaskConical, Plus, Trash2, Search, ChefHat, TrendingUp, TrendingDown, Minus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";

const GP_COLOR = (pct: number) =>
  pct >= 65 ? "text-emerald-600" : pct >= 45 ? "text-amber-600" : "text-red-600";

const GP_BADGE = (pct: number) =>
  pct >= 65 ? "bg-emerald-100 text-emerald-700" : pct >= 45 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700";

export default function RecipeCostingPage() {
  const utils = api.useUtils();
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [search, setSearch] = useState("");
  const [editItem, setEditItem] = useState<any | null>(null);
  const [addIngredient, setAddIngredient] = useState({ inventoryItemId: "", quantity: "", unit: "" });

  const { data: outlets = [] } = api.fb.getOutlets.useQuery();
  const { data: items = [], isLoading } = api.fb.getAllMenuItemsWithCost.useQuery(
    { outletId: selectedOutlet },
    { enabled: !!selectedOutlet }
  );
  const { data: itemWithRecipe, refetch: refetchRecipe } = api.fb.getMenuItemWithRecipe.useQuery(
    { menuItemId: editItem?.id ?? "" },
    { enabled: !!editItem?.id }
  );
  const { data: inventoryItems = [] } = api.inventory.getItems.useQuery(
    undefined, { staleTime: 60_000, enabled: !!editItem }
  );

  const upsertRecipe = api.fb.upsertRecipeItem.useMutation({
    onSuccess: () => { void refetchRecipe(); toast.success("Recipe updated"); setAddIngredient({ inventoryItemId: "", quantity: "", unit: "" }); },
    onError: (e) => toast.error(e.message),
  });
  const deleteRecipe = api.fb.deleteRecipeItem.useMutation({
    onSuccess: () => { void refetchRecipe(); toast.success("Ingredient removed"); },
    onError: (e) => toast.error(e.message),
  });

  const filtered = (items as any[]).filter((i: any) =>
    !search || i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.menuSection?.name.toLowerCase().includes(search.toLowerCase())
  );

  const recipe = itemWithRecipe?.recipe ?? [];
  const recipeCost = itemWithRecipe?.recipeCost ?? 0;
  const gpPercent = itemWithRecipe?.gpPercent ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FlaskConical className="h-6 w-6 text-indigo-600" /> Recipe Costing
          </h1>
          <p className="text-sm text-slate-500 mt-1">Build recipes, track ingredient costs & gross profit</p>
        </div>
        <Select value={selectedOutlet} onValueChange={setSelectedOutlet}>
          <SelectTrigger className="w-48 h-9">
            <SelectValue placeholder="Select outlet…" />
          </SelectTrigger>
          <SelectContent>
            {(outlets as any[]).map((o: any) => (
              <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!selectedOutlet ? (
        <div className="h-48 flex items-center justify-center text-slate-400 border-2 border-dashed rounded-2xl">
          <div className="text-center">
            <ChefHat className="h-10 w-10 mx-auto mb-2 text-slate-300" />
            <p>Select an outlet to manage recipes</p>
          </div>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input placeholder="Search menu items…" className="pl-9" value={search}
              onChange={(e) => setSearch(e.target.value)} />
          </div>

          {isLoading ? (
            <div className="space-y-2">{[1,2,3,4,5].map((i) => <div key={i} className="h-14 bg-slate-100 rounded-xl animate-pulse" />)}</div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3 text-left font-semibold">Item</th>
                    <th className="px-5 py-3 text-left font-semibold">Section</th>
                    <th className="px-5 py-3 text-right font-semibold">Selling Price</th>
                    <th className="px-5 py-3 text-right font-semibold">Recipe Cost</th>
                    <th className="px-5 py-3 text-right font-semibold">GP %</th>
                    <th className="px-5 py-3 text-right font-semibold">GP ₹</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((item: any) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          {item.isVegetarian && <span className="w-3 h-3 rounded-full border-2 border-green-500 bg-green-100 flex-shrink-0" />}
                          <span className="font-medium text-slate-900">{item.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-500">{item.menuSection?.name}</td>
                      <td className="px-5 py-3 text-right font-medium">₹{Number(item.price).toFixed(2)}</td>
                      <td className="px-5 py-3 text-right">
                        {item.recipe?.length > 0
                          ? <span className="text-slate-700">₹{item.cost.toFixed(2)}</span>
                          : <span className="text-slate-300 italic text-xs">No recipe</span>}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {item.recipe?.length > 0 ? (
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${GP_BADGE(item.gpPct)}`}>
                            {item.gpPct}%
                          </span>
                        ) : "–"}
                      </td>
                      <td className={`px-5 py-3 text-right font-semibold ${item.recipe?.length > 0 ? GP_COLOR(item.gpPct) : "text-slate-300"}`}>
                        {item.recipe?.length > 0 ? `₹${item.gp.toFixed(2)}` : "–"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
                          onClick={() => setEditItem(item)}>
                          <FlaskConical className="h-3.5 w-3.5" />
                          {item.recipe?.length > 0 ? "Edit Recipe" : "Add Recipe"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="py-12 text-center text-slate-400">No items found</div>
              )}
            </div>
          )}
        </>
      )}

      {/* Recipe editor dialog */}
      <Dialog open={!!editItem} onOpenChange={(o) => !o && setEditItem(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-indigo-600" /> {editItem?.name} — Recipe
            </DialogTitle>
          </DialogHeader>

          {/* Cost summary */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl">
            <div className="text-center">
              <p className="text-xs text-slate-500">Selling Price</p>
              <p className="text-xl font-black text-slate-900">₹{Number(editItem?.price ?? 0).toFixed(2)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-slate-500">Recipe Cost</p>
              <p className="text-xl font-black text-red-600">₹{recipeCost.toFixed(2)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-slate-500">Gross Profit</p>
              <p className={`text-xl font-black ${GP_COLOR(gpPercent)}`}>{gpPercent}%</p>
            </div>
          </div>

          {/* GP visual bar */}
          <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all ${gpPercent >= 65 ? "bg-emerald-500" : gpPercent >= 45 ? "bg-amber-500" : "bg-red-500"}`}
              style={{ width: `${Math.min(100, Math.max(0, gpPercent))}%` }} />
          </div>

          {/* Ingredient list */}
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-700">Ingredients</p>
            {recipe.length === 0 ? (
              <p className="text-sm text-slate-400 italic">No ingredients yet — add below</p>
            ) : (
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                {recipe.map((r: any) => {
                  const cost = r.inventoryItem.batches[0]?.unitCost ?? 0;
                  const lineCost = Number(r.quantity) * Number(cost);
                  return (
                    <div key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900">{r.inventoryItem.name}</p>
                        <p className="text-xs text-slate-500">{Number(r.quantity)} {r.unit}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Unit cost: ₹{Number(cost).toFixed(2)}</p>
                        <p className="text-sm font-semibold text-red-600">₹{lineCost.toFixed(2)}</p>
                      </div>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-slate-400 hover:text-red-500"
                        onClick={() => deleteRecipe.mutate({ id: r.id })}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add ingredient */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="text-sm font-semibold text-slate-700">Add Ingredient</p>
            <div className="grid grid-cols-[1fr_80px_80px_auto] gap-2 items-end">
              <div className="space-y-1">
                <Label className="text-xs">Ingredient</Label>
                <Select value={addIngredient.inventoryItemId}
                  onValueChange={(v) => setAddIngredient((f) => ({ ...f, inventoryItemId: v }))}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select…" /></SelectTrigger>
                  <SelectContent>
                    {(inventoryItems as any[]).map((i: any) => (
                      <SelectItem key={i.id} value={i.id} className="text-sm">
                        {i.name} ({i.unit})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Qty</Label>
                <Input type="number" min={0} step="0.001" className="h-8 text-sm"
                  value={addIngredient.quantity}
                  onChange={(e) => setAddIngredient((f) => ({ ...f, quantity: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Unit</Label>
                <Input placeholder="g / ml" className="h-8 text-sm"
                  value={addIngredient.unit}
                  onChange={(e) => setAddIngredient((f) => ({ ...f, unit: e.target.value }))} />
              </div>
              <Button size="sm" className="h-8 gap-1"
                disabled={!addIngredient.inventoryItemId || !addIngredient.quantity || !addIngredient.unit || upsertRecipe.isPending}
                onClick={() => editItem && upsertRecipe.mutate({
                  menuItemId: editItem.id,
                  inventoryItemId: addIngredient.inventoryItemId,
                  quantity: parseFloat(addIngredient.quantity),
                  unit: addIngredient.unit,
                })}>
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditItem(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
