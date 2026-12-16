import type { BloodType } from "./constants";

/** Mirror of backend/app/services/compatibility.py: donor types a patient of each type can receive. */
export const COMPATIBLE_DONORS: Record<BloodType, BloodType[]> = {
  "A+": ["A+", "A-", "O+", "O-"],
  "A-": ["A-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  "AB-": ["A-", "B-", "AB-", "O-"],
  "O+": ["O+", "O-"],
  "O-": ["O-"],
};

export function compatibleDonorTypes(needed: BloodType): BloodType[] {
  return COMPATIBLE_DONORS[needed];
}

export function canDonateTo(donor: BloodType | null | undefined, needed: BloodType): boolean {
  return donor != null && COMPATIBLE_DONORS[needed].includes(donor);
}

export function recipientsForDonor(donor: BloodType): BloodType[] {
  return (Object.keys(COMPATIBLE_DONORS) as BloodType[]).filter((needed) =>
    COMPATIBLE_DONORS[needed].includes(donor),
  );
}
