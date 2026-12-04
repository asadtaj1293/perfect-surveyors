import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { businessContact } from "@/lib/site-data";

export const runtime = "nodejs";

const allowedSurveyTypes = new Set(["Level 2 Survey", "Level 3 Survey"]);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const limits = new Map<string, { count: number; expiresAt: number }>();
const rateLimitWindow = 15 * 60 * 1000;
const maxSubmissions = 5;
const maxRequestBytes = 16_384;
const controlCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

type Enquiry = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  propertyAddress: string;
  propertyValue: string;
  surveyType: string;
  instructions: string;
  marketingConsent: boolean;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function applyRateLimit(ip: string, now: number) {
  if (limits.size > 10_000) {
    for (const [key, value] of limits) {
      if (value.expiresAt <= now) limits.delete(key);
    }
    if (limits.size > 10_000) return false;
  }

  const current = limits.get(ip);
  if (!current || current.expiresAt <= now) {
    limits.set(ip, { count: 1, expiresAt: now + rateLimitWindow });
    return true;
  }
  if (current.count >= maxSubmissions) return false;
  current.count += 1;
  return true;
}

function parseEnquiry(payload: unknown): Enquiry | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }
  const body = payload as Record<string, unknown>;
  const clean = (value: unknown) =>
    typeof value === "string" ? value.replace(controlCharacters, "").trim() : "";
  const firstName = clean(body.firstName);
  const lastName = clean(body.lastName);
  const email = clean(body.email);
  const phone = clean(body.phone);
  const propertyAddress = clean(body.propertyAddress);
  const propertyValue = clean(body.propertyValue);
  const surveyType = typeof body.surveyType === "string" ? body.surveyType : "";
  const instructions = clean(body.instructions);

  if (
    firstName.length < 1 ||
    firstName.length > 50 ||
    lastName.length < 1 ||
    lastName.length > 50 ||
    email.length > 254 ||
    !emailPattern.test(email) ||
    phone.length < 7 ||
    phone.length > 30 ||
    !/^\+?[\d\s().-]+$/.test(phone) ||
    propertyAddress.length < 3 ||
    propertyAddress.length > 200 ||
    !/^\d{1,10}$/.test(propertyValue) ||
    Number(propertyValue) < 1 ||
    Number(propertyValue) > 1_000_000_000 ||
    !allowedSurveyTypes.has(surveyType) ||
    instructions.length > 2000 ||
    body.consent !== "on" ||
    (body.marketingConsent !== undefined && body.marketingConsent !== "on") ||
    (typeof body.website === "string" && body.website.trim() !== "")
  ) {
    return null;
  }

  return {
    firstName,
    lastName,
    email,
    phone,
    propertyAddress,
    propertyValue,
    surveyType,
    instructions,
    marketingConsent: body.marketingConsent === "on",
  };
}

export async function POST(request: Request) {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    return errorResponse("Please submit the enquiry form and try again.", 415);
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxRequestBytes) {
    return errorResponse("The submitted form is too large.", 413);
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  const candidateIp =
    request.headers.get("x-real-ip") ??
    (forwardedFor ? forwardedFor.split(",")[0].trim() : "");
  const ip = isIP(candidateIp) ? candidateIp : "unknown";

  if (!applyRateLimit(ip, Date.now())) {
    return errorResponse(
      "Too many enquiries have been sent from this connection. Please try again in a little while.",
      429,
    );
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > maxRequestBytes) {
      return errorResponse("The submitted form is too large.", 413);
    }
    payload = JSON.parse(body);
  } catch {
    return errorResponse("Please check the form and try again.", 400);
  }

  const enquiry = parseEnquiry(payload);
  if (!enquiry) {
    return errorResponse(
      "Some details are missing or need checking. Please review the form and try again.",
      400,
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  const sender = process.env.CONTACT_EMAIL_FROM;
  if (!apiKey || !sender) {
    return errorResponse(
      "Our enquiry service is temporarily unavailable. Please try again later.",
      503,
    );
  }

  const reference = randomUUID().slice(0, 8).toUpperCase();
  const formattedPropertyValue = new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(Number(enquiry.propertyValue));
  const message = [
    `New survey quote request (${reference})`,
    "",
    `Name: ${enquiry.firstName} ${enquiry.lastName}`,
    `Email: ${enquiry.email}`,
    `Phone: ${enquiry.phone}`,
    `Property address: ${enquiry.propertyAddress}`,
    `Property value: ${formattedPropertyValue}`,
    `Survey type: ${enquiry.surveyType}`,
    `Marketing emails: ${enquiry.marketingConsent ? "Yes" : "No"}`,
    "",
    "Special instructions:",
    enquiry.instructions || "None provided",
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: sender,
        to: [businessContact.email],
        reply_to: enquiry.email,
        subject: `Survey quote request — ${enquiry.surveyType} (${reference})`,
        text: message,
      }),
    });

    if (!response.ok) {
      console.error("Enquiry email provider returned a non-success status.", {
        status: response.status,
      });
      return errorResponse(
        "We couldn’t send your enquiry just now. Please try again shortly.",
        502,
      );
    }
  } catch (error) {
    console.error("Enquiry email delivery failed.", error);
    return errorResponse(
      "We couldn’t send your enquiry just now. Please try again shortly.",
      502,
    );
  }

  return NextResponse.json({
    message: "Your enquiry has been sent. We’ll be in touch as soon as we can.",
    reference,
  });
}
