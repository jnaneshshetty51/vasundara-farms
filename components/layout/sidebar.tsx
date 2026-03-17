"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { type SystemRole } from "@prisma/client";
import {
  LayoutDashboard,
  CalendarDays,
  BedDouble,
  Users,
  Utensils,
  Wrench,
  Package,
  Sparkles,
  CalendarClock,
  BarChart3,
  Settings,
  CreditCard,
  DoorOpen,
  Layers,
  ChevronDown,
  ChevronRight,
  Leaf,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Heart,
} from "lucide-react";
import { useState } from "react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles?: SystemRole[];
  children?: { label: string; href: string }[];
}

function getNavItems(slug: string): NavItem[] {
  const base = `/${slug}`;
  return [
    { label: "Overview", href: `${base}/overview`, icon: LayoutDashboard },
    {
      label: "Front Desk",
      href: `${base}/front-desk`,
      icon: DoorOpen,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "FRONT_DESK"],
      children: [
        { label: "Room Rack", href: `${base}/front-desk` },
        { label: "Arrivals", href: `${base}/front-desk/arrivals` },
        { label: "Departures", href: `${base}/front-desk/departures` },
        { label: "In-House Guests", href: `${base}/front-desk/in-house` },
        { label: "Lost & Found", href: `${base}/front-desk/lost-found` },
        { label: "Shift Handover", href: `${base}/front-desk/shift-handover` },
      ],
    },
    {
      label: "Reservations",
      href: `${base}/reservations`,
      icon: CalendarDays,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "FRONT_DESK", "ACCOUNTANT"],
      children: [
        { label: "All Reservations", href: `${base}/reservations` },
        { label: "Calendar", href: `${base}/reservations/calendar` },
        { label: "Group Bookings", href: `${base}/reservations/group` },
        { label: "New Reservation", href: `${base}/reservations/new` },
      ],
    },
    {
      label: "Guests",
      href: `${base}/guests`,
      icon: Users,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "FRONT_DESK", "ACCOUNTANT"],
      children: [
        { label: "All Guests", href: `${base}/guests` },
        { label: "Corporate Accounts", href: `${base}/guests/corporate` },
      ],
    },
    { label: "Rooms", href: `${base}/rooms`, icon: BedDouble },
    {
      label: "Housekeeping",
      href: `${base}/housekeeping`,
      icon: Layers,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "HOUSEKEEPING_SUPERVISOR", "HOUSEKEEPING_STAFF"],
      children: [
        { label: "Task Board", href: `${base}/housekeeping` },
        { label: "Room Status Board", href: `${base}/housekeeping/status-board` },
        { label: "Inspection Queue", href: `${base}/housekeeping/inspection` },
        { label: "Linen Register", href: `${base}/housekeeping/linen` },
        { label: "Laundry", href: `${base}/housekeeping/laundry` },
        { label: "Lost & Found", href: `${base}/housekeeping/lost-found` },
      ],
    },
    {
      label: "Food & Beverage",
      href: `${base}/fb`,
      icon: Utensils,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "FB_MANAGER", "FB_STAFF"],
      children: [
        { label: "Outlets", href: `${base}/fb` },
        { label: "Floor Plan", href: `${base}/fb/floor-plan` },
        { label: "Kitchen Display", href: `${base}/fb/kds` },
        { label: "Room Service", href: `${base}/fb/room-service` },
        { label: "Menu Management", href: `${base}/fb/menu` },
        { label: "Recipe Costing", href: `${base}/fb/recipes` },
        { label: "Reports", href: `${base}/fb/reports` },
        { label: "Dining Prefs", href: `${base}/fb/dining` },
      ],
    },
    {
      label: "Billing",
      href: `${base}/billing`,
      icon: CreditCard,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "FRONT_DESK", "ACCOUNTANT"],
      children: [
        { label: "Folio Search", href: `${base}/billing` },
        { label: "City Ledger", href: `${base}/billing/city-ledger` },
        { label: "Night Audit", href: `${base}/billing/night-audit` },
      ],
    },
    {
      label: "Inventory",
      href: `${base}/inventory`,
      icon: Package,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "MAINTENANCE_MANAGER", "MAINTENANCE_STAFF", "ACCOUNTANT", "FB_MANAGER"],
      children: [
        { label: "Dashboard", href: `${base}/inventory` },
        { label: "Items", href: `${base}/inventory/items` },
        { label: "Purchase Orders", href: `${base}/inventory/purchase-orders` },
        { label: "Goods Receipts", href: `${base}/inventory/grn` },
        { label: "Adjustments", href: `${base}/inventory/adjustments` },
      ],
    },
    {
      label: "Maintenance",
      href: `${base}/maintenance`,
      icon: Wrench,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "MAINTENANCE_MANAGER", "MAINTENANCE_STAFF", "FRONT_DESK"],
      children: [
        { label: "Work Orders", href: `${base}/maintenance` },
        { label: "Preventive PM", href: `${base}/maintenance/preventive` },
        { label: "Assets", href: `${base}/maintenance/assets` },
      ],
    },
    {
      label: "Recreation",
      href: `${base}/spa`,
      icon: Sparkles,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER"],
      children: [
        { label: "Dashboard", href: `${base}/spa` },
        { label: "Appointments", href: `${base}/spa/appointments` },
        { label: "Activities", href: `${base}/spa/activities` },
        { label: "Packages & Vouchers", href: `${base}/spa/packages` },
      ],
    },
    {
      label: "Guest Experience",
      href: `${base}/guest-experience`,
      icon: Heart,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "FRONT_DESK"],
      children: [
        { label: "Communications",   href: `${base}/guest-experience/communications`  },
        { label: "Digital Check-In", href: `${base}/guest-experience/digital-checkin` },
        { label: "Reviews & NPS",    href: `${base}/guest-experience/reviews`          },
        { label: "Concierge Tips",   href: `${base}/guest-experience/concierge`        },
      ],
    },
    { label: "Events", href: `${base}/events`, icon: CalendarClock },
    {
      label: "Reports",
      href: `${base}/reports`,
      icon: BarChart3,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER", "ACCOUNTANT", "FB_MANAGER"],
    },
    {
      label: "Settings",
      href: `${base}/settings/property`,
      icon: Settings,
      roles: ["SUPER_ADMIN", "RESORT_MANAGER"],
      children: [
        { label: "Property",               href: `${base}/settings/property` },
        { label: "Room Types",             href: `${base}/settings/rooms/room-types` },
        { label: "Buildings & Floors",     href: `${base}/settings/rooms/buildings` },
        { label: "Amenities",              href: `${base}/settings/rooms/amenities` },
        { label: "Rate Plans",             href: `${base}/settings/rates` },
        { label: "Cancellation Policies",  href: `${base}/settings/rates/cancellation-policies` },
        { label: "Taxes",                  href: `${base}/settings/taxes` },
        { label: "F&B Outlets",            href: `${base}/settings/outlets` },
        { label: "Staff",                  href: `${base}/settings/staff` },
        { label: "Payment Methods",        href: `${base}/settings/payment-methods` },
        { label: "Email Templates",        href: `${base}/settings/email-templates` },
        { label: "Night Audit",            href: `${base}/settings/night-audit` },
        { label: "Audit Log",              href: `${base}/settings/audit-log` },
      ],
    },
  ];
}

interface SidebarProps {
  resortSlug: string;
  resortName: string;
  userRole: SystemRole;
}

export function Sidebar({ resortSlug, resortName, userRole }: SidebarProps) {
  const pathname = usePathname();
  const navItems = getNavItems(resortSlug);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Set<string>>(
    new Set(["Front Desk", "Reservations"])
  );

  const isAllowed = (item: NavItem) => {
    if (!item.roles) return true;
    return item.roles.includes(userRole);
  };

  const toggleSection = (label: string) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const roleLabel = userRole.replace(/_/g, " ");

  function NavContent({ isCollapsed }: { isCollapsed: boolean }) {
    return (
      <>
        {/* Logo */}
        <div
          className={cn(
            "flex h-16 items-center gap-3 border-b border-white/[0.06] flex-shrink-0",
            isCollapsed ? "justify-center px-2" : "px-4"
          )}
        >
          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 flex items-center justify-center shadow-lg shadow-emerald-900/40 flex-shrink-0">
            <Leaf className="h-4 w-4 text-white" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white leading-tight">
                {resortName}
              </p>
              <p className="text-[11px] text-slate-500 font-medium tracking-wide">
                Internal Tool
              </p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5 scrollbar-hide">
          {navItems.filter(isAllowed).map((item) => {
            const Icon = item.icon;
            const hasChildren = !!item.children?.length;
            const isOpen = openSections.has(item.label);
            const sectionActive = isActive(item.href);

            if (hasChildren && !isCollapsed) {
              const anyChildActive = item.children!.some((c) => pathname === c.href);
              return (
                <div key={item.label}>
                  <button
                    onClick={() => toggleSection(item.label)}
                    className={cn(
                      "w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
                      anyChildActive || sectionActive
                        ? "text-white bg-white/[0.06]"
                        : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
                    )}
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    <span className="flex-1 text-left">{item.label}</span>
                    {isOpen ? (
                      <ChevronDown className="h-3 w-3 text-slate-500" />
                    ) : (
                      <ChevronRight className="h-3 w-3 text-slate-500" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="ml-4 mt-0.5 mb-1 pl-3 border-l border-white/[0.06] space-y-0.5">
                      {item.children!.map((child) => {
                        const childActive = pathname === child.href;
                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              "block rounded-md px-3 py-1.5 text-[13px] transition-all duration-150",
                              childActive
                                ? "text-emerald-300 bg-emerald-600/20 font-medium"
                                : "text-slate-500 hover:text-slate-200 hover:bg-white/[0.04]"
                            )}
                          >
                            {child.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={isCollapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg py-2 text-sm font-medium transition-all duration-150",
                  isCollapsed ? "justify-center px-2" : "px-3",
                  isActive(item.href)
                    ? "text-white bg-emerald-700 shadow-lg shadow-emerald-900/40"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
                )}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                {!isCollapsed && item.label}
              </Link>
            );
          })}
        </nav>

        {/* Bottom — role + collapse toggle */}
        <div className="border-t border-white/[0.06] px-2 py-3 space-y-1 flex-shrink-0">
          <button
            onClick={() => setCollapsed(!isCollapsed)}
            className={cn(
              "hidden md:flex w-full items-center rounded-lg px-3 py-2 text-slate-500 hover:text-slate-300 hover:bg-white/[0.04] transition-colors text-xs",
              isCollapsed ? "justify-center" : "gap-2.5"
            )}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 flex-shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 flex-shrink-0" />
                <span>Collapse</span>
              </>
            )}
          </button>

          <div
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2 py-2",
              isCollapsed && "justify-center"
            )}
          >
            <div className="h-7 w-7 rounded-full bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center flex-shrink-0">
              <span className="text-[10px] font-bold text-slate-300">
                {roleLabel.slice(0, 2).toUpperCase()}
              </span>
            </div>
            {!isCollapsed && (
              <p className="text-[11px] font-medium text-slate-400 truncate">{roleLabel}</p>
            )}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden md:flex flex-col h-screen bg-[#0c111d] border-r border-white/[0.06] transition-all duration-300 flex-shrink-0",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <NavContent isCollapsed={collapsed} />
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute left-0 top-0 h-full w-64 flex flex-col bg-[#0c111d] border-r border-white/[0.06] z-50">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white z-10"
            >
              <X className="h-4 w-4" />
            </button>
            <NavContent isCollapsed={false} />
          </aside>
        </div>
      )}

      {/* Mobile hamburger */}
      <button
        className="md:hidden fixed top-4 left-4 z-30 rounded-lg bg-[#0c111d] border border-white/[0.06] p-2 shadow-lg"
        onClick={() => setMobileOpen(true)}
      >
        <PanelLeftOpen className="h-4 w-4 text-slate-400" />
      </button>
    </>
  );
}
