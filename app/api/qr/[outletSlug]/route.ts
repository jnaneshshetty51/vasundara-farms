import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { Prisma } from "@prisma/client";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ outletSlug: string }> }
) {
  const { outletSlug } = await params;

  const outlet = await db.outlet.findFirst({
    where: { slug: outletSlug, isActive: true },
    include: {
      resort: { select: { name: true, logoUrl: true } },
      menuSections: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: {
          menuItems: {
            where: { isAvailable: true },
            orderBy: { sortOrder: "asc" },
            include: {
              modifiers: true,
            },
          },
        },
      },
    },
  });

  if (!outlet) {
    return NextResponse.json({ error: "Outlet not found" }, { status: 404 });
  }

  return NextResponse.json({
    outletId: outlet.id,
    outletName: outlet.name,
    outletType: outlet.type,
    resort: outlet.resort,
    sections: outlet.menuSections,
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ outletSlug: string }> }
) {
  const { outletSlug } = await params;
  const body = await req.json() as {
    tableNo?: string;
    roomNumber?: string;
    guestName?: string;
    items: { menuItemId: string; qty: number; modifiers?: Record<string, string>; notes?: string }[];
  };

  const outlet = await db.outlet.findFirst({
    where: { slug: outletSlug, isActive: true },
  });
  if (!outlet) {
    return NextResponse.json({ error: "Outlet not found" }, { status: 404 });
  }

  const tableLayout = body.tableNo
    ? await db.tableLayout.findFirst({ where: { outletId: outlet.id, tableNo: body.tableNo } })
    : null;

  const menuItems = await db.menuItem.findMany({
    where: { id: { in: body.items.map((i) => i.menuItemId) } },
    select: { id: true, name: true, price: true, kdsStation: true },
  });

  const itemMap = new Map(menuItems.map((m) => [m.id, m]));

  let subtotal = 0;
  const orderItems = body.items.map((i) => {
    const mi = itemMap.get(i.menuItemId);
    if (!mi) throw new Error(`Item ${i.menuItemId} not found`);
    const lineTotal = Number(mi.price) * i.qty;
    subtotal += lineTotal;
    return {
      menuItemId: mi.id,
      name: mi.name,
      qty: i.qty,
      price: mi.price,
      kdsStation: mi.kdsStation,
      modifiers: i.modifiers ? (i.modifiers as Prisma.InputJsonValue) : Prisma.DbNull,
      notes: i.notes ?? null,
      kdsStatus: "NEW" as const,
    };
  });

  const taxRate = 0.05;
  const taxAmount = subtotal * taxRate;
  const total = subtotal + taxAmount;

  const order = await db.fBOrder.create({
    data: {
      outletId: outlet.id,
      tableId: tableLayout?.id ?? null,
      roomNumber: body.roomNumber ?? null,
      guestName: body.guestName ?? null,
      status: "NEW",
      subtotal,
      taxAmount,
      total,
      notes: body.tableNo ? `Table: ${body.tableNo}` : undefined,
      orderItems: { create: orderItems },
    },
    include: { orderItems: true },
  });

  return NextResponse.json({ orderId: order.id, total: order.total }, { status: 201 });
}
