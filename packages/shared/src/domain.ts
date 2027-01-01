/** Vocabulary shared by the API, the browser and the channel simulator. */

export const CHANNELS = ['whatsapp', 'sms', 'email', 'rcs'] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_LABEL: Record<Channel, string> = {
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  email: 'Email',
  rcs: 'RCS',
};

export const LIFECYCLES = ['active', 'cooling', 'dormant', 'prospect'] as const;
export type Lifecycle = (typeof LIFECYCLES)[number];
export const LIFECYCLE_LABEL: Record<Lifecycle, string> = {
  active: 'Active',
  cooling: 'Cooling',
  dormant: 'Dormant',
  prospect: 'No orders yet',
};

export const DEAL_STAGES = ['enquiry', 'styling', 'fitting', 'won', 'lost'] as const;
export type DealStage = (typeof DEAL_STAGES)[number];
export const DEAL_STAGE_LABEL: Record<DealStage, string> = {
  enquiry: 'Enquiry',
  styling: 'Styling',
  fitting: 'Fitting',
  won: 'Won',
  lost: 'Lost',
};

export const COMM_STATUSES = ['queued', 'sent', 'delivered', 'opened', 'clicked', 'failed'] as const;
export type CommStatus = (typeof COMM_STATUSES)[number];
export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'completed';

export const VIBES = ['Minimal', 'Bold', 'Seasonal', 'Luxe', 'Street', 'Resort'] as const;

export const CITIES = [
  'Mumbai', 'Delhi', 'Bengaluru', 'Chennai', 'Pune', 'Hyderabad', 'Kolkata', 'Ahmedabad',
] as const;

/** Where a generated result came from, so the UI never calls a template "AI". */
export type Source = 'ai' | 'rules';

export interface Shopper {
  customer_id: string;
  name: string;
  email: string;
  phone: string | null;
  city: string | null;
  tags: string[];
  opted_out: boolean;
  created_at: string;
  total_spend: number;
  total_orders: number;
  avg_order_value: number;
  last_order_at: string | null;
  days_since_last_order: number | null;
  lifecycle: Lifecycle;
}

export interface Archetype {
  archetype_name: string;
  symbol: string;
  description: string;
  messaging_tip: string;
}

export interface SilenceInsight {
  theory: string;
  break_through: string;
  draft_message: string;
}
