export const TUNISIAN_GOVERNORATES = [
  "Ariana",
  "Beja",
  "Ben Arous",
  "Bizerte",
  "Gabes",
  "Gafsa",
  "Jendouba",
  "Kairouan",
  "Kasserine",
  "Kebili",
  "Kef",
  "Mahdia",
  "Manouba",
  "Medenine",
  "Monastir",
  "Nabeul",
  "Sfax",
  "Sidi Bouzid",
  "Siliana",
  "Sousse",
  "Tataouine",
  "Tozeur",
  "Tunis",
  "Zaghouan",
] as const;
export type Governorate = (typeof TUNISIAN_GOVERNORATES)[number];

export const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

export const URGENCY_LEVELS = ["critical", "urgent", "standard"] as const;
export type Urgency = (typeof URGENCY_LEVELS)[number];

export const URGENCY_META: Record<Urgency, { label: string; hint: string; badge: string; tile: string; dot: string }> = {
  critical: {
    label: "Critical",
    hint: "Needed within hours",
    badge: "bg-critical-bg text-critical-fg",
    tile: "bg-critical-tile",
    dot: "bg-critical-tile",
  },
  urgent: {
    label: "Urgent",
    hint: "Needed within 1 to 3 days",
    badge: "bg-urgent-bg text-urgent-fg",
    tile: "bg-urgent-tile",
    dot: "bg-urgent-tile",
  },
  standard: {
    label: "Standard",
    hint: "Planned procedure",
    badge: "bg-standard-bg text-standard-fg",
    tile: "bg-standard-tile",
    dot: "bg-standard-tile",
  },
};

export const ROLE_LABELS = {
  donor: "Donor",
  recipient: "Recipient",
  hospital_admin: "Hospital admin",
} as const;

export const DONATION_INTERVAL_DAYS = 56;
