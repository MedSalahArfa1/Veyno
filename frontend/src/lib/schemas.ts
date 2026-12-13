import { z } from "zod";
import { BLOOD_TYPES, TUNISIAN_GOVERNORATES, URGENCY_LEVELS } from "./constants";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    role: z.enum(["donor", "recipient"]),
    first_name: z.string().trim().min(1, "First name is required"),
    last_name: z.string().trim().min(1, "Last name is required"),
    email: z.string().trim().email("Enter a valid email address"),
    username: z
      .string()
      .trim()
      .min(3, "At least 3 characters")
      .regex(/^[A-Za-z0-9_.-]+$/, "Letters, numbers, dots, dashes and underscores only"),
    phone_number: z.string().trim().min(6, "Enter a phone number"),
    governorate: z.enum(TUNISIAN_GOVERNORATES, { errorMap: () => ({ message: "Choose a governorate" }) }),
    city: z.string().trim().min(1, "City is required"),
    blood_type: z.enum(BLOOD_TYPES).nullable(),
    password: z.string().min(8, "At least 8 characters"),
    confirm_password: z.string(),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  })
  .refine((v) => v.role !== "donor" || v.blood_type !== null, {
    message: "Choose your blood type",
    path: ["blood_type"],
  });
export type RegisterValues = z.infer<typeof registerSchema>;

export const requestSchema = z
  .object({
    blood_type_needed: z.enum(BLOOD_TYPES),
    urgency: z.enum(URGENCY_LEVELS),
    hospital_name: z.string().trim().min(2, "Hospital name is required"),
    governorate: z.enum(TUNISIAN_GOVERNORATES),
    city: z.string().trim().min(1, "City is required"),
    units_needed: z.coerce.number().int("Whole units only").min(1, "At least 1 unit").max(50, "At most 50 units"),
    expires_at: z.string().min(1, "Choose a date and time"),
    description: z.string().trim().min(10, "Describe the request in at least 10 characters").max(2000),
  })
  .refine((v) => new Date(v.expires_at).getTime() > Date.now() + 5 * 60 * 1000, {
    message: "Must be in the future",
    path: ["expires_at"],
  });
export type RequestValues = z.infer<typeof requestSchema>;

export const healthCheckSchema = z
  .object({
    had_recent_illness: z.boolean(),
    recent_travel: z.boolean(),
    travel_destination: z.string().trim().max(255).optional(),
    on_medication: z.boolean(),
    medication_details: z.string().trim().max(255).optional(),
    recent_tattoo_or_piercing: z.boolean(),
    alcohol_last_24h: z.boolean(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((v) => !v.recent_travel || !!v.travel_destination, {
    message: "Tell us where you travelled and when you came back",
    path: ["travel_destination"],
  })
  .refine((v) => !v.on_medication || !!v.medication_details, {
    message: "Tell us the medication name and dosage",
    path: ["medication_details"],
  });
export type HealthCheckValues = z.infer<typeof healthCheckSchema>;

export const profileSchema = z.object({
  phone_number: z.string().trim().min(6, "Enter a phone number"),
  governorate: z.enum(TUNISIAN_GOVERNORATES),
  city: z.string().trim().min(1, "City is required"),
});
export type ProfileValues = z.infer<typeof profileSchema>;
