import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const allowedRoles = ["Super Admin", "IT Staff", "Branch Manager", "Loan Officer", "Cashier / CSO"];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const isE164 = (value: string) => {
  if (!value.startsWith("+")) return false;
  const digits = value.slice(1);
  return digits.length >= 8 && digits.length <= 15 && digits[0] !== "0" && [...digits].every((char) => char >= "0" && char <= "9");
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authorization = request.headers.get("Authorization") ?? "";
    if (!authorization.toLowerCase().startsWith("bearer ")) return json({ error: "Sign in to send messages." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const smsApiKey = Deno.env.get("SMS_API_KEY");
    const sender = Deno.env.get("SMS_SENDER_ID");
    if (!supabaseUrl || !anonKey || !smsApiKey || !sender) {
      return json({ error: "The Hump Credit SMS gateway is not fully configured." }, 503);
    }

    // Match Hump Credit's existing dispatch permissions using the caller's own signed JWT.
    const asUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    });
    const { data: role, error: roleError } = await asUser.schema("hump").rpc("uid_role");
    if (roleError) {
      console.error("Could not resolve Hump Credit role", roleError.message);
      return json({ error: "Could not verify your Hump Credit role." }, 403);
    }
    if (!role || !allowedRoles.includes(role)) {
      return json({ error: "Your Hump Credit role is not allowed to dispatch SMS." }, 403);
    }

    const input = await request.json();
    const values = Array.isArray(input?.to) ? input.to : [input?.to];
    const recipients = [...new Set(values.map((value: unknown) => String(value ?? "").trim()))];
    const message = String(input?.message ?? "").trim();
    if (!recipients.length || recipients.some((phone) => !isE164(phone))) {
      return json({ error: "Enter valid international phone numbers in E.164 format (for example, +233XXXXXXXXX)." }, 400);
    }
    if (recipients.length > 100) return json({ error: "A single send is limited to 100 recipients." }, 400);
    if (!message) return json({ error: "Write a message before sending." }, 400);
    if (message.length > 1000) return json({ error: "Messages are limited to 1,000 characters." }, 400);

    const smsUrl = Deno.env.get("SMS_API_URL") ?? "https://api.smsonlinegh.com/v5/message/sms/send";
    const gatewayResponse = await fetch(smsUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `key ${smsApiKey}`,
      },
      body: JSON.stringify({ text: message, type: 0, sender, destinations: recipients }),
    });
    const raw = await gatewayResponse.text();
    let providerResult: unknown = raw;
    try { providerResult = JSON.parse(raw); } catch { /* retain plain-text gateway response */ }
    if (!gatewayResponse.ok) {
      return json({ error: "SMSOnlineGH rejected the request.", gatewayStatus: gatewayResponse.status, details: providerResult }, 502);
    }
    return json({ success: true, status: "submitted", sender, recipientCount: recipients.length, gatewayStatus: gatewayResponse.status, result: providerResult });
  } catch (error) {
    console.error("nudge-sms-send failed", error);
    return json({ error: "Could not reach the SMS gateway. Please try again." }, 500);
  }
});
