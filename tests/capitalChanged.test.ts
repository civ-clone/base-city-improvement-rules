import { High, Low } from '@civ-clone/core-rule/Priorities';
import {
  capitalDestroyedRules,
  capitalLostRules,
  whileCapturing,
} from '../lib/capitalChanged';
import Captured from '@civ-clone/core-city/Rules/Captured';
import City from '@civ-clone/core-city/City';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import CityImprovementRegistry from '@civ-clone/core-city-improvement/CityImprovementRegistry';
import Effect from '@civ-clone/core-rule/Effect';
import Engine from '@civ-clone/core-engine/Engine';
import Player from '@civ-clone/core-player/Player';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import createdRules from '../lib/created';
import { destroyedWithCityRule } from '../lib/city';
import { expect } from 'chai';
import { generateTile } from '@civ-clone/core-world/tests/lib/buildWorld';

class Capital extends CityImprovement {}

// Compared by id: a failing deep comparison of a `City` would walk its whole world.
const ids = (...objects: ({ id(): string } | null)[]): (string | null)[] =>
  objects.map((object) => object?.id() ?? null);

// civ-clone/web-renderer#460: `palace:changed (player, from, to)`, once for each change of a civilization's capital.
describe('lib/capitalChanged', (): void => {
  // A capital of `player`'s and another of their cities, with the rules that tell the changes registered as a ruleset
  //  would: a capture takes the capital `whileCapturing`; `razeFirst` destroys the city in its capture ahead of that
  //  rule, or after it.
  const setUp = async ({ razeFirst }: { razeFirst?: boolean } = {}) => {
    const ruleRegistry = new RuleRegistry(),
      cityImprovementRegistry = new CityImprovementRegistry(),
      engine = new Engine(),
      told: (string | null)[][] = [],
      player = new Player(ruleRegistry),
      cityOf = async (owner: Player): Promise<City> =>
        new City(owner, await generateTile(ruleRegistry), 'city', ruleRegistry);

    engine.on(
      'palace:changed',
      (who: Player, from: City | null, to: City | null): void => {
        told.push(ids(who, from, to));
      }
    );

    ruleRegistry.register(
      ...createdRules({ cityImprovementRegistry, engine }, { Capital }),
      ...capitalDestroyedRules(
        { cityImprovementRegistry, engine },
        { Capital }
      ),
      ...capitalLostRules({ cityImprovementRegistry, engine }, { Capital }),
      destroyedWithCityRule({ cityImprovementRegistry }),
      new Captured(
        new Effect((city: City): void =>
          whileCapturing(city, (): void =>
            cityImprovementRegistry
              .getByCity(city)
              .forEach((improvement) => improvement.destroy())
          )
        )
      )
    );

    if (razeFirst !== undefined) {
      ruleRegistry.register(
        new Captured(
          razeFirst ? new High() : new Low(),
          new Effect((city: City): void => city.destroy())
        )
      );
    }

    const capital = await cityOf(player),
      other = await cityOf(player);

    new Capital(capital, ruleRegistry);

    return {
      capital,
      cityImprovementRegistry,
      cityOf,
      other,
      player,
      ruleRegistry,
      told,
    };
  };

  it('is told when a first capital is built', async (): Promise<void> => {
    const { capital, player, told } = await setUp();

    expect(told).to.deep.equal([ids(player, null, capital)]);
  });

  it('is told once, from the old capital to the new, when a capital is built elsewhere', async (): Promise<void> => {
    const { capital, other, player, ruleRegistry, told } = await setUp();

    told.length = 0;
    new Capital(other, ruleRegistry);

    expect(told).to.deep.equal([ids(player, capital, other)]);
  });

  it('is told once when the capital is sold or sabotaged', async (): Promise<void> => {
    const { capital, cityImprovementRegistry, player, told } = await setUp(),
      [palace] = cityImprovementRegistry.getByType(Capital);

    told.length = 0;
    palace.destroy();
    palace.destroy();

    expect(told).to.deep.equal([ids(player, capital, null)]);
  });

  it('is told for the old owner, never the capturer, when the capital is captured', async (): Promise<void> => {
    const { capital, cityOf, player, ruleRegistry, told } = await setUp(),
      capturer = new Player(ruleRegistry);

    new Capital(await cityOf(capturer), ruleRegistry);
    told.length = 0;

    capital.capture(capturer);

    expect(told).to.deep.equal([ids(player, capital, null)]);
  });

  [true, false].forEach((razeFirst: boolean): void => {
    it(`is told once, for the old owner, when the capital is razed in its capture ${
      razeFirst ? 'before' : 'after'
    } its improvements are taken`, async (): Promise<void> => {
      const { capital, player, ruleRegistry, told } = await setUp({
        razeFirst,
      });

      told.length = 0;
      capital.capture(new Player(ruleRegistry));

      expect(capital.destroyed()).true;
      expect(told).to.deep.equal([ids(player, capital, null)]);
    });
  });

  it('is told when the capital is destroyed, by nobody', async (): Promise<void> => {
    const { capital, player, told } = await setUp();

    told.length = 0;
    capital.destroy();

    expect(told).to.deep.equal([ids(player, capital, null)]);
  });

  it('whileCapturing: a nested call leaves the city marked until the outermost returns', async (): Promise<void> => {
    const { capital, cityImprovementRegistry, told } = await setUp(),
      [palace] = cityImprovementRegistry.getByType(Capital);

    told.length = 0;

    whileCapturing(capital, (): void => {
      whileCapturing(capital, (): void => {});
      palace.destroy();
    });

    // Set aside for a `Lost` that, here, never comes: nothing is told.
    expect(told).to.deep.equal([]);
  });
});
