import { prisma } from "@/lib/db/prisma";
import { PaymentMethod, PaymentStatus } from "@prisma/client";

export interface InitiatePaymobPaymentInput {
  orderId: string;
  userId: string;
}

export interface InitiatePaymobPaymentResult {
  available: boolean;
  checkoutUrl?: string;
  clientSecret?: string;
  message?: string;
}

export async function initiatePaymobPayment(input: InitiatePaymobPaymentInput): Promise<InitiatePaymobPaymentResult> {
  const apiKey = process.env.PAYMOB_API_KEY;
  const secretKey = process.env.PAYMOB_SECRET_KEY;
  const publicKey = process.env.PAYMOB_PUBLIC_KEY;
  const integrationId = process.env.PAYMOB_INTEGRATION_ID;

  // Graceful fallback if keys are missing or placeholder
  const isPlaceholder = (val?: string) => !val || val.includes("your_") || val === "placeholder" || val.length < 5;

  if (isPlaceholder(apiKey) && isPlaceholder(secretKey)) {
    return {
      available: false,
      message: "Card payment service is temporarily unavailable. Please choose Cash on Delivery or E-Wallet transfer.",
    };
  }

  const order = await prisma.order.findFirst({
    where: { id: input.orderId, userId: input.userId },
    include: {
      user: true,
      address: true,
      items: true,
    },
  });

  if (!order) {
    throw new Error("ORDER_NOT_FOUND");
  }

  try {
    // Paymob Intention API v1 endpoint call
    const response = await fetch("https://accept.paymob.com/v1/intention/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Token ${secretKey || apiKey}`,
      },
      body: JSON.stringify({
        amount: Math.round(Number(order.total) * 100), // amount in cents
        currency: "EGP",
        payment_methods: [integrationId ? Number(integrationId) : "card"],
        items: order.items.map((item) => ({
          name: item.productName,
          amount: Math.round(Number(item.unitPrice) * 100),
          description: `Quantity: ${item.quantity}`,
          quantity: item.quantity,
        })),
        billing_data: {
          first_name: order.user.fullName.split(" ")[0] || "Customer",
          last_name: order.user.fullName.split(" ").slice(1).join(" ") || "Sufra",
          email: order.user.email,
          phone_number: order.address?.phone || order.user.phone || "+201000000000",
          street: order.address?.street || "Cairo",
          building: order.address?.building || "1",
          city: order.address?.city || "Cairo",
          country: "EGP",
        },
        special_reference: order.orderNumber,
      }),
    });

    const data = await response.json();

    const gatewayOrderId = data.id ?? data.order_id;
    if (
      !response.ok ||
      !data.client_secret ||
      (typeof gatewayOrderId !== "string" && typeof gatewayOrderId !== "number")
    ) {
      console.warn("Paymob Intention API response error:", data);
      return {
        available: false,
        message: "Payment gateway connection error. Please try another payment method.",
      };
    }

    await prisma.payment.create({
      data: {
        orderId: order.id,
        amount: order.total,
        currency: "EGP",
        method: PaymentMethod.CARD,
        status: PaymentStatus.PENDING,
        provider: "PAYMOB",
        providerOrderId: String(gatewayOrderId),
      },
    });

    const checkoutUrl = publicKey
      ? `https://accept.paymob.com/unifiedcheckout/?publicKey=${publicKey}&clientSecret=${data.client_secret}`
      : `https://accept.paymob.com/api/acceptance/iframes/checkout?payment_token=${data.client_secret}`;

    return {
      available: true,
      checkoutUrl,
      clientSecret: data.client_secret,
    };
  } catch (error: unknown) {
    console.error("Paymob initiation exception:", error);
    return {
      available: false,
      message: "Card payment service error. Please try another payment method.",
    };
  }
}
