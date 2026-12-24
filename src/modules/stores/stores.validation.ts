export interface StoreRegistrationInput {
  name: string;
  description: string;
  phone: string;
  email?: string;
  address: { addressLine: string; area: string; city: string };
}

export type StoreValidationResult =
  | { ok: true; value: StoreRegistrationInput }
  | { ok: false; message: string };

function readText(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === "string" ? value.trim() : "";
}

function fail(message: string): StoreValidationResult {
  return { ok: false, message };
}

/** Reads only known fields, so callers cannot set status, owner or approval. */
export function validateStoreRegistration(
  body: Record<string, unknown>,
): StoreValidationResult {
  const name = readText(body, "storeName");
  const description = readText(body, "description");
  const phone = readText(body, "phone");
  const email = readText(body, "email");
  const rawAddress =
    body.address && typeof body.address === "object"
      ? (body.address as Record<string, unknown>)
      : {};
  const address = {
    addressLine: readText(rawAddress, "addressLine"),
    area: readText(rawAddress, "area"),
    city: readText(rawAddress, "city"),
  };

  if (name.length < 2 || name.length > 100) {
    return fail("storeName must be between 2 and 100 characters.");
  }
  if (description.length > 1000) {
    return fail("description must be at most 1000 characters.");
  }
  if (!/^\+?[\d\s-]{7,20}$/.test(phone)) {
    return fail("phone must be a valid phone number.");
  }
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return fail("email must be a valid email address.");
  }
  if (!address.addressLine || !address.city) {
    return fail("address.addressLine and address.city are required.");
  }
  if (Object.values(address).some((part) => part.length > 200)) {
    return fail("address fields must be at most 200 characters.");
  }

  return {
    ok: true,
    value: { name, description, phone, address, ...(email ? { email } : {}) },
  };
}
