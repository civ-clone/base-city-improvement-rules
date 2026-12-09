"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.capitalLostRules = exports.capitalDestroyedRules = exports.capitalOf = exports.replaceCapital = exports.whileCapturing = void 0;
const CityImprovementRegistry_1 = require("@civ-clone/core-city-improvement/CityImprovementRegistry");
const Engine_1 = require("@civ-clone/core-engine/Engine");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Destroyed_1 = require("@civ-clone/core-city-improvement/Rules/Destroyed");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Lost_1 = require("@civ-clone/core-city/Rules/Lost");
// The cities a capture is taking improvements from (`whileCapturing`).
const capturing = new WeakSet();
// The cities whose capital went with them, told by `capitalLostRules` once core-city says whose loss it was.
const lostWithCity = new WeakSet();
// The capitals a new one replaced, told by the new one's rule.
const replaced = new WeakSet();
/** Runs `destroy` with `city` marked as being captured, so a capital it destroys is told as its old owner's loss. */
const whileCapturing = (city, destroy) => {
    if (capturing.has(city)) {
        destroy();
        return;
    }
    capturing.add(city);
    try {
        destroy();
    }
    finally {
        capturing.delete(city);
    }
};
exports.whileCapturing = whileCapturing;
/** Marks `capital` as replaced by a new one, which tells the move itself: for `created`'s move-capital rule. */
const replaceCapital = (capital) => {
    replaced.add(capital);
    capital.destroy();
};
exports.replaceCapital = replaceCapital;
/** `player`'s capital: the city of their standing `Capital`, or `null`. */
const capitalOf = (player, Capital, cityImprovementRegistry = CityImprovementRegistry_1.instance) => {
    var _a, _b;
    return (_b = (_a = cityImprovementRegistry
        .getByType(Capital)
        .find((capital) => capital.city().player() === player && !capital.city().destroyed())) === null || _a === void 0 ? void 0 : _a.city()) !== null && _b !== void 0 ? _b : null;
};
exports.capitalOf = capitalOf;
const withId = (idPrefix, id) => idPrefix === undefined ? [] : [`${idPrefix}:${id}`];
/**
 * An improvement `Destroyed` rule: a `Capital` destroyed in a city that stays its player's (sold, sabotaged) tells the
 *  move. One whose city is destroyed or being captured is set aside for `capitalLostRules`, and one a new `Capital`
 *  replaced is told by that.
 */
const capitalDestroyedRules = ({ cityImprovementRegistry = CityImprovementRegistry_1.instance, engine = Engine_1.instance, }, { Capital, idPrefix }) => [
    new Destroyed_1.default(...withId(idPrefix, 'city-improvement/destroyed/palace-changed'), new Criterion_1.default((improvement) => improvement instanceof Capital && !replaced.has(improvement)), new Effect_1.default((capital) => {
        const city = capital.city();
        if (city.destroyed() || capturing.has(city)) {
            lostWithCity.add(city);
            return;
        }
        engine.emit('palace:changed', city.player(), city, (0, exports.capitalOf)(city.player(), Capital, cityImprovementRegistry));
    })),
];
exports.capitalDestroyedRules = capitalDestroyedRules;
/** A city `Lost` rule: a capital lost with its city, captured or destroyed, is told for its old owner. */
const capitalLostRules = ({ cityImprovementRegistry = CityImprovementRegistry_1.instance, engine = Engine_1.instance, }, { Capital, idPrefix }) => [
    new Lost_1.default(...withId(idPrefix, 'city/lost/palace-changed'), new Effect_1.default((city, player) => {
        if (!lostWithCity.delete(city)) {
            return;
        }
        engine.emit('palace:changed', player, city, (0, exports.capitalOf)(player, Capital, cityImprovementRegistry));
    })),
];
exports.capitalLostRules = capitalLostRules;
//# sourceMappingURL=capitalChanged.js.map