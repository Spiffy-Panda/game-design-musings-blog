/* core/sim/economy.js — credits and the berth bill.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 *
 * The whole economy is two numbers and a subtraction, and it is a separate file
 * because the SUBTRACTION is the design. Income is paid the instant a rock dies;
 * the bill is not settled until the berth. That gap is what makes eating a big
 * rock feel free at the time and expensive at the end, which is the entire
 * argument for having a currency in a game with no fail state.
 *
 * The break-even is measured, not chosen: 4.21 credits per plate is the point
 * where diverting and farming pay the same, taken as (credits given up by
 * diverting) / (plates saved by diverting) over paired 180 s runs. PLATE_PRICE
 * is 12, clearing it by ~2.9x. See tuning.js for the ceiling and why 26 broke it.
 */

import { PLATE_PRICE } from '../tuning.js';

/* Paid immediately, on the kill. */
export function award(S, value) {
  S.credits += value;
}

/* What the station will charge. Reads `platesLost`, which is cumulative and
 * UNCAPPED — a hull with all twelve plates gone keeps accruing, because that is
 * what stands in for a fail state. */
export const bill = (S) => S.platesLost * PLATE_PRICE;

/* What the transit is actually worth. At PLATE_PRICE 12 a careless run nets
 * about -180 and a careful one about +116, so the sign of this number is the
 * verdict on the run. */
export const net = (S) => S.credits - bill(S);
