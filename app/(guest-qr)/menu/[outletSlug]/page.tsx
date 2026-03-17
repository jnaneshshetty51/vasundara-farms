"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ShoppingCart, Plus, Minus, X, ChefHat, Leaf, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface ModifierOption { label: string; price: number }
interface Modifier { id: string; name: string; options: ModifierOption[]; isRequired: boolean; multiSelect: boolean }
interface MenuItem {
  id: string; name: string; description?: string; price: number; imageUrl?: string;
  isVegetarian: boolean; isVegan: boolean; isGlutenFree: boolean;
  preparationMin: number; modifiers: Modifier[];
}
interface MenuSection { id: string; name: string; menuItems: MenuItem[] }
interface MenuData {
  outletId: string; outletName: string; outletType: string;
  resort: { name: string; logoUrl?: string; primaryColor?: string };
  sections: MenuSection[];
}

interface CartItem {
  menuItemId: string; name: string; price: number; qty: number;
  modifiers: Record<string, string>; notes: string; totalPrice: number;
}

export default function QRMenuPage() {
  const { outletSlug } = useParams<{ outletSlug: string }>();
  const searchParams = useSearchParams();
  const tableNo = searchParams.get("table") ?? undefined;
  const roomNo = searchParams.get("room") ?? undefined;

  const [menuData, setMenuData] = useState<MenuData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string>("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [modifierDialog, setModifierDialog] = useState<MenuItem | null>(null);
  const [modifierSelections, setModifierSelections] = useState<Record<string, string>>({});
  const [itemNotes, setItemNotes] = useState("");

  useEffect(() => {
    void fetch(`/api/qr/${outletSlug}`)
      .then((r) => r.json())
      .then((data: MenuData | { error: string }) => {
        if ("error" in data) { setError(data.error); }
        else { setMenuData(data); if (data.sections[0]) setActiveSection(data.sections[0].id); }
      })
      .catch(() => setError("Failed to load menu"))
      .finally(() => setLoading(false));
  }, [outletSlug]);

  const cartTotal = cart.reduce((s, i) => s + i.totalPrice, 0);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  const addToCart = (item: MenuItem) => {
    if (item.modifiers.length > 0) {
      setModifierDialog(item);
      setModifierSelections({});
      setItemNotes("");
      return;
    }
    addItemWithModifiers(item, {}, "");
  };

  const addItemWithModifiers = (item: MenuItem, mods: Record<string, string>, notes: string) => {
    const modTotal = Object.values(mods).reduce((s, opt) => {
      const price = parseFloat(opt.split("|")[1] ?? "0");
      return s + price;
    }, 0);
    const totalPrice = (item.price + modTotal) * 1;

    setCart((c) => {
      const key = `${item.id}-${JSON.stringify(mods)}`;
      const existing = c.find((ci) => `${ci.menuItemId}-${JSON.stringify(ci.modifiers)}` === key);
      if (existing) {
        return c.map((ci) =>
          `${ci.menuItemId}-${JSON.stringify(ci.modifiers)}` === key
            ? { ...ci, qty: ci.qty + 1, totalPrice: ci.totalPrice + totalPrice }
            : ci
        );
      }
      return [...c, { menuItemId: item.id, name: item.name, price: item.price + modTotal, qty: 1, modifiers: mods, notes, totalPrice }];
    });
    toast.success(`${item.name} added`);
  };

  const updateQty = (idx: number, delta: number) => {
    setCart((c) => {
      const updated = c.map((item, i) => {
        if (i !== idx) return item;
        const newQty = item.qty + delta;
        return { ...item, qty: newQty, totalPrice: item.price * newQty };
      });
      return updated.filter((i) => i.qty > 0);
    });
  };

  const placeOrder = async () => {
    if (!guestName.trim()) { toast.error("Please enter your name"); return; }
    if (cart.length === 0) { toast.error("Cart is empty"); return; }
    setPlacing(true);
    try {
      const res = await fetch(`/api/qr/${outletSlug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableNo, roomNumber: roomNo, guestName,
          items: cart.map((ci) => ({
            menuItemId: ci.menuItemId,
            qty: ci.qty,
            modifiers: ci.modifiers,
            notes: ci.notes || undefined,
          })),
        }),
      });
      const data = await res.json() as { orderId: string };
      setOrderId(data.orderId);
      setPlaced(true);
      setCart([]);
      setCartOpen(false);
    } catch {
      toast.error("Failed to place order. Please try again.");
    } finally {
      setPlacing(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
    </div>
  );
  if (error || !menuData) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center text-slate-500">
        <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-red-400" />
        <p className="font-medium">{error ?? "Menu not available"}</p>
      </div>
    </div>
  );
  if (placed) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <CheckCircle2 className="h-16 w-16 text-green-500 mb-4" />
      <h1 className="text-2xl font-bold text-slate-900">Order Placed!</h1>
      <p className="text-slate-500 mt-2 mb-1">Your order #{orderId?.slice(-6).toUpperCase()} has been sent to the kitchen.</p>
      {tableNo && <p className="text-indigo-600 font-medium">Table {tableNo}</p>}
      <p className="text-xs text-slate-400 mt-6">A staff member will assist you shortly.</p>
      <button onClick={() => setPlaced(false)} className="mt-6 text-sm text-indigo-600 underline">Order more</button>
    </div>
  );

  const accent = menuData.resort.primaryColor ?? "#4f46e5";

  return (
    <div className="min-h-screen bg-slate-50 max-w-md mx-auto relative">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-3">
          {menuData.resort.logoUrl ? (
            <img src={menuData.resort.logoUrl} alt="logo" className="h-8 w-8 rounded-lg object-cover" />
          ) : (
            <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center">
              <ChefHat className="h-5 w-5 text-indigo-600" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="font-bold text-slate-900 text-sm truncate">{menuData.outletName}</p>
            <p className="text-xs text-slate-500">{menuData.resort.name}{tableNo ? ` · Table ${tableNo}` : ""}{roomNo ? ` · Room ${roomNo}` : ""}</p>
          </div>
          <button
            onClick={() => setCartOpen(true)}
            className="relative p-2 rounded-full bg-indigo-600 text-white"
            style={{ backgroundColor: accent }}
          >
            <ShoppingCart className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>
        </div>

        {/* Section tabs */}
        <div className="flex gap-2 mt-3 overflow-x-auto pb-1 -mx-1 px-1">
          {menuData.sections.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSection(s.id)}
              className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium border transition-all
                ${activeSection === s.id ? "text-white border-transparent" : "bg-white text-slate-600 border-slate-200"}`}
              style={activeSection === s.id ? { backgroundColor: accent, borderColor: accent } : {}}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* Menu items */}
      <div className="px-4 py-4 space-y-3 pb-24">
        {menuData.sections
          .filter((s) => !activeSection || s.id === activeSection)
          .map((section) => (
            <div key={section.id}>
              <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">{section.name}</h2>
              <div className="space-y-2">
                {section.menuItems.map((item) => {
                  const inCart = cart.filter((ci) => ci.menuItemId === item.id).reduce((s, ci) => s + ci.qty, 0);
                  return (
                    <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-3 flex gap-3">
                      {item.imageUrl && (
                        <img src={item.imageUrl} alt={item.name} className="w-20 h-20 rounded-lg object-cover flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {item.isVegetarian && <span className="w-3 h-3 rounded-sm border-2 border-green-500 bg-green-50 flex-shrink-0" />}
                              {item.isVegan && <Leaf className="h-3 w-3 text-green-600 flex-shrink-0" />}
                              <span className="font-semibold text-slate-900 text-sm">{item.name}</span>
                            </div>
                            {item.description && (
                              <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{item.description}</p>
                            )}
                            <div className="flex items-center gap-2 mt-1.5">
                              <span className="font-bold text-slate-900">₹{Number(item.price).toFixed(0)}</span>
                              {item.preparationMin > 0 && (
                                <span className="text-[10px] text-slate-400">{item.preparationMin} min</span>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => addToCart(item)}
                            className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white shadow"
                            style={{ backgroundColor: accent }}
                          >
                            {inCart > 0 ? <span className="text-xs font-bold">{inCart}</span> : <Plus className="h-4 w-4" />}
                          </button>
                        </div>
                        {item.modifiers.length > 0 && (
                          <p className="text-[10px] text-indigo-500 mt-1">Customisable</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
      </div>

      {/* Cart sheet */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40" onClick={(e) => e.target === e.currentTarget && setCartOpen(false)}>
          <div className="bg-white rounded-t-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <h2 className="font-bold text-slate-900">Your Order</h2>
              <button onClick={() => setCartOpen(false)}><X className="h-5 w-5 text-slate-500" /></button>
            </div>
            <div className="overflow-y-auto flex-1 px-5 py-3 space-y-3">
              {cart.length === 0 ? (
                <p className="text-center text-slate-400 py-8">Cart is empty</p>
              ) : (
                cart.map((ci, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{ci.name}</p>
                      {Object.entries(ci.modifiers).length > 0 && (
                        <p className="text-xs text-slate-400 truncate">
                          {Object.values(ci.modifiers).map((v) => v.split("|")[0]).join(", ")}
                        </p>
                      )}
                      <p className="text-xs text-slate-500">₹{ci.price.toFixed(0)} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button className="w-6 h-6 rounded-full border border-slate-200 flex items-center justify-center" onClick={() => updateQty(idx, -1)}>
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="text-sm font-bold w-4 text-center">{ci.qty}</span>
                      <button className="w-6 h-6 rounded-full border border-slate-200 flex items-center justify-center" onClick={() => updateQty(idx, 1)}>
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-sm font-bold text-slate-900 w-16 text-right">₹{ci.totalPrice.toFixed(0)}</p>
                  </div>
                ))
              )}
            </div>
            {cart.length > 0 && (
              <div className="px-5 py-4 border-t space-y-3">
                <div className="flex justify-between text-sm font-semibold">
                  <span>Subtotal</span><span>₹{cartTotal.toFixed(0)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>GST (5%)</span><span>₹{(cartTotal * 0.05).toFixed(0)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Total</span><span>₹{(cartTotal * 1.05).toFixed(0)}</span>
                </div>
                <Input placeholder="Your name *" value={guestName}
                  onChange={(e) => setGuestName(e.target.value)} className="mt-1" />
                <Button className="w-full h-12 text-base font-bold gap-2" disabled={placing}
                  style={{ backgroundColor: accent }}
                  onClick={() => void placeOrder()}>
                  {placing ? <><Loader2 className="h-4 w-4 animate-spin" /> Placing…</> : `Place Order · ₹${(cartTotal * 1.05).toFixed(0)}`}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modifier dialog */}
      {modifierDialog && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40">
          <div className="bg-white rounded-t-2xl w-full max-w-md max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <h3 className="font-bold text-slate-900">{modifierDialog.name}</h3>
              <button onClick={() => setModifierDialog(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="px-5 py-4 space-y-5">
              {modifierDialog.modifiers.map((mod) => (
                <div key={mod.id}>
                  <p className="text-sm font-semibold text-slate-900 mb-2">
                    {mod.name} {mod.isRequired && <span className="text-red-500 text-xs">*</span>}
                  </p>
                  <div className="space-y-1.5">
                    {(mod.options as ModifierOption[]).map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => setModifierSelections((s) => ({
                          ...s,
                          [mod.id]: `${opt.label}|${opt.price}`,
                        }))}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-all
                          ${modifierSelections[mod.id] === `${opt.label}|${opt.price}`
                            ? "border-indigo-400 bg-indigo-50 text-indigo-800"
                            : "border-slate-200 text-slate-700"}`}
                      >
                        <span>{opt.label}</span>
                        {opt.price > 0 && <span className="text-slate-500">+₹{opt.price}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div>
                <p className="text-sm font-semibold text-slate-900 mb-1.5">Special instructions</p>
                <Textarea placeholder="e.g. No onions, extra spicy…" rows={2}
                  value={itemNotes} onChange={(e) => setItemNotes(e.target.value)} />
              </div>
            </div>
            <div className="px-5 pb-5">
              <Button className="w-full h-11" style={{ backgroundColor: accent }}
                onClick={() => { addItemWithModifiers(modifierDialog, modifierSelections, itemNotes); setModifierDialog(null); }}>
                Add to Order · ₹{(Number(modifierDialog.price) + Object.values(modifierSelections).reduce((s, v) => s + parseFloat(v.split("|")[1] ?? "0"), 0)).toFixed(0)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky order button */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-4 left-4 right-4 max-w-md mx-auto z-30">
          <button
            onClick={() => setCartOpen(true)}
            className="w-full h-12 rounded-xl text-white font-bold flex items-center justify-between px-5 shadow-lg"
            style={{ backgroundColor: accent }}
          >
            <span className="bg-white/20 rounded-lg px-2 py-0.5 text-sm">{cartCount}</span>
            <span>View Order</span>
            <span>₹{(cartTotal * 1.05).toFixed(0)}</span>
          </button>
        </div>
      )}
    </div>
  );
}
