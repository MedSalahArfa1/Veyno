// TypeScript mirrors of the backend response schemas (backend/app/schemas).
import type { BloodType, Governorate, Urgency } from "./constants";

export type Role = "donor" | "recipient" | "hospital_admin";
export type RequestStatus = "open" | "partially_fulfilled" | "fulfilled" | "cancelled" | "expired";
export type DonationStatus = "pending" | "confirmed" | "donated" | "cancelled";
export type HealthCheckStatus = "pending" | "approved" | "rejected";
export type NotificationType =
  | "new_request"
  | "donor_responded"
  | "donor_confirmed"
  | "request_fulfilled"
  | "health_check_required"
  | "health_check_reviewed"
  | "eligibility_restored"
  | "request_verified";

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface User {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  phone_number: string;
  role: Role;
  governorate: Governorate;
  city: string;
  latitude: string | null;
  longitude: string | null;
  blood_type: BloodType | null;
  is_available: boolean;
  is_active: boolean;
  last_donation_date: string | null;
  eligibility_override: boolean | null;
  is_eligible: boolean;
  days_until_eligible: number;
  next_eligible_date: string | null;
  created_at: string;
  latest_health_check_status: HealthCheckStatus | null;
  has_approved_health_check: boolean;
}

export interface BloodRequest {
  id: number;
  requester_id: number;
  requester_name: string;
  blood_type_needed: BloodType;
  compatible_types: BloodType[];
  urgency: Urgency;
  governorate: Governorate;
  city: string;
  hospital_name: string;
  description: string;
  units_needed: number;
  units_fulfilled: number;
  status: RequestStatus;
  is_verified: boolean;
  verified_by_name: string | null;
  verified_at: string | null;
  created_at: string;
  expires_at: string;
}

export interface ResponseSummary {
  id: number;
  donor_id: number;
  donor_name: string;
  donor_blood_type: BloodType | null;
  donor_phone: string | null;
  status: DonationStatus;
  created_at: string;
  confirmed_at: string | null;
  donated_at: string | null;
}

export interface BloodRequestDetail extends BloodRequest {
  is_owner: boolean;
  can_respond: boolean;
  cannot_respond_reason: string | null;
  my_response: ResponseSummary | null;
  responses: ResponseSummary[] | null;
}

export interface RequestBrief {
  id: number;
  blood_type_needed: BloodType;
  urgency: Urgency;
  hospital_name: string;
  governorate: Governorate;
  city: string;
  status: RequestStatus;
  is_verified: boolean;
  expires_at: string;
}

export interface Donation {
  id: number;
  donor_id: number;
  blood_request_id: number;
  status: DonationStatus;
  created_at: string;
  confirmed_at: string | null;
  donated_at: string | null;
  request: RequestBrief;
}

export interface HealthCheck {
  id: number;
  donor_id: number;
  donor_name: string;
  donor_blood_type: BloodType | null;
  submitted_at: string;
  had_recent_illness: boolean;
  recent_travel: boolean;
  travel_destination: string | null;
  on_medication: boolean;
  medication_details: string | null;
  recent_tattoo_or_piercing: boolean;
  alcohol_last_24h: boolean;
  status: HealthCheckStatus;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  notes: string | null;
}

export interface AppNotification {
  id: number;
  recipient_id: number;
  type: NotificationType;
  title: string;
  message: string;
  blood_request_id: number | null;
  is_read: boolean;
  created_at: string;
}

export interface GovernorateStats {
  governorate: Governorate;
  donors: number;
  available_donors: number;
  open_requests: number;
  verified_open_requests: number;
  completed_donations: number;
}

export interface Stats {
  totals: {
    donors: number;
    available_donors: number;
    recipients: number;
    open_requests: number;
    verified_open_requests: number;
    unverified_open_requests: number;
    completed_donations: number;
    pending_health_checks: number;
  };
  by_governorate: GovernorateStats[];
}

export interface LoginResponse {
  access: string;
  user: User;
}

export type DonationAction = "confirm" | "mark_donated" | "cancel";
