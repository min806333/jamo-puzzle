import { Platform } from 'react-native';
import * as RNIap from 'react-native-iap';

import { REMOVE_ADS_PRODUCT_ID } from '@/constants/billing';

function extractCode(error: unknown): string {
  const value = (error as { code?: string } | null)?.code;
  return typeof value === 'string' ? value : '';
}

function purchaseContainsRemoveAds(purchase: unknown): boolean {
  const productId = (purchase as { productId?: string } | null)?.productId;
  const productIds = (purchase as { productIds?: string[] } | null)?.productIds;
  if (productId === REMOVE_ADS_PRODUCT_ID) return true;
  return Array.isArray(productIds) && productIds.includes(REMOVE_ADS_PRODUCT_ID);
}

async function finishNonConsumableTransaction(purchase: unknown): Promise<void> {
  const api = RNIap as unknown as {
    finishTransaction?: (...args: unknown[]) => Promise<void>;
  };
  if (!api.finishTransaction) return;

  try {
    await api.finishTransaction({ purchase, isConsumable: false });
    return;
  } catch {
    // Fall back to older signatures.
  }

  try {
    await api.finishTransaction(purchase, false);
  } catch {
    // No-op to avoid blocking entitlement set.
  }
}

export function isPlayBillingSupported(): boolean {
  return Platform.OS === 'android';
}

export async function initPlayBillingConnection(): Promise<void> {
  const api = RNIap as unknown as {
    initConnection: () => Promise<boolean>;
    flushFailedPurchasesCachedAsPendingAndroid?: () => Promise<void>;
  };
  await api.initConnection();
  if (api.flushFailedPurchasesCachedAsPendingAndroid) {
    try {
      await api.flushFailedPurchasesCachedAsPendingAndroid();
    } catch {
      // Play cache flush can fail for benign reasons.
    }
  }
}

export async function endPlayBillingConnection(): Promise<void> {
  const api = RNIap as unknown as { endConnection?: () => Promise<void> | void };
  if (!api.endConnection) return;
  await api.endConnection();
}

export async function fetchRemoveAdsProduct(): Promise<{ productId: string; price?: string } | null> {
  const api = RNIap as unknown as {
    fetchProducts?: (params: { skus: string[]; type?: 'in-app' | 'subs' | 'all' }) => Promise<
      Array<{
        id?: string;
        productId?: string;
        displayPrice?: string;
        localizedPrice?: string;
        price?: string;
        productStatusAndroid?: string | null;
      }>
    >;
    getProducts?: (params: { skus: string[] } | string[]) => Promise<Array<{ productId: string; localizedPrice?: string; price?: string }>>;
  };
  let products: Array<{
    id?: string;
    productId?: string;
    displayPrice?: string;
    localizedPrice?: string;
    price?: string;
    productStatusAndroid?: string | null;
  }> = [];

  if (api.fetchProducts) {
    try {
      products = await api.fetchProducts({ skus: [REMOVE_ADS_PRODUCT_ID], type: 'in-app' });
    } catch (error) {
      if (__DEV__) {
        console.warn('[billing] fetchProducts failed:', error);
      }
    }
  }

  if (products.length === 0 && api.getProducts) {
    try {
      products = await api.getProducts({ skus: [REMOVE_ADS_PRODUCT_ID] });
    } catch {
      products = await api.getProducts([REMOVE_ADS_PRODUCT_ID]);
    }
  }

  const product = products.find((item) => (item.productId ?? item.id) === REMOVE_ADS_PRODUCT_ID);
  if (!product) return null;
  return {
    productId: product.productId ?? product.id ?? REMOVE_ADS_PRODUCT_ID,
    price: product.displayPrice ?? product.localizedPrice ?? product.price,
  };
}

export async function requestRemoveAdsPurchase(): Promise<void> {
  const api = RNIap as unknown as {
    requestPurchase?: (...args: unknown[]) => Promise<unknown>;
  };
  if (!api.requestPurchase) {
    throw new Error('Billing API is not available.');
  }

  try {
    await api.requestPurchase({
      type: 'in-app',
      request: {
        android: { skus: [REMOVE_ADS_PRODUCT_ID] },
      },
    });
    return;
  } catch (error) {
    if (__DEV__) {
      console.warn('[billing] requestPurchase(new android signature) failed:', error);
    }
  }

  try {
    await api.requestPurchase({
      type: 'in-app',
      request: {
        google: { skus: [REMOVE_ADS_PRODUCT_ID] },
      },
    });
    return;
  } catch (error) {
    if (__DEV__) {
      console.warn('[billing] requestPurchase(new google signature) failed:', error);
    }
  }

  try {
    await api.requestPurchase({
      sku: REMOVE_ADS_PRODUCT_ID,
      andDangerouslyFinishTransactionAutomaticallyIOS: false,
    });
    return;
  } catch {
    await api.requestPurchase({
      skus: [REMOVE_ADS_PRODUCT_ID],
      andDangerouslyFinishTransactionAutomaticallyIOS: false,
    });
  }
}

export async function restoreRemoveAdsPurchase(): Promise<boolean> {
  const api = RNIap as unknown as {
    getAvailablePurchases?: (params?: unknown) => Promise<unknown[]>;
  };
  if (!api.getAvailablePurchases) return false;

  const purchases = await api.getAvailablePurchases({});
  const matched = purchases.find(purchaseContainsRemoveAds);
  if (!matched) return false;

  await finishNonConsumableTransaction(matched);
  return true;
}

export async function waitForRemoveAdsEntitlement(timeoutMs = 15000): Promise<boolean> {
  const api = RNIap as unknown as {
    getAvailablePurchases?: (params?: unknown) => Promise<unknown[]>;
  };
  if (!api.getAvailablePurchases) return false;

  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const purchases = await api.getAvailablePurchases({});
    const matched = purchases.find(purchaseContainsRemoveAds);
    if (matched) {
      await finishNonConsumableTransaction(matched);
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 700));
  }

  return false;
}

export function isUserCancelledPurchase(error: unknown): boolean {
  const code = extractCode(error);
  return code === 'E_USER_CANCELLED' || code === 'user-cancelled';
}
