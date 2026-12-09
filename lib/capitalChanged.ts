import {
  CityImprovementRegistry,
  instance as cityImprovementRegistryInstance,
} from '@civ-clone/core-city-improvement/CityImprovementRegistry';
import {
  Engine,
  instance as engineInstance,
} from '@civ-clone/core-engine/Engine';
import City from '@civ-clone/core-city/City';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import Criterion from '@civ-clone/core-rule/Criterion';
import Destroyed from '@civ-clone/core-city-improvement/Rules/Destroyed';
import Effect from '@civ-clone/core-rule/Effect';
import Lost from '@civ-clone/core-city/Rules/Lost';
import Player from '@civ-clone/core-player/Player';

// A civilization's capital changes (civ-clone/web-renderer#460): `palace:changed (player, from, to)` on the engine, once
//  for each change, with the old and new capital cities (either may be `null`). Raised from three places, as only
//  those know whose capital it was:
//
//  - a `Capital` sold, sabotaged or otherwise destroyed in a city that stays its player's: `capitalDestroyedRules`;
//  - a `Capital` lost with its city, captured or destroyed: by then the city can be the capturer's, so its destruction
//    is set aside, and `capitalLostRules` tells it as core-city's `Lost` names the old owner. A capture's rules that
//    destroy improvements do so `whileCapturing`;
//  - a `Capital` built: `created`'s move-capital rule, from the old capital (or none) to the new, once.
//
//  Nothing here is saved: each set holds only what one engine call is part way through.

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

// The cities a capture is taking improvements from (`whileCapturing`).
const capturing: WeakSet<City> = new WeakSet();

// The cities whose capital went with them, told by `capitalLostRules` once core-city says whose loss it was.
const lostWithCity: WeakSet<City> = new WeakSet();

// The capitals a new one replaced, told by the new one's rule.
const replaced: WeakSet<CityImprovement> = new WeakSet();

/** Runs `destroy` with `city` marked as being captured, so a capital it destroys is told as its old owner's loss. */
export const whileCapturing = (city: City, destroy: () => void): void => {
  if (capturing.has(city)) {
    destroy();

    return;
  }

  capturing.add(city);

  try {
    destroy();
  } finally {
    capturing.delete(city);
  }
};

/** Marks `capital` as replaced by a new one, which tells the move itself: for `created`'s move-capital rule. */
export const replaceCapital = (capital: CityImprovement): void => {
  replaced.add(capital);
  capital.destroy();
};

/** `player`'s capital: the city of their standing `Capital`, or `null`. */
export const capitalOf = (
  player: Player,
  Capital: typeof CityImprovement,
  cityImprovementRegistry: CityImprovementRegistry = cityImprovementRegistryInstance
): City | null =>
  cityImprovementRegistry
    .getByType(Capital)
    .find(
      (capital: CityImprovement): boolean =>
        capital.city().player() === player && !capital.city().destroyed()
    )
    ?.city() ?? null;

const withId = (idPrefix: string | undefined, id: string): string[] =>
  idPrefix === undefined ? [] : [`${idPrefix}:${id}`];

/**
 * An improvement `Destroyed` rule: a `Capital` destroyed in a city that stays its player's (sold, sabotaged) tells the
 *  move. One whose city is destroyed or being captured is set aside for `capitalLostRules`, and one a new `Capital`
 *  replaced is told by that.
 */
export const capitalDestroyedRules = (
  {
    cityImprovementRegistry = cityImprovementRegistryInstance,
    engine = engineInstance,
  }: CapitalChangedDependencies,
  { Capital, idPrefix }: CapitalChangedOptions
): Destroyed[] => [
  new Destroyed(
    ...(withId(idPrefix, 'city-improvement/destroyed/palace-changed') as []),
    new Criterion(
      (improvement: CityImprovement): boolean =>
        improvement instanceof Capital && !replaced.has(improvement)
    ),
    new Effect((capital: CityImprovement): void => {
      const city = capital.city();

      if (city.destroyed() || capturing.has(city)) {
        lostWithCity.add(city);

        return;
      }

      engine.emit(
        'palace:changed',
        city.player(),
        city,
        capitalOf(city.player(), Capital, cityImprovementRegistry)
      );
    })
  ),
];

/** A city `Lost` rule: a capital lost with its city, captured or destroyed, is told for its old owner. */
export const capitalLostRules = (
  {
    cityImprovementRegistry = cityImprovementRegistryInstance,
    engine = engineInstance,
  }: CapitalChangedDependencies,
  { Capital, idPrefix }: CapitalChangedOptions
): Lost[] => [
  new Lost(
    ...(withId(idPrefix, 'city/lost/palace-changed') as []),
    new Effect((city: City, player: Player): void => {
      if (!lostWithCity.delete(city)) {
        return;
      }

      engine.emit(
        'palace:changed',
        player,
        city,
        capitalOf(player, Capital, cityImprovementRegistry)
      );
    })
  ),
];
