import { adminApi } from '@/lib/adminApi';
export type InHousePlan = {
  id: string;
  staffId: string;
  name: string;
  hours: number;
  hourlyPrice: number;
  courtHourlyShare: number;
  extraParticipantHourlyPrice: number;
  isActive: boolean;
  staff: { id: string; name: string; isActive: boolean; coachType: string | null };
};
export type InHouseWallet = {
  id: string;
  userId: string;
  staffId: string;
  packageName: string;
  totalMinutes: number;
  remainingMinutes: number;
  deletedAt?: string | null;
  _count: { usages: number }; // Pemakaian aktif; riwayat yang sudah dikembalikan tidak dihitung.
  hourlyPrice: number;
  courtHourlyShare: number;
  extraParticipantHourlyPrice: number;
  user: { id: string; name: string; phone: string };
  staff: { id: string; name: string; coachType: string | null; isActive: boolean };
  invoice: { id: string; number: string; total: number; status: string } | null;
};
export type InHouseUsage = {
  id: string;
  minutes: number;
  participants: number;
  courtAmount: number;
  coachAmount: number;
  extraAmount: number;
  restoredAt: string | null;
  startAt: string;
  endAt: string;
  wallet: { packageName: string; staff: { name: string }; user: { name: string } };
  bookingCoach: { booking: { invoice: { id: string; number: string } | null } };
};
export type InHouseChoice = (
  | { walletId: string; planId?: never; staffId?: never }
  | { planId: string; walletId?: never; staffId?: never }
  | {
      staffId: string;
      walletId?: never;
      planId?: never;
    }
) & {
  hourlyPrice?: number;
  additionalHourPrice?: number | null;
  courtSlotId: string;
  coachSlotId: string;
  participants: number;
};
export const inHouseApi = {
  plans: async () => (await adminApi.get('/inhouse-coaching/plans')).data.data as InHousePlan[],
  savePlan: async (id: string | undefined, input: Omit<InHousePlan, 'id' | 'staff'>) =>
    (
      await (id
        ? adminApi.put(`/inhouse-coaching/plans/${id}`, input)
        : adminApi.post('/inhouse-coaching/plans', input))
    ).data.data,
  wallets: async (userId?: string, availableOnly = false) =>
    (
      await adminApi.get('/inhouse-coaching/wallets', {
        params: { userId, availableOnly: availableOnly ? 'true' : undefined }
      })
    ).data.data as InHouseWallet[],
  cancelWallet: async (id: string) =>
    (await adminApi.post(`/inhouse-coaching/wallets/${id}/cancel`)).data.data,
  sell: async (
    input: {
      packageId: string;
      paymentMethodId: string;
      requestId: string;
    } & (
      | { userId: string; name?: never; phone?: never }
      | { name: string; phone: string; userId?: never }
    )
  ) => (await adminApi.post('/inhouse-coaching/sales', input)).data.data,
  usage: async (userId?: string) =>
    (await adminApi.get('/inhouse-coaching/usage', { params: { userId } })).data
      .data as InHouseUsage[]
};
