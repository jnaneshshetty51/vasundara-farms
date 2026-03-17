"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Utensils, ChefHat, Plus, Minus, ShoppingCart, Clock, CheckCircle } from "lucide-react";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  NEW: "bg-blue-100 text-blue-700",
  PREPARING: "bg-yellow-100 text-yellow-700",
  READY: "bg-green-100 text-green-700",
  DELIVERED: "bg-gray-100 text-gray-500",
  CANCELLED: "bg-red-100 text-red-500",
};

// ─── New Order Dialog ──────────────────────────────────────────────────────
function NewOrderDialog({ outletId, onCreated }: { outletId: string; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [tableId, setTableId] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [guestName, setGuestName] = useState("");
  const [cart, setCart] = useState<Array<{ menuItemId: string; name: string; price: number; qty: number }>>([]);

  const { data: outlet } = api.fb.getOutletBySlug.useQuery(
    { slug: "" },
    { enabled: false }
  );
  const { data: tablesData } = api.fb.getTables.useQuery({ outletId }, { enabled: open });
  const { data: sections } = api.fb.getMenuSections.useQuery({ outletId }, { enabled: open });

  const tables = (tablesData ?? []) as any[];
  const menuSections = (sections ?? []) as any[];

  const createOrder = api.fb.createOrder.useMutation({
    onSuccess: () => {
      toast.success("Order created");
      setOpen(false);
      setCart([]);
      setTableId("");
      setRoomNumber("");
      setGuestName("");
      onCreated();
    },
    onError: (e) => toast.error(e.message),
  });

  const addToCart = (item: { id: string; name: string; price: number }) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) => c.menuItemId === item.id ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { menuItemId: item.id, name: item.name, price: Number(item.price), qty: 1 }];
    });
  };

  const removeFromCart = (menuItemId: string) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === menuItemId);
      if (!existing) return prev;
      if (existing.qty === 1) return prev.filter((c) => c.menuItemId !== menuItemId);
      return prev.map((c) => c.menuItemId === menuItemId ? { ...c, qty: c.qty - 1 } : c);
    });
  };

  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const tax = subtotal * 0.05;
  const total = subtotal + tax;

  const handleSubmit = () => {
    if (cart.length === 0) return;
    createOrder.mutate({
      outletId,
      tableId: tableId || undefined,
      roomNumber: roomNumber || undefined,
      guestName: guestName || undefined,
      items: cart.map((c) => ({ menuItemId: c.menuItemId, qty: c.qty })),
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-indigo-600 hover:bg-indigo-700">
          <Plus className="h-4 w-4 mr-2" />
          New Order
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Order</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: Menu */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Table</label>
                <Select value={tableId} onValueChange={setTableId}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Table (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No table</SelectItem>
                    {tables.map((t: any) => (
                      <SelectItem key={t.id} value={t.id}>T{t.tableNo} (cap {t.capacity})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Room / Guest</label>
                <Input
                  placeholder="Room # or Guest name"
                  value={roomNumber || guestName}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (/^\d/.test(v)) { setRoomNumber(v); setGuestName(""); }
                    else { setGuestName(v); setRoomNumber(""); }
                  }}
                  className="h-8 text-sm"
                />
              </div>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {menuSections.map((section: any) => (
                <div key={section.id}>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{section.name}</p>
                  <div className="space-y-1">
                    {section.menuItems.map((item: any) => {
                      const inCart = cart.find((c) => c.menuItemId === item.id);
                      return (
                        <div key={item.id} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-gray-50">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-gray-900 truncate">{item.name}</p>
                            <p className="text-xs text-gray-500">₹{Number(item.price).toLocaleString("en-IN")}</p>
                          </div>
                          <div className="flex items-center gap-1 ml-2">
                            {inCart ? (
                              <>
                                <button
                                  onClick={() => removeFromCart(item.id)}
                                  className="h-6 w-6 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="w-5 text-center text-sm font-medium">{inCart.qty}</span>
                                <button
                                  onClick={() => addToCart(item)}
                                  className="h-6 w-6 rounded-full bg-indigo-100 flex items-center justify-center hover:bg-indigo-200"
                                >
                                  <Plus className="h-3 w-3 text-indigo-600" />
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => addToCart(item)}
                                className="h-6 w-6 rounded-full bg-indigo-100 flex items-center justify-center hover:bg-indigo-200"
                              >
                                <Plus className="h-3 w-3 text-indigo-600" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              {menuSections.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">No menu items. Add menu sections first.</p>
              )}
            </div>
          </div>

          {/* Right: Cart */}
          <div className="border rounded-lg p-3 space-y-3">
            <p className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" /> Order Summary
            </p>
            {cart.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-6">Add items from the menu</p>
            ) : (
              <div className="space-y-2">
                {cart.map((item) => (
                  <div key={item.menuItemId} className="flex justify-between text-sm">
                    <span className="text-gray-700">{item.name} × {item.qty}</span>
                    <span className="text-gray-900 font-medium">₹{(item.price * item.qty).toLocaleString("en-IN")}</span>
                  </div>
                ))}
                <div className="border-t pt-2 space-y-1">
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Subtotal</span>
                    <span>₹{subtotal.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>GST (5%)</span>
                    <span>₹{tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-gray-900">
                    <span>Total</span>
                    <span>₹{total.toFixed(2)}</span>
                  </div>
                </div>
                <Button
                  className="w-full bg-indigo-600 hover:bg-indigo-700"
                  onClick={handleSubmit}
                  disabled={createOrder.isPending}
                >
                  {createOrder.isPending ? "Placing..." : "Place Order"}
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Order Card ─────────────────────────────────────────────────────────────
function OrderCard({ order, onRefetch }: { order: any; onRefetch: () => void }) {
  const updateStatus = api.fb.updateOrderStatus.useMutation({
    onSuccess: () => { toast.success("Order updated"); onRefetch(); },
    onError: (e) => toast.error(e.message),
  });

  const age = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000);

  return (
    <div className="border rounded-lg p-3 space-y-2 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-medium text-sm text-gray-900">
            {order.table ? `Table ${order.table.tableNo}` : order.roomNumber ? `Room ${order.roomNumber}` : order.guestName ?? "Walk-in"}
          </p>
          <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
            <Clock className="h-3 w-3" />
            {age}m ago · {format(new Date(order.createdAt), "hh:mm a")}
          </p>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[order.status]}`}>
          {order.status}
        </span>
      </div>

      <div className="space-y-0.5">
        {order.orderItems.map((item: any) => (
          <div key={item.id} className="flex justify-between text-xs text-gray-600">
            <span>{item.qty}× {item.name}</span>
            <span className={`px-1.5 py-0.5 rounded text-xs ${STATUS_COLORS[item.kdsStatus]}`}>{item.kdsStatus}</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between pt-1 border-t">
        <span className="text-sm font-semibold text-gray-900">₹{Number(order.total).toLocaleString("en-IN")}</span>
        <div className="flex gap-1">
          {order.status === "NEW" && (
            <Button size="sm" variant="outline" className="h-7 text-xs"
              onClick={() => updateStatus.mutate({ orderId: order.id, status: "PREPARING" })}>
              Accept
            </Button>
          )}
          {order.status === "PREPARING" && (
            <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700"
              onClick={() => updateStatus.mutate({ orderId: order.id, status: "READY" })}>
              Ready
            </Button>
          )}
          {order.status === "READY" && (
            <Button size="sm" className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700"
              onClick={() => updateStatus.mutate({ orderId: order.id, status: "DELIVERED" })}>
              <CheckCircle className="h-3 w-3 mr-1" /> Delivered
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── KDS View ───────────────────────────────────────────────────────────────
function KDSView({ outletId }: { outletId: string }) {
  const [station, setStation] = useState<string>("ALL");
  const { data, refetch } = api.fb.getKDSOrders.useQuery(
    { outletId, station: station === "ALL" ? undefined : station as any },
    { refetchInterval: 15000 }
  );
  const orders = (data ?? []) as any[];

  const updateItemStatus = api.fb.updateItemKDSStatus.useMutation({
    onSuccess: () => { toast.success("Updated"); void refetch(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {["ALL", "HOT_KITCHEN", "COLD_KITCHEN", "BAR", "BAKERY", "ROOM_SERVICE"].map((s) => (
          <Button
            key={s}
            size="sm"
            variant={station === s ? "default" : "outline"}
            onClick={() => setStation(s)}
            className={station === s ? "bg-indigo-600" : ""}
          >
            {s.replace(/_/g, " ")}
          </Button>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="py-16 text-center text-gray-400">
          <ChefHat className="h-12 w-12 mx-auto mb-3 text-gray-300" />
          <p>No active orders</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {orders.map((order: any) => (
            <div key={order.id} className="border-2 border-gray-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-gray-900">
                    {order.table ? `T${order.table.tableNo}` : order.roomNumber ? `Rm ${order.roomNumber}` : "Walk-in"}
                  </p>
                  <p className="text-xs text-gray-500">
                    {Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000)}m
                  </p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_COLORS[order.status]}`}>
                  {order.status}
                </span>
              </div>
              <div className="space-y-2">
                {order.orderItems.map((item: any) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <span className="text-sm flex-1">{item.qty}× {item.name}</span>
                    <div className="flex gap-1">
                      {item.kdsStatus === "NEW" && (
                        <button
                          onClick={() => updateItemStatus.mutate({ itemId: item.id, kdsStatus: "PREPARING" })}
                          className="text-xs px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded"
                        >
                          Start
                        </button>
                      )}
                      {item.kdsStatus === "PREPARING" && (
                        <button
                          onClick={() => updateItemStatus.mutate({ itemId: item.id, kdsStatus: "READY" })}
                          className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded"
                        >
                          Done
                        </button>
                      )}
                      {item.kdsStatus === "READY" && (
                        <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded">✓ Ready</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function FBPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const [selectedOutletId, setSelectedOutletId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");

  const { data: outletsData, isLoading } = api.fb.getOutlets.useQuery();
  const outlets = (outletsData ?? []) as any[];

  const activeOutletId = selectedOutletId || outlets[0]?.id || "";

  const { data: ordersData, refetch: refetchOrders } = api.fb.getOrders.useQuery(
    {
      outletId: activeOutletId,
      status: statusFilter === "ALL" ? undefined : statusFilter === "ACTIVE" ? undefined : statusFilter as any,
    },
    { enabled: !!activeOutletId, refetchInterval: 30000 }
  );

  const orders = ((ordersData ?? []) as any[]).filter((o: any) => {
    if (statusFilter === "ACTIVE") return ["NEW", "PREPARING", "READY"].includes(o.status);
    if (statusFilter === "ALL") return true;
    return o.status === statusFilter;
  });

  const { data: salesData } = api.fb.getDailySales.useQuery(
    { outletId: activeOutletId },
    { enabled: !!activeOutletId }
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-gray-900">F&B</h2>
        <div className="text-center py-12 text-gray-400">Loading...</div>
      </div>
    );
  }

  if (outlets.length === 0) {
    return (
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-gray-900">F&B</h2>
        <Card>
          <CardContent className="py-16 text-center">
            <Utensils className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No outlets configured</p>
            <p className="text-gray-400 text-sm mt-1">Add F&B outlets in Settings to get started.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">F&B</h2>
          <p className="text-sm text-gray-500 mt-1">Food & Beverage orders and kitchen display</p>
        </div>
        {activeOutletId && <NewOrderDialog outletId={activeOutletId} onCreated={() => void refetchOrders()} />}
      </div>

      {/* Outlet selector + POS links */}
      <div className="flex gap-2 flex-wrap items-center">
        {outlets.length > 1 && outlets.map((outlet: any) => (
          <button
            key={outlet.id}
            onClick={() => setSelectedOutletId(outlet.id)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
              activeOutletId === outlet.id
                ? "bg-indigo-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {outlet.name}
          </button>
        ))}
        {outlets.map((outlet: any) => (
          <a
            key={`pos-${outlet.id}`}
            href={`/${resortSlug}/fb/${outlet.slug}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors"
          >
            <ChefHat className="h-3.5 w-3.5" />
            {outlet.name} POS
          </a>
        ))}
      </div>

      {/* Today's stats */}
      {salesData && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card><CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase">Orders Today</p>
            <p className="text-2xl font-bold mt-1">{(salesData as any).totalOrders}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase">Total Sales</p>
            <p className="text-2xl font-bold mt-1 text-indigo-700">₹{Number((salesData as any).totalSales).toLocaleString("en-IN")}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase">Room Charges</p>
            <p className="text-2xl font-bold mt-1">₹{Number((salesData as any).chargedToRoom).toLocaleString("en-IN")}</p>
          </CardContent></Card>
          <Card><CardContent className="pt-4 pb-4">
            <p className="text-xs text-gray-500 uppercase">Cash Sales</p>
            <p className="text-2xl font-bold mt-1 text-green-700">₹{Number((salesData as any).cashSales).toLocaleString("en-IN")}</p>
          </CardContent></Card>
        </div>
      )}

      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="kds">Kitchen Display</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="mt-4 space-y-4">
          {/* Status filter */}
          <div className="flex gap-2 flex-wrap">
            {["ACTIVE", "ALL", "NEW", "PREPARING", "READY", "DELIVERED"].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  statusFilter === s
                    ? "bg-indigo-600 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {orders.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-gray-400">
                <Utensils className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                <p>No orders</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {orders.map((order: any) => (
                <OrderCard key={order.id} order={order} onRefetch={() => void refetchOrders()} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="kds" className="mt-4">
          {activeOutletId && <KDSView outletId={activeOutletId} />}
        </TabsContent>
      </Tabs>
    </div>
  );
}
