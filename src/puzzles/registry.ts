import type { Family } from '../core/types';
import { magicSquare } from './magic-square';
import { motion } from './motion';
import { freefall } from './freefall';
import { seesaw } from './seesaw';
import { gears } from './gears';
import { projectile } from './projectile';
import { collision } from './collision';
import { rampRace } from './ramp-race';
import { pendulum } from './pendulum';
import { makeNumber } from './make-number';
import { liars } from './liars';
import { chance } from './chance';
import { dataRank } from './data-rank';
import { dataGrowth } from './data-growth';
import { dataCross } from './data-cross';
import { geoSize } from './geo-size';
import { geoLength } from './geo-length';
import { geoBorders } from './geo-borders';
import { illusion } from './illusion';
import { countShapes } from './count-shapes';
import { matchsticks } from './matchsticks';
import { space } from './space';
import { elements } from './elements';
import { moneyMath } from './money-math';
import { maze } from './maze';
import { cubeNet } from './cube-net';
import { spotDiff } from './spot-diff';
import { sequence } from './sequence';
import { mentalMath } from './mental-math';
import { timePuzzle } from './time-puzzle';
import { sortRace } from './sort-race';
import { galton } from './galton';
import { jugs } from './jugs';
import { chess } from './chess';
import { codebreak } from './codebreak';
import { unscramble } from './unscramble';
import { storyFamilies } from '../stories';

export const families: Record<string, Family<any>> = {
  [magicSquare.id]: magicSquare,
  [motion.id]: motion,
  [freefall.id]: freefall,
  [seesaw.id]: seesaw,
  [gears.id]: gears,
  [projectile.id]: projectile,
  [collision.id]: collision,
  [rampRace.id]: rampRace,
  [pendulum.id]: pendulum,
  [makeNumber.id]: makeNumber,
  [liars.id]: liars,
  [chance.id]: chance,
  [dataRank.id]: dataRank,
  [dataGrowth.id]: dataGrowth,
  [dataCross.id]: dataCross,
  [geoSize.id]: geoSize,
  [geoLength.id]: geoLength,
  [geoBorders.id]: geoBorders,
  [illusion.id]: illusion,
  [countShapes.id]: countShapes,
  [matchsticks.id]: matchsticks,
  [space.id]: space,
  [elements.id]: elements,
  [moneyMath.id]: moneyMath,
  [maze.id]: maze,
  [cubeNet.id]: cubeNet,
  [spotDiff.id]: spotDiff,
  [sequence.id]: sequence,
  [mentalMath.id]: mentalMath,
  [timePuzzle.id]: timePuzzle,
  [sortRace.id]: sortRace,
  [galton.id]: galton,
  [jugs.id]: jugs,
  [chess.id]: chess,
  [codebreak.id]: codebreak,
  [unscramble.id]: unscramble,
  ...Object.fromEntries(storyFamilies.map((f) => [f.id, f])),
};
