import Constants from 'expo-constants';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  endPlayBillingConnection,
  fetchRemoveAdsProduct,
  initPlayBillingConnection,
  isPlayBillingSupported,
  isUserCancelledPurchase,
  requestRemoveAdsPurchase,
  restoreRemoveAdsPurchase,
  waitForRemoveAdsEntitlement,
} from '@/lib/billing/playBilling';
import { loadRemoveAdsState, saveRemoveAdsState } from '@/lib/billing/storage';

type BillingContextValue = {
  ready: boolean;
  removeAds: boolean;
  purchaseLoading: boolean;
  productsLoading: boolean;
  removeAdsPriceLabel: string;
  purchaseRemoveAds: () => Promise<void>;
  restorePurchases: () => Promise<void>;
  refreshProducts: () => Promise<void>;
};

const BillingContext = createContext<BillingContextValue | null>(null);

function isExpoGoRuntime(): boolean {
  return Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient';
}

export function BillingProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [removeAds, setRemoveAds] = useState(false);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);
  const [removeAdsPriceLabel, setRemoveAdsPriceLabel] = useState('₩1,200');
  const connectedRef = useRef(false);

  const billingEnabled = isPlayBillingSupported() && !isExpoGoRuntime();

  const applyRemoveAds = async (enabled: boolean) => {
    setRemoveAds(enabled);
    await saveRemoveAdsState(enabled);
  };

  const restorePurchases = async () => {
    if (!billingEnabled) return;

    const restored = await restoreRemoveAdsPurchase();
    if (restored) {
      await applyRemoveAds(true);
    }
  };

  const refreshProducts = async () => {
    if (!billingEnabled) return;
    setProductsLoading(true);
    try {
      const product = await fetchRemoveAdsProduct();
      if (product?.price) {
        setRemoveAdsPriceLabel(product.price);
      }
    } catch (error) {
      if (__DEV__) {
        console.warn('[billing] refreshProducts failed:', error);
      }
    } finally {
      setProductsLoading(false);
    }
  };

  const purchaseRemoveAds = async () => {
    if (removeAds) {
      throw new Error('이미 광고 제거가 적용되어 있습니다.');
    }

    if (!billingEnabled) {
      if (__DEV__) {
        await applyRemoveAds(true);
        return;
      }
      throw new Error('현재 환경에서는 결제를 사용할 수 없습니다.');
    }

    setPurchaseLoading(true);
    try {
      const product = await fetchRemoveAdsProduct();
      if (!product) {
        throw new Error('상품 정보를 불러오지 못했습니다. 내부 테스트 빌드/테스터 계정을 확인해 주세요.');
      }

      await requestRemoveAdsPurchase();
      const purchased = await waitForRemoveAdsEntitlement();
      if (!purchased) {
        throw new Error('결제를 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      }

      await applyRemoveAds(true);
    } catch (error) {
      if (__DEV__) {
        console.warn('[billing] purchaseRemoveAds failed:', error);
      }
      if (isUserCancelledPurchase(error)) {
        throw new Error('결제가 취소되었습니다.');
      }
      throw error;
    } finally {
      setPurchaseLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const boot = async () => {
      const stored = await loadRemoveAdsState();
      if (!mounted) return;
      setRemoveAds(stored);

      if (!billingEnabled) {
        setReady(true);
        return;
      }

      try {
        await initPlayBillingConnection();
        connectedRef.current = true;
        await refreshProducts();
        await restorePurchases();
      } catch (error) {
        if (__DEV__) {
          console.warn('[billing] provider boot failed:', error);
        }
      } finally {
        if (mounted) setReady(true);
      }
    };

    void boot();

    return () => {
      mounted = false;
      if (connectedRef.current) {
        connectedRef.current = false;
        void endPlayBillingConnection();
      }
    };
  }, [billingEnabled]);

  const value = useMemo<BillingContextValue>(
    () => ({
      ready,
      removeAds,
      purchaseLoading,
      productsLoading,
      removeAdsPriceLabel,
      purchaseRemoveAds,
      restorePurchases,
      refreshProducts,
    }),
    [ready, removeAds, purchaseLoading, productsLoading, removeAdsPriceLabel]
  );

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}

export function useBillingContext(): BillingContextValue {
  const context = useContext(BillingContext);
  if (!context) {
    throw new Error('useBillingContext must be used within BillingProvider');
  }
  return context;
}
