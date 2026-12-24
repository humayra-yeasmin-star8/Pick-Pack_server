import { HttpError } from "../../lib/http.ts";

const TIMEOUT_MS = 20_000;

/** The only file that talks to SSLCommerz. */
function readSettings() {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  if (!storeId || !storePassword) {
    throw new HttpError(503, "PAYMENT_UNAVAILABLE", "Online payment is not set up yet.");
  }
  const isLive = process.env.SSLCOMMERZ_LIVE === "true";
  return {
    storeId,
    storePassword,
    baseUrl: isLive ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com",
  };
}

async function callGateway(url: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return (await response.json()) as Record<string, unknown>;
  } catch (error) {
    // The address can contain the store password, so only log the reason.
    console.error("SSLCommerz request failed:", error instanceof Error ? error.message : "unknown");
    throw new HttpError(502, "UPSTREAM_GATEWAY_ERROR", "Could not reach the payment service. Please try again.");
  }
}

/** Opens a payment and returns the SSLCommerz page to send the customer to. */
export async function createPaymentSession(details: Record<string, string>) {
  const { storeId, storePassword, baseUrl } = readSettings();
  const result = await callGateway(`${baseUrl}/gwprocess/v4/api.php`, {
    method: "POST",
    body: new URLSearchParams({ ...details, store_id: storeId, store_passwd: storePassword }),
  });
  const redirectUrl = String(result.GatewayPageURL ?? "");
  if (!redirectUrl.startsWith("https://")) {
    console.error("SSLCommerz refused the payment:", result.failedreason);
    throw new HttpError(502, "UPSTREAM_GATEWAY_ERROR", "The payment service refused this payment. Please try again.");
  }
  return { redirectUrl, sessionKey: String(result.sessionkey ?? "") };
}

/** Asks SSLCommerz itself about a payment. Never trust what the browser says. */
export async function validatePayment(valId: string) {
  const { storeId, storePassword, baseUrl } = readSettings();
  const query = new URLSearchParams({
    val_id: valId,
    store_id: storeId,
    store_passwd: storePassword,
    v: "1",
    format: "json",
  });
  const result = await callGateway(`${baseUrl}/validator/api/validationserverAPI.php?${query}`);
  return {
    isPaid: result.status === "VALID" || result.status === "VALIDATED",
    transactionId: String(result.tran_id ?? ""),
    amount: Number(result.amount),
    currency: String(result.currency_type ?? result.currency ?? ""),
    bankTransactionId: String(result.bank_tran_id ?? ""),
    cardType: String(result.card_type ?? ""),
  };
}