import { CityImprovementRegistry } from '@civ-clone/core-city-improvement/CityImprovementRegistry';
import { Engine } from '@civ-clone/core-engine/Engine';
import City from '@civ-clone/core-city/City';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import Destroyed from '@civ-clone/core-city-improvement/Rules/Destroyed';
import Lost from '@civ-clone/core-city/Rules/Lost';
import Player from '@civ-clone/core-player/Player';
export interface CapitalChangedDependencies {
  cityImprovementRegistry?: CityImprovementRegistry;
  engine?: Engine;
}
export interface CapitalChangedOptions {
  /** The capital improvement. */
  Capital: typeof CityImprovement;
  /** Prefixed to each rule's id; without one the rules are id-less. */
  idPrefix?: string;
}
/** Runs `destroy` with `city` marked as being captured, so a capital it destroys is told as its old owner's loss. */
export declare const whileCapturing: (city: City, destroy: () => void) => void;
/** Marks `capital` as replaced by a new one, which tells the move itself: for `created`'s move-capital rule. */
export declare const replaceCapital: (capital: CityImprovement) => void;
/** `player`'s capital: the city of their standing `Capital`, or `null`. */
export declare const capitalOf: (
  player: Player,
  Capital: typeof CityImprovement,
  cityImprovementRegistry?: CityImprovementRegistry
) => City | null;
/**
 * An improvement `Destroyed` rule: a `Capital` destroyed in a city that stays its player's (sold, sabotaged) tells the
 *  move. One whose city is destroyed or being captured is set aside for `capitalLostRules`, and one a new `Capital`
 *  replaced is told by that.
 */
export declare const capitalDestroyedRules: (
  { cityImprovementRegistry, engine }: CapitalChangedDependencies,
  { Capital, idPrefix }: CapitalChangedOptions
) => Destroyed[];
/** A city `Lost` rule: a capital lost with its city, captured or destroyed, is told for its old owner. */
export declare const capitalLostRules: (
  { cityImprovementRegistry, engine }: CapitalChangedDependencies,
  { Capital, idPrefix }: CapitalChangedOptions
) => Lost[];
