"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  BellRing,
  Clock,
  Package,
  CheckCircle,
  XCircle,
  Bike,
} from "lucide-react";

type OrderStatus = "NEW" | "PREPARING" | "READY" | "DELIVERED" | "CANCELLED";
type FilterTab = "all" | OrderStatus;

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; badge: string; border: string }
> = {
  NEW: {
    label: "New",
    badge: "bg-red-100 text-red-700",
    border: "border-l-4 border-l-red-500",
  },
  PREPARING: {
    label: "Preparing",
    badge: "bg-yellow-100 text-yellow-800",
    border: "border-l-4 border-l-yellow-500",
  },
  READY: {
    label: "Ready",
    badge: "bg-blue-100 text-blue-700",
    border: "border-l-4 border-l-blue-500",
  },
  DELIVERED: {
    label: "Delivered",
    badge: "bg-green-100 text-green-700",
    border: "border-l-4 border-l-green-500",
  },
  CANCELLED: {
    label: "Cancelled",
    badge: "bg-gray-100 text-gray-600",
    border: "border-l-4 border-l-gray-400",
  },
};

const FILTER_TABS: { label: string; value: FilterTab }[] = [
  { label: "All", value: "all" },
  { label: "New", value: "NEW" },
  { label: "Preparing", value: "PREPARING" },
  { label: "Ready", value: "READY" },
  { label: "Delivered", value: "DELIVERED" },
];

function getElapsedMinutes(createdAt: string): number {
  return Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000);
}

function formatElapsed(minutes: number): string {
  if (minutes < 60) return `${minutes}m ago`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m ago`;
}

export default function RoomServicePage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [outletId, setOutletId] = useState<string>("");

  // Load outlets and auto-select first
  const { data: outlets = [] } = api.fb.getOutlets.useQuery();
  useEffect(() => {
    if (outlets.length > 0 && !outletId) {
      setOutletId(outlets[0]!.id);
    }
  }, [outlets, outletId]);

  const { data: rawOrders, isLoading, refetch } = api.fb.getOrders.useQuery(
    { outletId: outletId || "", limit: 100 },
    { refetchInterval: 30000, enabled: !!outletId }
  );

  const { mutate: updateOrderStatus, isPending: isUpdating } =
    api.fb.updateOrderStatus.useMutation({
      onSuccess: (_, variables) => {
        const messages: Record<string, string> = {
          PREPARING: "Order accepted — preparing now",
          READY: "Order marked as ready",
          DELIVERED: "Order delivered",
          CANCELLED: "Order cancelled",
        };
        toast.success(messages[variables.status] ?? "Order updated");
        refetch();
      },
      onError: (err) => {
        toast.error(err.message || "Failed to update order");
      },
    });

  // Filter for room service orders client-side
  const allOrders = (rawOrders ?? []).filter(
    (o) => !o.tableId
  );

  const filteredOrders =
    activeFilter === "all"
      ? allOrders
      : allOrders.filter((o) => o.status === activeFilter);

  const liveOrderCount = allOrders.filter(
    (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
  ).length;

  const getCounts = (status: FilterTab) => {
    if (status === "all") return allOrders.length;
    return allOrders.filter((o) => o.status === status).length;
  };

  const getOrderTotal = (items: { price?: number | { toNumber?: () => number } | null; qty?: number | null }[]) => {
    return (items ?? []).reduce(
      (sum, item) => {
        const price = typeof item.price === "object" && item.price !== null && typeof (item.price as { toNumber?: () => number }).toNumber === "function"
          ? (item.price as { toNumber: () => number }).toNumber()
          : Number(item.price ?? 0);
        return sum + price * (item.qty ?? 1);
      },
      0
    );
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <BellRing className="h-7 w-7 text-indigo-600" />
        <h1 className="text-2xl font-bold text-gray-900">Room Service</h1>
        <Badge className="bg-indigo-100 text-indigo-800 text-sm px-2.5">
          {liveOrderCount} live
        </Badge>
        <span className="text-xs text-gray-400 ml-2">Auto-refreshes every 30s</span>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map(({ label, value }) => (
          <button
            key={value}
            onClick={() => setActiveFilter(value)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors border ${
              activeFilter === value
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white text-gray-600 border-gray-300 hover:border-indigo-300"
            }`}
          >
            {label}
            <span
              className={`ml-1.5 text-xs ${
                activeFilter === value ? "text-indigo-100" : "text-gray-400"
              }`}
            >
              ({getCounts(value)})
            </span>
          </button>
        ))}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && filteredOrders.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <Bike className="h-14 w-14 mb-4 text-gray-300" />
          <p className="text-lg font-medium">No orders found</p>
          <p className="text-sm mt-1">
            {activeFilter === "all"
              ? "No room service orders yet."
              : `No orders with status "${activeFilter}".`}
          </p>
        </div>
      )}

      {/* Orders Grid */}
      {!isLoading && filteredOrders.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredOrders.map((order) => {
            const elapsed = getElapsedMinutes(new Date(order.createdAt).toISOString());
            const config = STATUS_CONFIG[order.status as OrderStatus];
            const total = getOrderTotal(order.orderItems ?? []);

            return (
              <Card
                key={order.id}
                className={`overflow-hidden ${config?.border ?? ""} shadow-sm`}
              >
                <CardHeader className="pb-2 pt-4 px-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-lg font-bold text-gray-900">
                        #{order.id.slice(-6).toUpperCase()}
                      </p>
                      <p className="text-sm text-gray-500 mt-0.5">
                        {order.notes
                          ? `Room: ${order.notes}`
                          : order.guestId
                          ? `Guest: ${order.guestId}`
                          : "Room Service"}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        config?.badge ?? "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {config?.label ?? order.status}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="px-4 pb-4 space-y-3">
                  {/* Items */}
                  <div className="space-y-1">
                    {(order.orderItems ?? []).map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between text-sm text-gray-700"
                      >
                        <span>
                          x{item.qty ?? 1}{" "}
                          {item.menuItem?.name ?? item.name ?? "Item"}
                        </span>
                        <span className="text-gray-500">
                          ₹{(Number(item.price ?? 0) * (item.qty ?? 1)).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Total + Time */}
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                    <div className="flex items-center gap-1 text-xs text-gray-400">
                      <Clock className="h-3.5 w-3.5" />
                      <span
                        className={
                          elapsed >= 30
                            ? "text-red-500 font-semibold"
                            : elapsed >= 15
                            ? "text-yellow-600 font-medium"
                            : ""
                        }
                      >
                        {formatElapsed(elapsed)}
                      </span>
                    </div>
                    <span className="text-sm font-bold text-gray-900">
                      ₹{total.toFixed(2)}
                    </span>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-2 pt-1">
                    {order.status === "NEW" && (
                      <>
                        <Button
                          className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-sm"
                          size="sm"
                          disabled={isUpdating}
                          onClick={() =>
                            updateOrderStatus({
                              orderId: order.id,
                              status: "PREPARING",
                            })
                          }
                        >
                          <Package className="h-4 w-4 mr-1" />
                          Accept
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-600 border-red-200 hover:bg-red-50"
                          disabled={isUpdating}
                          onClick={() =>
                            updateOrderStatus({
                              orderId: order.id,
                              status: "CANCELLED",
                            })
                          }
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      </>
                    )}

                    {order.status === "PREPARING" && (
                      <Button
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-sm"
                        size="sm"
                        disabled={isUpdating}
                        onClick={() =>
                          updateOrderStatus({
                            orderId: order.id,
                            status: "READY",
                          })
                        }
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Mark Ready
                      </Button>
                    )}

                    {order.status === "READY" && (
                      <Button
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white text-sm"
                        size="sm"
                        disabled={isUpdating}
                        onClick={() =>
                          updateOrderStatus({
                            orderId: order.id,
                            status: "DELIVERED",
                          })
                        }
                      >
                        <Bike className="h-4 w-4 mr-1" />
                        Mark Delivered
                      </Button>
                    )}

                    {(order.status === "DELIVERED" ||
                      order.status === "CANCELLED") && (
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <CheckCircle className="h-3.5 w-3.5" />
                        {order.status === "DELIVERED" ? "Delivered" : "Cancelled"}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
