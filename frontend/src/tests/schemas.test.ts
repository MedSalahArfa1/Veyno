import { describe, expect, it } from "vitest";
import { healthCheckSchema, registerSchema, requestSchema } from "@/lib/schemas";

const baseRegister = {
  role: "donor" as const,
  first_name: "Amira",
  last_name: "Sassi",
  email: "amira@example.tn",
  username: "amira",
  phone_number: "+21620111222",
  governorate: "Ariana" as const,
  city: "Ennasr",
  blood_type: "B+" as const,
  password: "Secret123!",
  confirm_password: "Secret123!",
};

describe("registerSchema", () => {
  it("accepts a valid donor", () => {
    expect(registerSchema.safeParse(baseRegister).success).toBe(true);
  });
  it("requires a blood type for donors only", () => {
    expect(registerSchema.safeParse({ ...baseRegister, blood_type: null }).success).toBe(false);
    expect(registerSchema.safeParse({ ...baseRegister, role: "recipient", blood_type: null }).success).toBe(true);
  });
  it("requires matching passwords", () => {
    const result = registerSchema.safeParse({ ...baseRegister, confirm_password: "other" });
    expect(result.success).toBe(false);
  });
});

describe("healthCheckSchema", () => {
  const form = {
    had_recent_illness: false,
    recent_travel: false,
    on_medication: false,
    recent_tattoo_or_piercing: false,
    alcohol_last_24h: false,
  };
  it("requires the travel destination when the donor travelled", () => {
    expect(healthCheckSchema.safeParse({ ...form, recent_travel: true }).success).toBe(false);
    expect(healthCheckSchema.safeParse({ ...form, recent_travel: true, travel_destination: "France" }).success).toBe(true);
  });
  it("requires medication details when the donor takes medication", () => {
    expect(healthCheckSchema.safeParse({ ...form, on_medication: true }).success).toBe(false);
  });
});

describe("requestSchema", () => {
  const request = {
    blood_type_needed: "A+",
    urgency: "critical",
    hospital_name: "La Rabta Hospital",
    governorate: "Tunis",
    city: "Tunis",
    units_needed: "2",
    description: "Patient needs blood after surgery.",
  };
  it("rejects an expiry in the past", () => {
    const past = new Date(Date.now() - 3600_000).toISOString();
    expect(requestSchema.safeParse({ ...request, expires_at: past }).success).toBe(false);
  });
  it("accepts a future expiry and coerces units", () => {
    const future = new Date(Date.now() + 48 * 3600_000).toISOString();
    const result = requestSchema.safeParse({ ...request, expires_at: future });
    expect(result.success && result.data.units_needed).toBe(2);
  });
});
