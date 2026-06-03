const BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`${res.status} ${path}: ${err}`);
  }
  return res.json();
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

export interface TimeSlotBusy {
  slotStart: string;
  slotEnd: string;
  busyScore: number;
  busyLevel: string;
  appointmentCount: number;
  pendingOrderCount: number;
  berthOccupancyPct: number;
  recommendation: string;
}

export interface DriverAppointment {
  id: string;
  appointmentNo: string;
  ownerId?: string;
  inboundOrderId?: string;
  warehouseId: string;
  driverName: string;
  driverPhone: string;
  plateNumber: string;
  isHazmat: boolean;
  slotDate: string;
  slotStart: string;
  slotEnd: string;
  busyLevel?: string;
  busyScore?: string;
  status: string;
  poOrderNo?: string;
  deliveryNoteNo?: string;
  vehicleInspectionStatus?: string;
  geoEnteredAt?: string;
  gateApprovedAt?: string;
  feePaid: boolean;
  feeApproved: boolean;
  warehouse?: { code: string; name: string };
  inboundOrder?: { orderNo: string; status: string };
  vehiclePhotos?: VehiclePhoto[];
}

export interface VehiclePhoto {
  id: string;
  photoType: string;
  photoUrl: string;
  reviewStatus: string;
}

export const appointmentApi = {
  list: (params?: {
    warehouseId?: string;
    ownerId?: string;
    status?: string;
    plateNumber?: string;
    slotDate?: string;
  }) =>
    request<{ data: DriverAppointment[] }>(
      `/appointments${toQuery(params ?? {})}`,
    ),

  get: (id: string) =>
    request<{ data: DriverAppointment }>(`/appointments/${id}`),

  getTimeSlots: (warehouseId: string, date: string) =>
    request<{ data: TimeSlotBusy[] }>(
      `/appointments/time-slots${toQuery({ warehouseId, date })}`,
    ),

  create: (body: Record<string, unknown>) =>
    request<{ data: DriverAppointment; busy?: TimeSlotBusy }>(
      '/appointments',
      { method: 'POST', body: JSON.stringify(body) },
    ),

  reviewVehicle: (
    id: string,
    body: { status: string; reviewNote?: string },
  ) =>
    request<{ data: DriverAppointment }>(
      `/appointments/${id}/vehicle-review`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  approveGate: (id: string) =>
    request<{ data: DriverAppointment }>(
      `/appointments/${id}/gate-approve`,
      { method: 'POST', body: JSON.stringify({}) },
    ),

  approveFeeExit: (id: string) =>
    request<{ data: DriverAppointment }>(
      `/appointments/${id}/approve-fee-exit`,
      { method: 'POST', body: JSON.stringify({}) },
    ),

  confirmUnload: (id: string, feePaid?: boolean) =>
    request<{ data: DriverAppointment }>(
      `/appointments/${id}/confirm-unload`,
      { method: 'POST', body: JSON.stringify({ feePaid }) },
    ),

  cancel: (id: string) =>
    request<{ data: DriverAppointment }>(`/appointments/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  listGeoAlerts: (warehouseId?: string) =>
    request<{ data: DriverAppointment[] }>(
      `/appointments/geo-alerts${warehouseId ? `?warehouseId=${warehouseId}` : ''}`,
    ),

  matchPo: (body: {
    poOrderNo?: string;
    deliveryNoteNo?: string;
    ownerId?: string;
  }) =>
    request<{ data: Array<{ id: string; orderNo: string; purchaseOrderNo?: string }> }>(
      '/mini/appointments/match-po',
      { method: 'POST', body: JSON.stringify(body) },
    ),
};
