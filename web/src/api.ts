const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? res.statusText);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface SegmentCondition {
  field: string;
  op: string;
  value: string | number;
}

export interface SegmentRules {
  match: 'all' | 'any';
  conditions: SegmentCondition[];
}

export const api = {
  getCustomers: () => request<any[]>('/customers'),

  getSegments: () => request<any[]>('/segments'),
  createSegment: (body: { name: string; rules: SegmentRules }) =>
    request('/segments', { method: 'POST', body: JSON.stringify(body) }),
  previewSegment: (rules: SegmentRules) =>
    request<{ count: number; customers: any[] }>('/segments/preview', {
      method: 'POST',
      body: JSON.stringify({ rules }),
    }),
  nlToSegment: (prompt: string) =>
    request<{ rules: SegmentRules; count: number; customers: any[] }>('/segments/nl', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    }),

  getCampaigns: () => request<any[]>('/campaigns'),
  getCampaign: (id: string) => request<any>(`/campaigns/${id}`),
  createCampaign: (body: { name: string; segmentId: string; channel: string; messageTemplate: string }) =>
    request<any>('/campaigns', { method: 'POST', body: JSON.stringify(body) }),
  generateCopy: (goal: string, channel: string) =>
    request<{ message: string }>('/campaigns/generate-copy', {
      method: 'POST',
      body: JSON.stringify({ goal, channel }),
    }),
  sendCampaign: (id: string) => request<any>(`/campaigns/${id}/send`, { method: 'POST' }),
  getCampaignStats: (id: string) => request<any>(`/campaigns/${id}/stats`),
  getCampaignCommunications: (id: string) => request<any[]>(`/campaigns/${id}/communications`),
};
