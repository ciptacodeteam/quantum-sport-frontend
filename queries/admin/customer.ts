import {
  getCustomerApi,
  getCustomerMembershipApi,
  getCustomersApi,
  searchCustomersApi
} from '@/api/admin/customer';
import type { Customer } from '@/types/model';
import { queryOptions } from '@tanstack/react-query';

export const adminCustomersQueryOptions = queryOptions({
  queryKey: ['admin', 'customers'],
  queryFn: getCustomersApi,
  select: (res) => res.data as Customer[]
});

export const adminCustomerQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ['admin', 'customers', id],
    queryFn: () => getCustomerApi(id),
    select: (res) => res.data as Customer
  });

export type CustomerMembershipResponse = {
  memberships?: import('@/hooks/useMembershipDiscount').ActiveMembership[];
  customer: string;
  activeMembership: {
    id: string;
    startDate: string;
    endDate: string;
    remainingSessions: number;
    remainingDuration: number;
    isExpired: boolean;
    isSuspended: boolean;
    membership: {
      id: string;
      name: string;
      price: number;
      sport?: 'PADEL' | 'TENNIS';
      type?: 'ALL_HOUR' | 'HAPPY_HOUR' | 'AFTER_HOUR';
    };
  } | null;
};

export const adminCustomerMembershipQueryOptions = (id: string, sport?: 'PADEL' | 'TENNIS') =>
  queryOptions({
    queryKey: ['admin', 'customers', id, 'membership', sport],
    queryFn: () => getCustomerMembershipApi(id, sport),
    select: (res) => res.data as CustomerMembershipResponse,
    enabled: !!id
  });

export type CustomerSearchResult = {
  isManagement?: boolean;
  managementCourtHourlyPrice?: number;
  managementCoachHourlyPrice?: number;
  managementExtraParticipantHourlyPrice?: number;
  managementPadelHappyHourlyPrice?: number;
  managementPadelPeakHourlyPrice?: number;
  managementTennisHappyHourlyPrice?: number;
  managementTennisPeakHourlyPrice?: number;
  managementValidFrom?: string | null;
  managementValidUntil?: string | null;
  id: string;
  name: string;
  email: string;
  phone: string;
  activeMembership: {
    id: string;
    startDate: string;
    endDate: string;
    remainingSessions: number;
    remainingDuration: number;
    isExpired: boolean;
    isSuspended: boolean;
    membership: {
      id: string;
      name: string;
      price: number;
      sport?: 'PADEL' | 'TENNIS';
      type?: 'ALL_HOUR' | 'HAPPY_HOUR' | 'AFTER_HOUR';
    };
  } | null;
};

export const adminCustomerSearchQueryOptions = (params: { q: string; limit?: string }) =>
  queryOptions({
    queryKey: ['admin', 'customers', 'search', params.q, params.limit],
    queryFn: () => searchCustomersApi(params),
    select: (res) => res.data as CustomerSearchResult[],
    enabled: params.q.length >= 2
  });
