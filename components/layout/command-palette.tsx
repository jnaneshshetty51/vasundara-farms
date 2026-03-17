"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/trpc/client";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Users,
  CalendarDays,
  BedDouble,
  DoorOpen,
  BarChart3,
  Settings,
  Utensils,
  Wrench,
  Package,
  CreditCard,
  Layers,
  Sparkles,
  CalendarClock,
  LayoutDashboard,
} from "lucide-react";

interface CommandPaletteProps {
  resortSlug: string;
}

export function CommandPalette({ resortSlug }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const base = `/${resortSlug}`;

  // Keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || e.key === "/") {
        // Don't intercept "/" inside input/textarea
        if (e.key === "/" && (e.target as HTMLElement).tagName.match(/INPUT|TEXTAREA/)) return;
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const { data: guests } = api.guest.search.useQuery(
    { q: query },
    { enabled: query.length >= 2 }
  );

  const { data: reservationData } = api.reservation.list.useQuery(
    { search: query, limit: 5 },
    { enabled: query.length >= 2 }
  );

  const reservations = reservationData?.reservations;

  const navigate = (href: string) => {
    router.push(href);
    setOpen(false);
    setQuery("");
  };

  const quickLinks = [
    { label: "Overview", href: `${base}/overview`, icon: LayoutDashboard },
    { label: "Room Rack", href: `${base}/front-desk`, icon: DoorOpen },
    { label: "New Reservation", href: `${base}/reservations/new`, icon: CalendarDays },
    { label: "All Guests", href: `${base}/guests`, icon: Users },
    { label: "Rooms", href: `${base}/rooms`, icon: BedDouble },
    { label: "Housekeeping", href: `${base}/housekeeping`, icon: Layers },
    { label: "Food & Beverage", href: `${base}/fb`, icon: Utensils },
    { label: "Billing / Folio Search", href: `${base}/billing`, icon: CreditCard },
    { label: "Inventory", href: `${base}/inventory`, icon: Package },
    { label: "Maintenance", href: `${base}/maintenance`, icon: Wrench },
    { label: "Spa & Recreation", href: `${base}/spa`, icon: Sparkles },
    { label: "Events", href: `${base}/events`, icon: CalendarClock },
    { label: "Reports", href: `${base}/reports`, icon: BarChart3 },
    { label: "Settings", href: `${base}/settings/property`, icon: Settings },
  ];

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="hidden md:flex items-center gap-2 text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-lg px-3 h-8 hover:border-indigo-400 hover:text-slate-600 transition-colors"
      >
        <span>Search guests, rooms...</span>
        <kbd className="ml-1 flex gap-0.5 items-center text-[10px] text-slate-400">
          <span className="font-sans">⌘</span>K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search guests, reservations, rooms, or navigate..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {/* Search results */}
          {query.length >= 2 && (
            <>
              {guests && guests.length > 0 && (
                <CommandGroup heading="Guests">
                  {guests.map((g) => (
                    <CommandItem
                      key={g.id}
                      value={`guest-${g.id}`}
                      onSelect={() => navigate(`${base}/guests/${g.id}`)}
                      className="gap-2"
                    >
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      <span>{g.firstName} {g.lastName}</span>
                      {g.isVIP && <span className="text-amber-500 text-xs">★ VIP</span>}
                      <span className="ml-auto text-xs text-slate-400">{g.email}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {reservations && reservations.length > 0 && (
                <CommandGroup heading="Reservations">
                  {reservations.map((r) => (
                    <CommandItem
                      key={r.id}
                      value={`res-${r.id}`}
                      onSelect={() => navigate(`${base}/reservations/${r.id}`)}
                      className="gap-2"
                    >
                      <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-mono text-xs">{r.confirmationNo}</span>
                      <span className="text-slate-600">
                        {r.guest.firstName} {r.guest.lastName}
                      </span>
                      <span className="ml-auto text-xs text-slate-400 capitalize">
                        {r.status.replace(/_/g, " ").toLowerCase()}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {(!guests?.length && !reservations?.length) && (
                <CommandEmpty>No results for &ldquo;{query}&rdquo;</CommandEmpty>
              )}

              <CommandSeparator />
            </>
          )}

          {/* Quick navigation */}
          <CommandGroup heading="Navigate">
            {quickLinks.map((link) => {
              const Icon = link.icon;
              return (
                <CommandItem
                  key={link.href}
                  value={link.label}
                  onSelect={() => navigate(link.href)}
                  className="gap-2"
                >
                  <Icon className="h-3.5 w-3.5 text-slate-400" />
                  {link.label}
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
