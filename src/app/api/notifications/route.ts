import { NextResponse } from "next/server";
import { listNotifications, markNotificationsRead } from "@/lib/store";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const profileId = searchParams.get("profileId") || undefined;
  const notifications = await listNotifications(profileId);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(req: Request) {
  const body = (await req.json()) as { id?: string; profileId?: string };
  await markNotificationsRead(body.id, body.profileId);
  const notifications = await listNotifications(body.profileId);
  return NextResponse.json({
    ok: true,
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
  });
}
