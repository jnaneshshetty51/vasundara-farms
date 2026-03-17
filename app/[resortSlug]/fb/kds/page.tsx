"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, Utensils, CheckCircle2, ChefHat } from "lucide-react";

type KDSStation =
  | "HOT_KITCHEN"
  | "COLD_KITCHEN"
  | "BAR"
  | "BAKERY"
  | "ROOM_SERVICE";

type KDSStatus = "PENDING" | "PREPARING" | "READY" | "SERVED";
type OrderStatus = "NEW" | "PREPARING" | "READY" | "DELIVERED" | "CANCELLED";

const STATIONS: { label: string; value: KDSStation | "ALL" }[] = [
  { label: "All", value: "ALL" },
  { label: "Hot Kitchen", value: "HOT_KITCHEN" },
  { label: "Cold Kitchen", value: "COLD_KITCHEN" },
  { label: "Bar", value: "BAR" },
  { label: "Bakery", value: "BAKERY" },
  { label: "Room Service", value: "ROOM_SERVICE" },
];

const ORDER_BORDER: Record<string, string> = {
  NEW: "border-red-500",
  PREPARING: "border-yellow-400",
  READY: "border-green-400",
  DELIVERED: "border-gray-500",
  CANCELLED: "border-gray-600",
};

const ORDER_HEADER_BG: Record<string, string> = {
  NEW: "bg-red-900/30",
  PREPARING: "bg-yellow-900/30",
  READY: "bg-green-900/30",
  DELIVERED: "bg-gray-800",
  CANCELLED: "bg-gray-800",
};

const ITEM_STATUS_COLOR: Record<string, string> = {
  PENDING: "text-gray-400",
  PREPARING: "text-yellow-400",
  READY: "text-green-400",
  SERVED: "text-gray-500 line-through",
};

function getElapsedMinutes(createdAt: string): number {
  return Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000);
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function KDSPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const [selectedStation, setSelectedStation] = useState<KDSStation | "ALL">("ALL");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [outletId, setOutletId] = useState<string>("");

  // Load outlets and auto-select first
  const { data: outlets = [] } = api.fb.getOutlets.useQuery();
  useEffect(() => {
    if (outlets.length > 0 && !outletId) {
      setOutletId(outlets[0]!.id);
    }
  }, [outlets, outletId]);

  // Live clock
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const { data: orders, refetch } = api.fb.getKDSOrders.useQuery(
    outletId
      ? {
          outletId,
          ...(selectedStation !== "ALL" ? { station: selectedStation as KDSStation } : {}),
        }
      : { outletId: "" },
    { refetchInterval: 10000, enabled: !!outletId }
  );

  const { mutate: updateItemStatus } = api.fb.updateItemKDSStatus.useMutation({
    onSuccess: () => {
      refetch();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to update item status");
    },
  });

  const { mutate: updateOrderStatus } = api.fb.updateOrderStatus.useMutation({
    onSuccess: () => {
      toast.success("Order completed");
      refetch();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to update order status");
    },
  });

  const handleItemStart = (orderItemId: string) => {
    updateItemStatus({ itemId: orderItemId, kdsStatus: "PREPARING" });
  };

  const handleItemDone = (orderItemId: string) => {
    updateItemStatus({ itemId: orderItemId, kdsStatus: "READY" });
  };

  const handleCompleteOrder = (orderId: string) => {
    updateOrderStatus({ orderId, status: "DELIVERED" });
  };

  const activeOrders = (orders ?? []).filter(
    (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
  );

  return (
    <div className="bg-gray-900 text-white min-h-screen flex flex-col">
      {/* Header Bar */}
      <div className="bg-gray-950 border-b border-gray-800 px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <ChefHat className="h-7 w-7 text-indigo-400" />
          <h1 className="text-xl font-bold tracking-wide text-white">
            Kitchen Display
          </h1>
          <Badge className="bg-indigo-700 text-indigo-100 text-xs ml-2">
            {activeOrders.length} active
          </Badge>
        </div>

        {/* Clock */}
        <div className="flex items-center gap-2 text-green-400 font-mono text-lg">
          <Clock className="h-5 w-5" />
          {formatClock(currentTime)}
        </div>
      </div>

      {/* Station Filter */}
      <div className="bg-gray-900 border-b border-gray-800 px-6 py-2 flex gap-2 flex-wrap">
        {STATIONS.map(({ label, value }) => (
          <button
            key={value}
            onClick={() => setSelectedStation(value)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              selectedStation === value
                ? "bg-indigo-600 text-white"
                : "bg-gray-800 text-gray-300 hover:bg-gray-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Orders Grid */}
      <div className="flex-1 p-4 overflow-auto">
        {activeOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-96 text-gray-500">
            <Utensils className="h-16 w-16 mb-4 text-gray-700" />
            <p className="text-xl font-medium text-gray-400">No active orders</p>
            <p className="text-sm mt-1 text-gray-600">
              Orders will appear here automatically
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {activeOrders.map((order) => {
              const elapsed = getElapsedMinutes(new Date(order.createdAt).toISOString());
              const allReady =
                order.orderItems?.length > 0 &&
                order.orderItems.every(
                  (item: { id: string; name: string; qty: number; kdsStatus: string; menuItem: { name: string } }) => item.kdsStatus === "READY" || item.kdsStatus === "SERVED"
                );

              return (
                <div
                  key={order.id}
                  className={`border-2 rounded-xl overflow-hidden flex flex-col ${
                    ORDER_BORDER[order.status] ?? "border-gray-700"
                  }`}
                >
                  {/* Order Header */}
                  <div
                    className={`px-4 py-3 ${
                      ORDER_HEADER_BG[order.status] ?? "bg-gray-800"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-white">
                        #{order.id.slice(-6).toUpperCase()}
                      </span>
                      <span
                        className={`text-sm font-mono font-bold ${
                          elapsed >= 20
                            ? "text-red-400"
                            : elapsed >= 10
                            ? "text-yellow-400"
                            : "text-green-400"
                        }`}
                      >
                        {elapsed}m
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-gray-400">
                        {order.tableId
                          ? `Table ${order.tableId}`
                          : order.guestId
                          ? `Guest ${order.guestId}`
                          : "Walk-in"}
                      </span>
                      <span
                        className={`text-xs font-semibold px-1.5 py-0.5 rounded ${
                          order.status === "NEW"
                            ? "bg-red-700 text-red-100"
                            : order.status === "PREPARING"
                            ? "bg-yellow-700 text-yellow-100"
                            : "bg-green-700 text-green-100"
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="flex-1 bg-gray-800 px-4 py-3 space-y-2">
                    {(order.orderItems ?? []).map((item: { id: string; name: string; qty: number; kdsStatus: string; menuItem: { name: string }; modifiers?: unknown }) => (
                      <div key={item.id} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span
                              className={`text-sm font-medium truncate ${
                                item.kdsStatus === "SERVED"
                                  ? "line-through text-gray-500"
                                  : "text-white"
                              }`}
                            >
                              x{item.qty} {item.menuItem?.name ?? "Item"}
                            </span>
                          </div>
                          <span
                            className={`text-xs ml-2 flex-shrink-0 ${
                              ITEM_STATUS_COLOR[item.kdsStatus] ?? "text-gray-400"
                            }`}
                          >
                            {item.kdsStatus}
                          </span>
                        </div>
                        {Array.isArray(item.modifiers) && item.modifiers.length > 0 && (
                          <p className="text-xs text-gray-500 pl-1">
                            {(item.modifiers as unknown[]).map(String).join(", ")}
                          </p>
                        )}
                        {/* Item action buttons */}
                        <div className="flex gap-1.5 pt-0.5">
                          {item.kdsStatus === "PENDING" && (
                            <button
                              onClick={() => handleItemStart(item.id)}
                              className="text-xs bg-yellow-700 hover:bg-yellow-600 text-yellow-100 px-2 py-0.5 rounded transition-colors"
                            >
                              Start
                            </button>
                          )}
                          {item.kdsStatus === "PREPARING" && (
                            <button
                              onClick={() => handleItemDone(item.id)}
                              className="text-xs bg-green-700 hover:bg-green-600 text-green-100 px-2 py-0.5 rounded transition-colors"
                            >
                              Done
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Complete Order Button */}
                  <div className="bg-gray-850 border-t border-gray-700 px-4 py-2">
                    <button
                      disabled={!allReady}
                      onClick={() => handleCompleteOrder(order.id)}
                      className={`w-full py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                        allReady
                          ? "bg-green-600 hover:bg-green-500 text-white"
                          : "bg-gray-700 text-gray-500 cursor-not-allowed"
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Complete Order
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
