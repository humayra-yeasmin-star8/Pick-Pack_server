import { HttpError } from "./http.ts";

export interface DeliveryAddress {
  fullName: string;
  phone: string;
  addressLine: string;
  area: string;
  city: string;
  postalCode: string;
}

function readText(source: Record<string, unknown>, key: string, label: string, max: number, required = true): string {
  const raw = source[key] ?? "";
  const value = typeof raw === "string" ? raw.trim() : "";
  if (typeof raw !== "string" || (required && !value)) {
    throw new HttpError(400, "VALIDATION_ERROR", `${label} is required.`);
  }
  if (value.length > max) {
    throw new HttpError(400, "VALIDATION_ERROR", `${label} must be at most ${max} characters.`);
  }
  return value;
}

/** Accepts 01XXXXXXXXX and +8801XXXXXXXXX; stores the international form. */
export function readPhone(value: unknown): string {
  const digits = typeof value === "string" ? value.replace(/[\s-]/g, "") : "";
  const match = /^(?:\+?88)?(01[3-9]\d{8})$/.exec(digits);
  if (!match) {
    throw new HttpError(400, "VALIDATION_ERROR", "Enter a valid Bangladeshi phone number, like 01712345678.");
  }
  return `+88${match[1]}`;
}

/** Reads only known fields; required fields are a working choice until B-008. */
export function readDeliveryAddress(value: unknown): DeliveryAddress {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Delivery address is required.");
  }
  const source = value as Record<string, unknown>;
  return {
    fullName: readText(source, "fullName", "Full name", 100),
    phone: readPhone(source.phone),
    addressLine: readText(source, "addressLine", "Address", 200),
    area: readText(source, "area", "Area", 100),
    city: readText(source, "city", "City", 100),
    postalCode: readText(source, "postalCode", "Postal code", 10, false),
  };
}
