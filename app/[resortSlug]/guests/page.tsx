"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, SkeletonTable } from "@/components/ui/empty-state";
import { Plus, Search, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { type LoyaltyTier } from "@prisma/client";

const TIER_COLORS: Record<LoyaltyTier, string> = {
  STANDARD: "bg-gray-100 text-gray-600",
  SILVER:   "bg-slate-100 text-slate-600",
  GOLD:     "bg-amber-100 text-amber-700",
  PLATINUM: "bg-purple-100 text-purple-700",
  DIAMOND:  "bg-sky-100 text-sky-700",
};

const PAGE_SIZE = 25;

export default function GuestsPage() {
  const params = useParams();
  const resortSlug = params.resortSlug as string;
  const [search, setSearch] = useState("");
  const [vipFilter, setVipFilter] = useState("ALL");
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [history, setHistory] = useState<(string | undefined)[]>([undefined]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const { data, isLoading } = api.guest.list.useQuery({
    search: search || undefined,
    isVIP: vipFilter === "VIP" ? true : undefined,
    isBlacklisted: vipFilter === "BLACKLISTED" ? true : undefined,
    cursor,
    limit: PAGE_SIZE,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const guests = (data?.guests ?? []) as any[];
  const nextCursor = data?.nextCursor;

  const goNext = () => {
    if (!nextCursor) return;
    const newHistory = [...history.slice(0, historyIdx + 1), nextCursor];
    setHistory(newHistory);
    setHistoryIdx(historyIdx + 1);
    setCursor(nextCursor);
  };

  const goPrev = () => {
    if (historyIdx === 0) return;
    const prevCursor = history[historyIdx - 1];
    setHistoryIdx(historyIdx - 1);
    setCursor(prevCursor);
  };

  const resetPagination = () => {
    setCursor(undefined);
    setHistory([undefined]);
    setHistoryIdx(0);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Guests</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {isLoading ? "Loading..." : `${guests.length} on this page`}
          </p>
        </div>
        <Button asChild className="bg-indigo-600 hover:bg-indigo-700">
          <Link href={`/${resortSlug}/guests/new`}>
            <Plus className="h-4 w-4 mr-2" />
            New Guest
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by name, phone, email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); resetPagination(); }}
            className="pl-9"
          />
        </div>
        <Select
          value={vipFilter}
          onValueChange={(v) => { setVipFilter(v); resetPagination(); }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Guests</SelectItem>
            <SelectItem value="VIP">VIP Only</SelectItem>
            <SelectItem value="BLACKLISTED">Blacklisted</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <SkeletonTable rows={PAGE_SIZE} cols={5} />
      ) : guests.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No guests found"
          description={search ? `No results for "${search}". Try a different search.` : "Create your first guest profile to get started."}
          action={{ label: "Create Guest", href: `/${resortSlug}/guests/new` }}
        />
      ) : (
        <>
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Name</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Nationality</TableHead>
                  <TableHead>Loyalty</TableHead>
                  <TableHead>Stays</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {guests.map((guest: any) => (
                  <TableRow key={guest.id} className="hover:bg-slate-50">
                    <TableCell>
                      <Link href={`/${resortSlug}/guests/${guest.id}`} className="flex items-center gap-3 group">
                        <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs shrink-0">
                          {guest.firstName[0]}{guest.lastName[0]}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900 group-hover:text-indigo-600 text-sm">
                            {guest.firstName} {guest.lastName}
                            {guest.isVIP && <span className="ml-1 text-amber-500">★</span>}
                          </p>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      <div>{guest.phone ?? "—"}</div>
                      <div className="text-slate-400 text-xs">{guest.email ?? ""}</div>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">{guest.nationality ?? "—"}</TableCell>
                    <TableCell>
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${TIER_COLORS[guest.loyaltyTier as LoyaltyTier]}`}>
                        {guest.loyaltyTier}
                      </span>
                      <p className="text-xs text-slate-400 mt-0.5">{guest.loyaltyPoints} pts</p>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {guest._count?.reservations ?? 0}
                    </TableCell>
                    <TableCell>
                      {guest.isBlacklisted ? (
                        <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">Blacklisted</span>
                      ) : (
                        <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium">Active</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination controls */}
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>
              Page {historyIdx + 1} · {guests.length} guests shown
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={goPrev}
                disabled={historyIdx === 0}
                className="gap-1"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={goNext}
                disabled={!nextCursor}
                className="gap-1"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
