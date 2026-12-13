import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { getGuestLanguage } from "@/lib/request-language";
import { billingStatusMessages } from "@/lib/locales/billing-status";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const messages = billingStatusMessages[user?.preferredLanguage ?? await getGuestLanguage()];
  if (!user) return NextResponse.json({ error: messages.signInRequired }, { status: 401 });
  const sessionId = new URL(request.url).searchParams.get("session_id");
  if (!sessionId || sessionId.length > 255) {
    return NextResponse.json({ error: messages.invalidSession }, { status: 400 });
  }
  const [order] = await getSql()`
    SELECT product_key AS "productKey", status FROM billing_orders
    WHERE user_id = ${user.id} AND checkout_session_id = ${sessionId}
  ` as { productKey: string; status: string }[];
  if (!order) return NextResponse.json({ error: messages.notFound }, { status: 404 });
  return NextResponse.json({ productKey: order.productKey, status: order.status });
}
