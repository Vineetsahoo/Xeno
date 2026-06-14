export type SegmentField = 'total_spend' | 'total_orders' | 'days_since_last_order' | 'city';

export type SegmentOp = 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'neq' | 'contains';

export interface SegmentCondition {
  field: SegmentField;
  op: SegmentOp;
  value: string | number;
}

export interface SegmentRules {
  match: 'all' | 'any';
  conditions: SegmentCondition[];
}

export type CommunicationStatus = 'queued' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'failed';

export interface ReceiptPayload {
  communicationId: string;
  event: CommunicationStatus;
  timestamp?: string;
  reason?: string;
}
