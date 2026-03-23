import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';

type BannerAdViewProps = {
  unitId: string;
};

export function BannerAdView({ unitId }: BannerAdViewProps) {
  return <BannerAd unitId={unitId} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />;
}
