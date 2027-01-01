// Shared shipment lifecycle state machine and overdue ETA utilities.
import { GateError } from './gate-database';
import type { OverdueEvaluation } from '../types/backend';
import type { ShipmentStatus } from '../types/gate';

export const VALID_SHIPMENT_TRANSITIONS: Record<ShipmentStatus, readonly ShipmentStatus[]> = {
  'awaiting-exit': ['in-transit', 'voided'],
  'in-transit': ['arrived', 'received', 'flagged'],
  arrived: ['received', 'flagged'],
  flagged: ['received'],
  received: [],
  voided: [],
};

export function canTransitionShipment(from: ShipmentStatus, to: ShipmentStatus): boolean {
  return VALID_SHIPMENT_TRANSITIONS[from].includes(to);
}

export function assertValidShipmentTransition(
  from: ShipmentStatus,
  to: ShipmentStatus,
  transferId?: string,
): void {
  if (!canTransitionShipment(from, to)) {
    const label = transferId ? ` for ${transferId}` : '';
    throw new GateError(
      `Invalid shipment transition${label}: cannot move from "${from}" to "${to}".`,
      409,
    );
  }
}

export function computeExpectedArrival(departedAtIso: string, defaultTransitMinutes: number): string {
  const baseMs = Date.parse(departedAtIso);
  if (!Number.isFinite(baseMs)) {
    throw new GateError('Invalid departure timestamp for ETA calculation.', 400);
  }
  const safeMinutes = Math.max(15, Math.min(24 * 60, Math.round(defaultTransitMinutes)));
  return new Date(baseMs + safeMinutes * 60 * 1000).toISOString();
}

export function evaluateShipmentOverdue(
  input: { status: ShipmentStatus; expectedArrivalAt?: string | null },
  now: Date = new Date(),
): OverdueEvaluation {
  const expectedArrivalAt = input.expectedArrivalAt ?? null;
  if (input.status !== 'in-transit' || !expectedArrivalAt) {
    return { isOverdue: false, overdueMinutes: 0, expectedArrivalAt };
  }
  const etaMs = Date.parse(expectedArrivalAt);
  if (!Number.isFinite(etaMs)) {
    return { isOverdue: false, overdueMinutes: 0, expectedArrivalAt };
  }
  const diffMinutes = Math.floor((now.getTime() - etaMs) / 60000);
  if (diffMinutes <= 0) {
    return { isOverdue: false, overdueMinutes: 0, expectedArrivalAt };
  }
  return {
    isOverdue: true,
    overdueMinutes: diffMinutes,
    expectedArrivalAt,
  };
}
