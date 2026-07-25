import type { OrderBookLevel } from './types';
import { finiteNumber } from './common';

export function orderBookLevel(level: number, price: unknown, volume: unknown, volumeScale = 1): OrderBookLevel {
  return {
    level,
    price: finiteNumber(price, 'price'),
    volume: finiteNumber(volume, 'volume') * volumeScale,
  };
}
