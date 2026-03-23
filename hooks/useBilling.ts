import { useBillingContext } from '@/providers/billing-provider';

export function useBilling() {
  return useBillingContext();
}
