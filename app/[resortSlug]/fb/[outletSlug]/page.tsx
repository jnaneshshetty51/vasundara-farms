"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Utensils,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  TableIcon,
  User,
  Search,
  CheckCircle,
  ReceiptText,
} from "lucide-react";

interface CartItem {
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
  notes?: string;
}

const TABLE_STATUS_CLS: Record<string, string> = {
  free: "border-emerald-400 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
  occupied: "border-orange-400 bg-orange-50 text-orange-700 hover:bg-orange-100",
};

export default function POSPage() {
  const { outletSlug } = useParams<{ outletSlug: string }>();

  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [menuSearch, setMenuSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);

  const { data: outlet, isLoading } = api.fb.getOutletBySlug.useQuery({ slug: outletSlug });
  const { data: tables = [], refetch: refetchTables } = api.fb.getTables.useQuery(
    { outletId: outlet?.id ?? "" },
    { enabled: !!outlet?.id }
  );

  const createOrderMutation = api.fb.createOrder.useMutation({
    onSuccess: () => {
      toast.success("Order placed successfully");
      setCart([]);
      setSelectedTableId(null);
      setGuestName("");
      setRoomNumber("");
      setCheckoutOpen(false);
      void refetchTables();
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-slate-400 animate-pulse">Loading outlet...</p>
      </div>
    );
  }

  if (!outlet) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <Utensils className="h-10 w-10 text-slate-300" />
        <p className="text-slate-500">Outlet not found.</p>
      </div>
    );
  }

  const sections = outlet.menuSections;
  const displaySection = activeSection
    ? sections.filter((s) => s.id === activeSection)
    : sections;

  const filteredSections = displaySection.map((s) => ({
    ...s,
    menuItems: s.menuItems.filter((item) =>
      menuSearch.trim()
        ? item.name.toLowerCase().includes(menuSearch.toLowerCase())
        : true
    ),
  })).filter((s) => s.menuItems.length > 0);

  const addToCart = (item: { id: string; name: string; price: number | { toString(): string } }) => {
    const price = Number(item.price);
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === item.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { menuItemId: item.id, name: item.name, price, qty: 1 }];
    });
  };

  const updateQty = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menuItemId === menuItemId ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const removeFromCart = (menuItemId: string) => {
    setCart((prev) => prev.filter((c) => c.menuItemId !== menuItemId));
  };

  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const tax = subtotal * 0.05;
  const total = subtotal + tax;

  const handlePlaceOrder = () => {
    if (!outlet) return;
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }
    createOrderMutation.mutate({
      outletId: outlet.id,
      tableId: selectedTableId ?? undefined,
      guestName: guestName.trim() || undefined,
      roomNumber: roomNumber.trim() || undefined,
      items: cart.map((c) => ({
        menuItemId: c.menuItemId,
        qty: c.qty,
        notes: c.notes,
      })),
    });
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden -m-6">
      {/* Left — Tables */}
      <div className="w-52 flex-shrink-0 border-r border-slate-200 bg-slate-50 flex flex-col">
        <div className="p-3 border-b border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tables</p>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {/* Walk-in option */}
          <button
            onClick={() => setSelectedTableId(null)}
            className={cn(
              "w-full rounded-lg border-2 p-3 text-left transition-colors",
              selectedTableId === null
                ? "border-indigo-500 bg-indigo-50"
                : "border-slate-200 bg-white hover:border-indigo-300"
            )}
          >
            <User className="h-4 w-4 mb-1 text-slate-400" />
            <p className="text-xs font-semibold text-slate-700">Walk-in</p>
          </button>

          {tables.map((table) => {
            const isOccupied = table.orders.length > 0;
            const isSelected = selectedTableId === table.id;
            return (
              <button
                key={table.id}
                onClick={() => setSelectedTableId(table.id)}
                className={cn(
                  "w-full rounded-lg border-2 p-3 text-left transition-colors",
                  isSelected
                    ? "border-indigo-500 bg-indigo-50"
                    : isOccupied
                    ? "border-orange-300 bg-orange-50 hover:border-orange-400"
                    : "border-slate-200 bg-white hover:border-emerald-300"
                )}
              >
                <TableIcon className="h-4 w-4 mb-1 text-slate-400" />
                <p className="text-xs font-semibold text-slate-700">
                  Table {table.tableNo}
                </p>
                <p className="text-[10px] text-slate-400">
                  Cap: {table.capacity}
                  {isOccupied && (
                    <span className="ml-1 text-orange-500 font-medium">• Active</span>
                  )}
                </p>
              </button>
            );
          })}

          {tables.length === 0 && (
            <p className="text-xs text-slate-400 text-center py-4">
              No tables configured
            </p>
          )}
        </div>
      </div>

      {/* Center — Menu */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Outlet header + section tabs */}
        <div className="border-b border-slate-200 bg-white px-4 py-3 space-y-2 flex-shrink-0">
          <div className="flex items-center gap-3">
            <Utensils className="h-4 w-4 text-slate-400" />
            <h2 className="font-semibold text-slate-800">{outlet.name}</h2>
            <Badge variant="outline" className="text-xs">{outlet.type.replace(/_/g, " ")}</Badge>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setActiveSection(null)}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                activeSection === null
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              )}
            >
              All
            </button>
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveSection(s.id)}
                className={cn(
                  "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                  activeSection === s.id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        {/* Search */}
        <div className="px-4 py-2 border-b border-slate-100 flex-shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              className="pl-8 h-8 text-sm"
              placeholder="Search menu items..."
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Menu items */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5">
          {filteredSections.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
              <Utensils className="h-10 w-10 text-slate-300" />
              <p className="text-slate-400 text-sm">No items found</p>
            </div>
          )}
          {filteredSections.map((section) => (
            <div key={section.id}>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
                {section.name}
              </p>
              <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
                {section.menuItems.map((item) => {
                  const inCart = cart.find((c) => c.menuItemId === item.id);
                  return (
                    <button
                      key={item.id}
                      onClick={() => addToCart(item)}
                      className={cn(
                        "rounded-xl border-2 p-3 text-left transition-all hover:shadow-sm",
                        inCart
                          ? "border-indigo-400 bg-indigo-50"
                          : "border-slate-200 bg-white hover:border-indigo-200"
                      )}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <p className="text-sm font-medium text-slate-800 leading-snug">
                          {item.name}
                        </p>
                        {inCart && (
                          <span className="h-5 w-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                            {inCart.qty}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                          {item.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between mt-2">
                        <p className="text-sm font-bold text-indigo-600">
                          ₹{Number(item.price).toLocaleString("en-IN")}
                        </p>
                        <div className="flex gap-1">
                          {item.isVegetarian && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-medium">VEG</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right — Cart */}
      <div className="w-72 flex-shrink-0 border-l border-slate-200 bg-white flex flex-col">
        <div className="p-4 border-b border-slate-200 flex items-center gap-2">
          <ShoppingCart className="h-4 w-4 text-slate-500" />
          <span className="font-semibold text-slate-800 text-sm">Order</span>
          {cart.length > 0 && (
            <span className="ml-auto text-xs bg-indigo-600 text-white rounded-full px-2 py-0.5 font-medium">
              {cart.reduce((s, c) => s + c.qty, 0)} items
            </span>
          )}
        </div>

        {/* Guest / Table info */}
        <div className="p-3 border-b border-slate-100 space-y-2">
          <div>
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wide mb-1">
              {selectedTableId ? `Table ${tables.find((t) => t.id === selectedTableId)?.tableNo ?? ""}` : "Walk-in"}
            </p>
          </div>
          <Input
            className="h-7 text-xs"
            placeholder="Guest name (optional)"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
          />
          <Input
            className="h-7 text-xs"
            placeholder="Room no. (optional)"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
          />
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-2 py-12 text-center px-4">
              <ShoppingCart className="h-8 w-8 text-slate-200" />
              <p className="text-sm text-slate-400">Tap items from the menu to add</p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.menuItemId} className="px-3 py-2.5 flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-700 truncate">{item.name}</p>
                  <p className="text-[11px] text-slate-400">
                    ₹{item.price.toLocaleString("en-IN")} × {item.qty}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateQty(item.menuItemId, -1)}
                    className="h-6 w-6 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-100"
                  >
                    <Minus className="h-3 w-3 text-slate-500" />
                  </button>
                  <span className="w-5 text-center text-xs font-semibold text-slate-700">
                    {item.qty}
                  </span>
                  <button
                    onClick={() => updateQty(item.menuItemId, 1)}
                    className="h-6 w-6 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-100"
                  >
                    <Plus className="h-3 w-3 text-slate-500" />
                  </button>
                  <button
                    onClick={() => removeFromCart(item.menuItemId)}
                    className="h-6 w-6 rounded-full flex items-center justify-center hover:bg-red-50 ml-1"
                  >
                    <Trash2 className="h-3 w-3 text-red-400" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Bill summary + checkout */}
        {cart.length > 0 && (
          <div className="border-t border-slate-200 p-4 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-slate-400 text-xs">
                <span>GST (5%)</span>
                <span>₹{tax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-100">
                <span>Total</span>
                <span>₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 text-xs gap-1"
                onClick={() => setCheckoutOpen(true)}
              >
                <ReceiptText className="h-3.5 w-3.5" />
                Review
              </Button>
              <Button
                size="sm"
                className="flex-1 text-xs bg-indigo-600 hover:bg-indigo-700 gap-1"
                onClick={handlePlaceOrder}
                disabled={createOrderMutation.isPending}
              >
                <CheckCircle className="h-3.5 w-3.5" />
                {createOrderMutation.isPending ? "Placing..." : "Place Order"}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Checkout review dialog */}
      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Order Summary</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {cart.map((item) => (
              <div key={item.menuItemId} className="flex justify-between text-sm">
                <span className="text-slate-700">
                  {item.name} × {item.qty}
                </span>
                <span className="font-medium">
                  ₹{(item.price * item.qty).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
            ))}
            <div className="pt-2 border-t space-y-1 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>GST 5%</span>
                <span>₹{tax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900">
                <span>Total</span>
                <span>₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
            <div className="space-y-1.5 pt-1">
              <Label className="text-xs">Guest name</Label>
              <Input
                className="h-8 text-sm"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Optional"
              />
              <Label className="text-xs">Room number</Label>
              <Input
                className="h-8 text-sm"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="Optional — charge to room"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckoutOpen(false)}>Cancel</Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700"
              onClick={handlePlaceOrder}
              disabled={createOrderMutation.isPending}
            >
              {createOrderMutation.isPending ? "Placing..." : "Confirm Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
