import { createTRPCRouter } from "@/server/api/trpc";
import { resortRouter } from "@/server/api/routers/resort";
import { staffRouter } from "@/server/api/routers/staff";
import { roomRouter } from "@/server/api/routers/room";
import { roomTypeRouter } from "@/server/api/routers/room-type";
import { ratePlanRouter } from "@/server/api/routers/rate-plan";
import { guestRouter } from "@/server/api/routers/guest";
import { reservationRouter } from "@/server/api/routers/reservation";
import { folioRouter } from "@/server/api/routers/folio";
import { paymentRouter } from "@/server/api/routers/payment";
import { frontDeskRouter } from "@/server/api/routers/front-desk";
import { housekeepingRouter } from "@/server/api/routers/housekeeping";
import { fbRouter } from "@/server/api/routers/fb";
import { inventoryRouter } from "@/server/api/routers/inventory";
import { maintenanceRouter } from "@/server/api/routers/maintenance";
import { spaRouter } from "@/server/api/routers/spa";
import { eventRouter } from "@/server/api/routers/event";
import { nightAuditRouter } from "@/server/api/routers/night-audit";
import { reportRouter } from "@/server/api/routers/report";
import { notificationRouter } from "@/server/api/routers/notification";
import { settingsRouter } from "@/server/api/routers/settings";
import { channelRouter } from "@/server/api/routers/channel";
import { digitalCheckinRouter } from "@/server/api/routers/digital-checkin";
import { reviewRouter } from "@/server/api/routers/review";
import { loyaltyRouter } from "@/server/api/routers/loyalty";
import { revenueRouter } from "@/server/api/routers/revenue";

export const appRouter = createTRPCRouter({
  resort: resortRouter,
  staff: staffRouter,
  room: roomRouter,
  roomType: roomTypeRouter,
  ratePlan: ratePlanRouter,
  guest: guestRouter,
  reservation: reservationRouter,
  folio: folioRouter,
  payment: paymentRouter,
  frontDesk: frontDeskRouter,
  housekeeping: housekeepingRouter,
  fb: fbRouter,
  inventory: inventoryRouter,
  maintenance: maintenanceRouter,
  spa: spaRouter,
  event: eventRouter,
  nightAudit: nightAuditRouter,
  report: reportRouter,
  notification: notificationRouter,
  settings: settingsRouter,
  channel: channelRouter,
  digitalCheckin: digitalCheckinRouter,
  review: reviewRouter,
  loyalty: loyaltyRouter,
  revenue: revenueRouter,
});

export type AppRouter = typeof appRouter;
