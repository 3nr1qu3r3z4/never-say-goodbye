import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const sessionId = new URL(request.url).searchParams.get("session_id");
  if (!sessionId || sessionId.length > 255) {
    return NextResponse.json({ error: "Invalid Checkout session." }, { status: 400 });
  }
  const [order] = await getSql()`
    SELECT product_key AS "productKey", status FROM billing_orders
    WHERE user_id = ${user.id} AND checkout_session_id = ${sessionId}
  ` as { productKey: string; status: string }[];
  if (!order) return NextResponse.json({ error: "Checkout session not found." }, { status: 404 });
  return NextResponse.json({ productKey: order.productKey, status: order.status });
}
