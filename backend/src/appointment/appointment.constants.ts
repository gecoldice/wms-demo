export const AppointmentStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  VEHICLE_CHECK: 'VEHICLE_CHECK',
  PENDING_REVIEW: 'PENDING_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CHECKED_IN: 'CHECKED_IN',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;

export const BusyLevel = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
} as const;

export const VehicleInspectionStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;

export const VehiclePhotoType = {
  EXTERIOR: 'EXTERIOR',
  TIRE: 'TIRE',
  SAFETY: 'SAFETY',
  OTHER: 'OTHER',
} as const;

/** Default time slots per day (2-hour windows) */
export const DEFAULT_TIME_SLOTS = [
  { start: '08:00', end: '10:00' },
  { start: '10:00', end: '12:00' },
  { start: '13:00', end: '15:00' },
  { start: '15:00', end: '17:00' },
  { start: '17:00', end: '19:00' },
];

/** Geo-fence radius in meters */
export const GEO_FENCE_RADIUS_M = 50;
