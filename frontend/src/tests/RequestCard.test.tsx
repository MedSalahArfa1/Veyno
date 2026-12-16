import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequestCard } from "@/components/requests/RequestCard";
import type { BloodRequest, User } from "@/lib/types";

const request: BloodRequest = {
  id: 7,
  requester_id: 1,
  requester_name: "Salma Ben Ali",
  blood_type_needed: "A+",
  compatible_types: ["A+", "A-", "O+", "O-"],
  urgency: "critical",
  governorate: "Tunis",
  city: "Bab Saadoun",
  hospital_name: "Charles Nicolle Hospital",
  description: "Patient needs blood",
  units_needed: 3,
  units_fulfilled: 1,
  status: "partially_fulfilled",
  is_verified: true,
  verified_by_name: "Hela Trabelsi",
  verified_at: new Date().toISOString(),
  created_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + 9 * 3600_000).toISOString(),
};

const donor = (overrides: Partial<User>): User => ({
  id: 2,
  email: "d@test.tn",
  username: "d",
  first_name: "Yassine",
  last_name: "Mansouri",
  full_name: "Yassine Mansouri",
  phone_number: "+216",
  role: "donor",
  governorate: "Tunis",
  city: "Tunis",
  latitude: null,
  longitude: null,
  blood_type: "O+",
  is_available: true,
  is_active: true,
  last_donation_date: null,
  eligibility_override: null,
  is_eligible: true,
  days_until_eligible: 0,
  next_eligible_date: null,
  created_at: new Date().toISOString(),
  latest_health_check_status: "approved",
  has_approved_health_check: true,
  ...overrides,
});

const renderCard = (user: User) =>
  render(
    <MemoryRouter>
      <RequestCard request={request} user={user} />
    </MemoryRouter>,
  );

describe("RequestCard", () => {
  it("shows urgency, verification and progress", () => {
    renderCard(donor({}));
    expect(screen.getByText("CRITICAL")).toBeInTheDocument();
    expect(screen.getByText("Verified by hospital")).toBeInTheDocument();
    expect(screen.getByText("1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "I can donate" })).toHaveAttribute("href", "/requests/7");
  });

  it("explains why an incompatible donor cannot donate", () => {
    renderCard(donor({ blood_type: "B+" }));
    expect(screen.queryByRole("link", { name: "I can donate" })).not.toBeInTheDocument();
    expect(screen.getByText(/not compatible with A\+/)).toBeInTheDocument();
  });

  it("asks for a health check first", () => {
    renderCard(donor({ has_approved_health_check: false }));
    expect(screen.getByText(/approved health check/)).toBeInTheDocument();
  });
});
