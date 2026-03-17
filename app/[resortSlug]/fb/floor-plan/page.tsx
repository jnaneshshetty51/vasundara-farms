"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { api } from "@/lib/trpc/client";
import { toast } from "sonner";
import {
  LayoutGrid, Plus, Save, Trash2, Settings, Circle, Square, RectangleHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";

const STATUS_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  AVAILABLE: { bg: "bg-emerald-100", border: "border-emerald-400", text: "text-emerald-800" },
  OCCUPIED:  { bg: "bg-red-100",     border: "border-red-400",     text: "text-red-800"     },
  RESERVED:  { bg: "bg-amber-100",   border: "border-amber-400",   text: "text-amber-800"   },
  CLEANING:  { bg: "bg-blue-100",    border: "border-blue-400",    text: "text-blue-800"    },
};

const SHAPES = [
  { key: "ROUND",     label: "Round",     icon: Circle },
  { key: "SQUARE",    label: "Square",    icon: Square },
  { key: "RECTANGLE", label: "Rectangle", icon: RectangleHorizontal },
];

const GRID = 40; // px per grid cell
const CANVAS_W = 1200;
const CANVAS_H = 700;

interface TablePos { id: string; posX: number; posY: number }

export default function FloorPlanPage() {
  const utils = api.useUtils();
  const [selectedOutlet, setSelectedOutlet] = useState<string>("");
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [dirty, setDirty] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editTable, setEditTable] = useState<any | null>(null);
  const [form, setForm] = useState({ tableNo: "", capacity: "4", shape: "ROUND" });
  const canvasRef = useRef<HTMLDivElement>(null);

  const { data: outlets = [] } = api.fb.getOutlets.useQuery();
  const { data: tables = [], refetch } = api.fb.getTables.useQuery(
    { outletId: selectedOutlet },
    { enabled: !!selectedOutlet }
  );

  useEffect(() => {
    const pos: Record<string, { x: number; y: number }> = {};
    (tables as Array<{ id: string; posX: number; posY: number }>).forEach((t) => {
      pos[t.id] = { x: t.posX, y: t.posY };
    });
    setPositions(pos);
    setDirty(false);
  }, [tables]);

  const upsertTable = api.fb.upsertTable.useMutation({
    onSuccess: () => { void refetch(); toast.success("Table saved"); setAddOpen(false); setEditTable(null); },
    onError: (e) => toast.error(e.message),
  });
  const deleteTable = api.fb.deleteTable.useMutation({
    onSuccess: () => { void refetch(); toast.success("Table removed"); },
    onError: (e) => toast.error(e.message),
  });
  const savePositions = api.fb.updateTablePositions.useMutation({
    onSuccess: () => { setDirty(false); toast.success("Layout saved"); },
    onError: (e) => toast.error(e.message),
  });

  const snap = (v: number) => Math.round(v / GRID) * GRID;

  const onMouseDown = useCallback((e: React.MouseEvent, tableId: string) => {
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pos = positions[tableId] ?? { x: 0, y: 0 };
    setDragOffset({ x: e.clientX - rect.left - pos.x, y: e.clientY - rect.top - pos.y });
    setDragging(tableId);
  }, [positions]);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragging || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(CANVAS_W - GRID * 3, snap(e.clientX - rect.left - dragOffset.x)));
    const y = Math.max(0, Math.min(CANVAS_H - GRID * 3, snap(e.clientY - rect.top - dragOffset.y)));
    setPositions((p) => ({ ...p, [dragging]: { x, y } }));
    setDirty(true);
  }, [dragging, dragOffset]);

  const onMouseUp = useCallback(() => setDragging(null), []);

  const handleSaveLayout = () => {
    savePositions.mutate({
      tables: Object.entries(positions).map(([id, { x, y }]) => ({ id, posX: x, posY: y })),
    });
  };

  const tableW = (shape: string) => shape === "RECTANGLE" ? GRID * 3 : GRID * 2;
  const tableH = () => GRID * 2;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <LayoutGrid className="h-6 w-6 text-indigo-600" /> Floor Plan Builder
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">Drag tables to position — changes auto-snap to grid</p>
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          <Select value={selectedOutlet} onValueChange={setSelectedOutlet}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select outlet…" />
            </SelectTrigger>
            <SelectContent>
              {(outlets as any[]).map((o: any) => (
                <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedOutlet && (
            <>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4" /> Add Table
              </Button>
              {dirty && (
                <Button size="sm" className="gap-1.5 bg-indigo-600 hover:bg-indigo-700"
                  onClick={handleSaveLayout} disabled={savePositions.isPending}>
                  <Save className="h-4 w-4" />
                  {savePositions.isPending ? "Saving…" : "Save Layout"}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-3 flex-wrap text-xs">
        {Object.entries(STATUS_COLORS).map(([s, c]) => (
          <span key={s} className={`flex items-center gap-1.5 px-2 py-1 rounded-full border ${c.bg} ${c.border} ${c.text} font-medium`}>
            <span className={`w-2 h-2 rounded-full ${c.bg} border ${c.border}`} />
            {s}
          </span>
        ))}
        <span className="text-slate-400 ml-2">Drag to reposition · Click gear to edit</span>
      </div>

      {!selectedOutlet ? (
        <div className="h-64 flex items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
          <div className="text-center">
            <LayoutGrid className="h-10 w-10 mx-auto mb-2 text-slate-300" />
            <p className="font-medium">Select an outlet to edit its floor plan</p>
          </div>
        </div>
      ) : (
        <div className="overflow-auto rounded-2xl border-2 border-slate-200 bg-slate-50">
          {/* Grid canvas */}
          <div
            ref={canvasRef}
            className="relative"
            style={{
              width: CANVAS_W,
              height: CANVAS_H,
              backgroundImage: `
                linear-gradient(to right, #e2e8f0 1px, transparent 1px),
                linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)`,
              backgroundSize: `${GRID}px ${GRID}px`,
              cursor: dragging ? "grabbing" : "default",
            }}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseUp}
          >
            {(tables as any[]).map((table: any) => {
              const pos = positions[table.id] ?? { x: table.posX, y: table.posY };
              const status = table.orders?.length > 0 ? "OCCUPIED" : "AVAILABLE";
              const sc = STATUS_COLORS[status] ?? STATUS_COLORS.AVAILABLE!;
              const w = tableW(table.shape);
              const h = tableH();
              const isRound = table.shape === "ROUND";

              return (
                <div
                  key={table.id}
                  className={`absolute flex flex-col items-center justify-center
                    border-2 shadow-sm select-none transition-shadow
                    ${sc.bg} ${sc.border} ${dragging === table.id ? "shadow-xl scale-105 z-10" : "hover:shadow-md cursor-grab z-0"}
                    ${isRound ? "rounded-full" : table.shape === "SQUARE" ? "rounded-lg" : "rounded-xl"}`}
                  style={{ left: pos.x, top: pos.y, width: w, height: h }}
                  onMouseDown={(e) => onMouseDown(e, table.id)}
                >
                  <p className={`text-xs font-black ${sc.text}`}>{table.tableNo}</p>
                  <p className={`text-[10px] ${sc.text} opacity-70`}>{table.capacity}p</p>
                  {/* Edit button */}
                  <button
                    className="absolute -top-2 -right-2 w-5 h-5 bg-white border border-slate-300 rounded-full flex items-center justify-center shadow hover:bg-slate-50"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => { setEditTable(table); setForm({ tableNo: table.tableNo, capacity: String(table.capacity), shape: table.shape }); }}
                  >
                    <Settings className="h-3 w-3 text-slate-500" />
                  </button>
                  {table.orders?.length > 0 && (
                    <div className="absolute -bottom-2 -left-2 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                      <span className="text-[9px] text-white font-bold">{table.orders.length}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Table Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Add Table</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Table No. *</Label>
                <Input placeholder="e.g. T1" value={form.tableNo}
                  onChange={(e) => setForm((f) => ({ ...f, tableNo: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Capacity</Label>
                <Input type="number" min={1} max={20} value={form.capacity}
                  onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Shape</Label>
              <div className="grid grid-cols-3 gap-2">
                {SHAPES.map(({ key, label, icon: Icon }) => (
                  <button key={key} onClick={() => setForm((f) => ({ ...f, shape: key }))}
                    className={`p-2.5 rounded-lg border-2 text-center transition-all
                      ${form.shape === key ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-500"}`}>
                    <Icon className="h-5 w-5 mx-auto mb-1" />
                    <p className="text-xs font-medium">{label}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button disabled={!form.tableNo.trim() || upsertTable.isPending}
              onClick={() => upsertTable.mutate({
                outletId: selectedOutlet,
                tableNo: form.tableNo,
                capacity: parseInt(form.capacity) || 4,
                shape: form.shape as any,
                posX: snap(Math.random() * 600),
                posY: snap(Math.random() * 400),
              })}>
              {upsertTable.isPending ? "Saving…" : "Add Table"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Table Dialog */}
      <Dialog open={!!editTable} onOpenChange={(o) => !o && setEditTable(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Edit Table {editTable?.tableNo}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Table No.</Label>
                <Input value={form.tableNo} onChange={(e) => setForm((f) => ({ ...f, tableNo: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Capacity</Label>
                <Input type="number" min={1} value={form.capacity}
                  onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Shape</Label>
              <div className="grid grid-cols-3 gap-2">
                {SHAPES.map(({ key, label, icon: Icon }) => (
                  <button key={key} onClick={() => setForm((f) => ({ ...f, shape: key }))}
                    className={`p-2.5 rounded-lg border-2 text-center transition-all
                      ${form.shape === key ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-500"}`}>
                    <Icon className="h-5 w-5 mx-auto mb-1" />
                    <p className="text-xs font-medium">{label}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="justify-between">
            <Button variant="destructive" size="sm" className="gap-1"
              onClick={() => { deleteTable.mutate({ id: editTable.id }); setEditTable(null); }}>
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditTable(null)}>Cancel</Button>
              <Button disabled={upsertTable.isPending}
                onClick={() => upsertTable.mutate({
                  id: editTable.id,
                  outletId: editTable.outletId,
                  tableNo: form.tableNo,
                  capacity: parseInt(form.capacity) || 4,
                  shape: form.shape as any,
                })}>Save</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
