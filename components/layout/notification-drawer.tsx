"use client";

import { useState } from "react";
import { Bell, CheckCheck, Info, AlertTriangle, BedDouble, Wrench, Package } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Notification {
  id: string;
  type: "info" | "warning" | "maintenance" | "room" | "inventory";
  title: string;
  body: string;
  time: string;
  isRead: boolean;
}

// Placeholder notifications — replace with tRPC query when router is expanded
const DEMO_NOTIFICATIONS: Notification[] = [
  {
    id: "1",
    type: "room",
    title: "Check-out Due",
    body: "3 rooms due for check-out in the next 2 hours.",
    time: "10 min ago",
    isRead: false,
  },
  {
    id: "2",
    type: "maintenance",
    title: "Urgent Work Order",
    body: "Room 204 — AC unit reported not cooling. Assigned to Ravi.",
    time: "25 min ago",
    isRead: false,
  },
  {
    id: "3",
    type: "inventory",
    title: "Low Stock Alert",
    body: "Towels (Housekeeping) below reorder level. Current: 18 units.",
    time: "1 hr ago",
    isRead: true,
  },
  {
    id: "4",
    type: "info",
    title: "Night Audit Completed",
    body: "Night audit for 21 Feb 2026 completed successfully.",
    time: "6 hr ago",
    isRead: true,
  },
  {
    id: "5",
    type: "warning",
    title: "No-Show Alert",
    body: "Reservation #RES-00412 marked as no-show. Review required.",
    time: "8 hr ago",
    isRead: true,
  },
];

const typeConfig = {
  info: { icon: Info, cls: "bg-blue-50 text-blue-600" },
  warning: { icon: AlertTriangle, cls: "bg-amber-50 text-amber-600" },
  maintenance: { icon: Wrench, cls: "bg-red-50 text-red-600" },
  room: { icon: BedDouble, cls: "bg-indigo-50 text-indigo-600" },
  inventory: { icon: Package, cls: "bg-orange-50 text-orange-600" },
};

export function NotificationDrawer() {
  const [notifications, setNotifications] = useState<Notification[]>(DEMO_NOTIFICATIONS);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const markRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-8 w-8 hover:bg-slate-100"
        >
          <Bell className="h-4 w-4 text-slate-500" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
          )}
        </Button>
      </SheetTrigger>

      <SheetContent className="w-[380px] p-0 flex flex-col">
        <SheetHeader className="px-5 py-4 border-b">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-base font-semibold">Notifications</SheetTitle>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-indigo-600 hover:text-indigo-700 h-7 px-2 gap-1"
                onClick={markAllRead}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </Button>
            )}
          </div>
          {unreadCount > 0 && (
            <p className="text-xs text-slate-500">{unreadCount} unread</p>
          )}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
              <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center">
                <Bell className="h-5 w-5 text-slate-400" />
              </div>
              <p className="text-sm text-slate-500">All caught up! No notifications.</p>
            </div>
          ) : (
            notifications.map((notif) => {
              const { icon: Icon, cls } = typeConfig[notif.type];
              return (
                <button
                  key={notif.id}
                  onClick={() => markRead(notif.id)}
                  className={cn(
                    "w-full text-left px-5 py-4 flex gap-3 hover:bg-slate-50 transition-colors",
                    !notif.isRead && "bg-indigo-50/40"
                  )}
                >
                  <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5", cls.split(" ")[0])}>
                    <Icon className={cn("h-4 w-4", cls.split(" ")[1])} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn(
                        "text-sm leading-snug",
                        notif.isRead ? "font-normal text-slate-700" : "font-semibold text-slate-900"
                      )}>
                        {notif.title}
                      </p>
                      {!notif.isRead && (
                        <span className="h-2 w-2 rounded-full bg-indigo-500 flex-shrink-0 mt-1.5" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{notif.body}</p>
                    <p className="text-[11px] text-slate-400 mt-1">{notif.time}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
