"use client";

import { useState } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  Star, MessageSquare, ThumbsUp, ThumbsDown, Minus,
  TrendingUp, Plus, Send, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { format } from "date-fns";

function NpsBar({ score, count }: { score: number; count: number }) {
  const color = score >= 9 ? "bg-green-500" : score <= 6 ? "bg-red-500" : "bg-amber-400";
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs w-4 text-right text-slate-500">{score}</span>
      <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-3 ${color} rounded-full`} style={{ width: `${Math.min(count * 10, 100)}%` }} />
      </div>
      <span className="text-xs w-4 text-slate-500">{count}</span>
    </div>
  );
}

export default function ReviewsPage() {
  const utils = api.useUtils();
  const [tab, setTab] = useState("overview");
  const [respondId, setRespondId] = useState<string | null>(null);
  const [responseText, setResponseText] = useState("");
  const [createId, setCreateId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const { data: stats }    = api.review.getNpsStats.useQuery(undefined, { staleTime: 60_000 });
  const { data: reviews = [], refetch } = api.review.list.useQuery(undefined, { staleTime: 30_000 });
  const { data: pending = [] } = api.review.getPending.useQuery(undefined, { refetchInterval: 60_000 });

  const createRequest = api.review.createRequest.useMutation({
    onSuccess: () => {
      void refetch();
      toast.success("Review request created");
      setCreateOpen(false);
      setCreateId("");
    },
    onError: (e) => toast.error(e.message),
  });

  const sendReminder = api.review.sendReminder.useMutation({
    onSuccess: () => toast.success("Reminder marked as sent"),
    onError:   (e) => toast.error(e.message),
  });

  const respond = api.review.respond.useMutation({
    onSuccess: () => {
      utils.review.list.invalidate();
      toast.success("Response saved");
      setRespondId(null);
      setResponseText("");
    },
    onError: (e) => toast.error(e.message),
  });

  const nps = stats?.npsScore ?? 0;
  const npsColor = nps >= 50 ? "text-green-600" : nps >= 0 ? "text-amber-600" : "text-red-600";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Star className="h-6 w-6 text-amber-500" /> Reviews & NPS
          </h1>
          <p className="text-sm text-slate-500 mt-1">Post-stay NPS tracking, guest reviews, and automated follow-up</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2 h-9" onClick={() => void refetch()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button className="gap-2 h-9" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Request Review
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">NPS Overview</TabsTrigger>
          <TabsTrigger value="reviews">Reviews ({(reviews as any[]).length})</TabsTrigger>
          <TabsTrigger value="pending">Pending ({(pending as any[]).length})</TabsTrigger>
        </TabsList>

        {/* ── NPS Overview ── */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "NPS Score",    value: `${nps}`, color: npsColor,           desc: "Net Promoter Score" },
              { label: "Avg NPS",      value: `${stats?.avgNps ?? "–"}/10`, color: "text-slate-900", desc: "Average rating" },
              { label: "Promoters",    value: stats?.promoters  ?? 0, color: "text-green-600", desc: "Score 9–10" },
              { label: "Detractors",   value: stats?.detractors ?? 0, color: "text-red-600",   desc: "Score 0–6"  },
            ].map(({ label, value, color, desc }) => (
              <div key={label} className="bg-white rounded-xl border border-slate-200 p-4">
                <p className={`text-3xl font-black ${color}`}>{value}</p>
                <p className="text-sm font-semibold text-slate-700 mt-1">{label}</p>
                <p className="text-xs text-slate-400">{desc}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Score distribution */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-900 mb-4">Score Distribution</h3>
              <div className="space-y-1.5">
                {(stats?.distribution ?? []).sort((a: any, b: any) => b.score - a.score).map((d: any) => (
                  <NpsBar key={d.score} score={d.score} count={d.count} />
                ))}
              </div>
              <div className="flex gap-4 mt-4 text-xs">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-green-500 rounded-full" /> Promoters (9-10)</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-amber-400 rounded-full" /> Passives (7-8)</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-red-500 rounded-full" /> Detractors (0-6)</span>
              </div>
            </div>

            {/* NPS gauge */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col items-center justify-center">
              <div className={`text-7xl font-black ${npsColor}`}>{nps}</div>
              <p className="text-slate-500 mt-2">NPS Score</p>
              <p className="text-xs text-slate-400 mt-1">
                {nps >= 50 ? "Excellent — world class" : nps >= 30 ? "Good" : nps >= 0 ? "Average" : "Needs improvement"}
              </p>
              <div className="flex gap-6 mt-6 text-center">
                <div>
                  <p className="text-2xl font-bold text-green-600">{stats?.promoters ?? 0}</p>
                  <p className="text-xs text-slate-400">Promoters</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-amber-500">{stats?.passives ?? 0}</p>
                  <p className="text-xs text-slate-400">Passives</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-red-500">{stats?.detractors ?? 0}</p>
                  <p className="text-xs text-slate-400">Detractors</p>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ── Reviews ── */}
        <TabsContent value="reviews" className="mt-4">
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {(reviews as any[]).length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <Star className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                <p>No reviews yet</p>
              </div>
            ) : (reviews as any[]).map((r: any) => (
              <div key={r.id} className="px-5 py-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900">
                        {r.guest ? `${r.guest.firstName} ${r.guest.lastName}` : "Anonymous"}
                      </p>
                      {r.nps !== null && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                          r.nps >= 9 ? "bg-green-100 text-green-700"
                          : r.nps >= 7 ? "bg-amber-100 text-amber-700"
                          : "bg-red-100 text-red-700"
                        }`}>
                          NPS {r.nps}
                        </span>
                      )}
                      {r.rating && (
                        <span className="flex items-center gap-0.5 text-xs text-amber-600 font-semibold">
                          <Star className="h-3 w-3 fill-current" /> {Number(r.rating).toFixed(1)}
                        </span>
                      )}
                    </div>
                    {r.reviewTitle && <p className="font-medium text-slate-800 mt-1">{r.reviewTitle}</p>}
                    {r.reviewText && <p className="text-sm text-slate-600 mt-1">{r.reviewText}</p>}
                    <p className="text-xs text-slate-400 mt-1">
                      {format(new Date(r.respondedAt), "dd MMM yyyy")}
                      {r.reservation?.reservationRooms?.[0]?.roomType?.name && (
                        ` · ${r.reservation.reservationRooms[0].roomType.name}`
                      )}
                    </p>
                  </div>
                  {!r.response && (
                    <Button size="sm" variant="outline" onClick={() => setRespondId(r.id)}>
                      Respond
                    </Button>
                  )}
                </div>
                {r.response && (
                  <div className="bg-slate-50 rounded-lg p-3 border-l-4 border-indigo-400">
                    <p className="text-xs font-semibold text-indigo-600 mb-1">Hotel Response</p>
                    <p className="text-sm text-slate-700">{r.response}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </TabsContent>

        {/* ── Pending ── */}
        <TabsContent value="pending" className="mt-4">
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {(pending as any[]).length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <MessageSquare className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                <p>No pending review requests</p>
              </div>
            ) : (pending as any[]).map((r: any) => (
              <div key={r.id} className="flex items-center gap-4 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 text-sm">
                    {r.guest?.firstName} {r.guest?.lastName}
                    <span className="ml-2 text-xs text-slate-400">#{r.reservation?.confirmationNo}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Checked out {r.reservation?.checkedOutAt ? format(new Date(r.reservation.checkedOutAt), "dd MMM") : "–"}
                    {" · "}Sent {format(new Date(r.sentAt), "dd MMM")}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => sendReminder.mutate({ id: r.id })}
                  disabled={sendReminder.isPending}>
                  <Send className="h-3.5 w-3.5 mr-1" /> Send Reminder
                </Button>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Respond dialog */}
      <Dialog open={!!respondId} onOpenChange={(o) => !o && setRespondId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Respond to Review</DialogTitle></DialogHeader>
          <Textarea rows={4} placeholder="Write a thoughtful response…" value={responseText}
            onChange={(e) => setResponseText(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRespondId(null)}>Cancel</Button>
            <Button disabled={!responseText.trim() || respond.isPending}
              onClick={() => respond.mutate({ id: respondId!, response: responseText })}>
              {respond.isPending ? "Saving…" : "Post Response"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create request dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Create Review Request</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs">Reservation ID *</Label>
            <Input placeholder="Paste reservation ID" value={createId}
              onChange={(e) => setCreateId(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button disabled={!createId.trim() || createRequest.isPending}
              onClick={() => createRequest.mutate({ reservationId: createId })}>
              {createRequest.isPending ? "Creating…" : "Create Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
