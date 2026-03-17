"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/trpc/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Building2, Search, ExternalLink } from "lucide-react";
import Link from "next/link";

const LOYALTY_COLORS: Record<string, string> = {
  BRONZE: "bg-amber-100 text-amber-800",
  SILVER: "bg-gray-100 text-gray-700",
  GOLD: "bg-yellow-100 text-yellow-800",
  PLATINUM: "bg-purple-100 text-purple-800",
};

export default function CorporateAccountsPage() {
  const { resortSlug } = useParams<{ resortSlug: string }>();
  const [search, setSearch] = useState("");

  const { data } = api.guest.list.useQuery({ limit: 200 });
  const guests = data?.guests ?? [];

  const corporateGuests = guests.filter(
    (g) => g.corporateAccountId !== null && g.corporateAccountId !== ""
  );

  const filtered = corporateGuests.filter((g) => {
    const q = search.toLowerCase();
    if (!q) return true;
    const name = `${g.firstName} ${g.lastName}`.toLowerCase();
    const email = (g.email ?? "").toLowerCase();
    const company = (g.corporateAccountId ?? "").toLowerCase();
    return name.includes(q) || email.includes(q) || company.includes(q);
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Building2 className="h-6 w-6 text-muted-foreground" />
        <h1 className="text-2xl font-semibold">Corporate Accounts</h1>
        <Badge variant="secondary">{corporateGuests.length}</Badge>
      </div>

      {/* Info Banner */}
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Corporate accounts track company bookings and negotiate rates.
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Search by name, company, email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>VIP</TableHead>
              <TableHead>Loyalty Tier</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                  {corporateGuests.length === 0
                    ? "No corporate guests found."
                    : "No results match your search."}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((guest) => (
                <TableRow key={guest.id}>
                  <TableCell className="font-medium">
                    {guest.firstName} {guest.lastName}
                  </TableCell>
                  <TableCell>{guest.corporateAccountId}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {guest.email || "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {guest.phone || "-"}
                  </TableCell>
                  <TableCell>
                    {guest.isVIP && (
                      <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">
                        VIP
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {guest.loyaltyTier ? (
                      <Badge
                        className={
                          LOYALTY_COLORS[guest.loyaltyTier] ||
                          "bg-gray-100 text-gray-700"
                        }
                      >
                        {guest.loyaltyTier}
                      </Badge>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/${resortSlug}/guests/${guest.id}`}>
                        <ExternalLink className="h-3.5 w-3.5 mr-1" />
                        View Profile
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
