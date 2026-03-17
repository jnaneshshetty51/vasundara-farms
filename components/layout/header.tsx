"use client";

import { UserButton } from "@clerk/nextjs";
import { Clock } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CommandPalette } from "./command-palette";
import { NotificationDrawer } from "./notification-drawer";

interface HeaderProps {
  resortName: string;
  resortSlug: string;
  pageTitle?: string;
}

function buildBreadcrumbs(pathname: string, resortName: string) {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: string[] = [resortName];
  const labelMap: Record<string, string> = {
    overview: "Overview",
    "front-desk": "Front Desk",
    arrivals: "Arrivals",
    departures: "Departures",
    "in-house": "In-House Guests",
    concierge: "Concierge",
    "wake-up": "Wake-Up Calls",
    "lost-found": "Lost & Found",
    "shift-handover": "Shift Handover",
    reservations: "Reservations",
    calendar: "Calendar",
    group: "Group Bookings",
    new: "New",
    guests: "Guests",
    corporate: "Corporate Accounts",
    rooms: "Rooms",
    housekeeping: "Housekeeping",
    inspection: "Inspection Queue",
    linen: "Linen Register",
    fb: "Food & Beverage",
    kds: "Kitchen Display",
    "room-service": "Room Service",
    menu: "Menu Management",
    billing: "Billing",
    "city-ledger": "City Ledger",
    "night-audit": "Night Audit",
    inventory: "Inventory",
    items: "Items",
    "purchase-orders": "Purchase Orders",
    grn: "Goods Receipts",
    adjustments: "Adjustments",
    maintenance: "Maintenance",
    preventive: "Preventive PM",
    assets: "Assets",
    spa: "Spa & Recreation",
    events: "Events",
    reports: "Reports",
    settings: "Settings",
    property: "Property",
    "room-types": "Room Types",
    buildings: "Buildings",
    rates: "Rate Plans",
    taxes: "Taxes",
    staff: "Staff",
    "audit-log": "Audit Log",
  };
  const pageCrumbs = segments.slice(1).map((s) => labelMap[s] ?? s);
  return [...crumbs, ...pageCrumbs];
}

function LiveClock() {
  const [time, setTime] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    function tick() {
      const now = new Date();
      setTime(
        now.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
      setDate(
        now.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
        })
      );
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
      <Clock className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
      <div>
        <p className="text-sm font-semibold text-slate-700 leading-tight tabular-nums">{time}</p>
        <p className="text-[10px] text-slate-400 leading-tight">{date}</p>
      </div>
    </div>
  );
}

export function Header({ resortName, resortSlug, pageTitle }: HeaderProps) {
  const pathname = usePathname();
  const crumbs = buildBreadcrumbs(pathname, resortName);
  const currentPage = pageTitle ?? crumbs[crumbs.length - 1] ?? resortName;

  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6 gap-4 flex-shrink-0">
      {/* Left — breadcrumb + page title */}
      <div className="flex flex-col justify-center min-w-0">
        {crumbs.length > 2 && (
          <div className="flex items-center gap-1 text-[11px] text-slate-400 font-medium mb-0.5">
            {crumbs.slice(0, -1).map((crumb, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <span className="text-slate-300">/</span>}
                <span className="truncate max-w-[120px]">{crumb}</span>
              </span>
            ))}
          </div>
        )}
        <h1 className="text-[15px] font-semibold text-slate-900 leading-tight truncate">
          {currentPage}
        </h1>
      </div>

      {/* Right — command palette + clock + notifications + user */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <CommandPalette resortSlug={resortSlug} />
        <LiveClock />
        <NotificationDrawer />
        <div className="h-5 w-px bg-slate-200" />
        <UserButton afterSignOutUrl="/" />
      </div>
    </header>
  );
}
