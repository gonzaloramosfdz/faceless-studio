import type React from 'react';
import type { Puzzle, Timeline } from '../core/types';
import { MagicSquareBoard } from '../puzzles/magic-square/Board';
import { MotionBoard } from '../puzzles/motion/Board';
import { FreefallBoard } from '../puzzles/freefall/Board';
import { SeesawBoard } from '../puzzles/seesaw/Board';
import { GearsBoard } from '../puzzles/gears/Board';
import { ProjectileBoard } from '../puzzles/projectile/Board';
import { CollisionBoard } from '../puzzles/collision/Board';
import { RampRaceBoard } from '../puzzles/ramp-race/Board';
import { PendulumBoard } from '../puzzles/pendulum/Board';
import { MakeNumberBoard } from '../puzzles/make-number/Board';
import { LiarsBoard } from '../puzzles/liars/Board';
import { ChanceBoard } from '../puzzles/chance/Board';
import { DataRankBoard } from '../puzzles/data-rank/Board';
import { DataGrowthBoard } from '../puzzles/data-growth/Board';
import { DataCrossBoard } from '../puzzles/data-cross/Board';
import { GeoSizeBoard } from '../puzzles/geo-size/Board';
import { GeoLengthBoard } from '../puzzles/geo-length/Board';
import { GeoBordersBoard } from '../puzzles/geo-borders/Board';
import { IllusionBoard } from '../puzzles/illusion/Board';
import { CountShapesBoard } from '../puzzles/count-shapes/Board';
import { MatchsticksBoard } from '../puzzles/matchsticks/Board';
import { SpaceBoard } from '../puzzles/space/Board';
import { ElementsBoard } from '../puzzles/elements/Board';
import { MoneyBoard } from '../puzzles/money-math/Board';
import { MazeBoard } from '../puzzles/maze/Board';
import { CubeNetBoard } from '../puzzles/cube-net/Board';
import { SpotDiffBoard } from '../puzzles/spot-diff/Board';
import { SequenceBoard } from '../puzzles/sequence/Board';
import { MentalMathBoard } from '../puzzles/mental-math/Board';
import { TimePuzzleBoard } from '../puzzles/time-puzzle/Board';
import { SortRaceBoard } from '../puzzles/sort-race/Board';
import { GaltonBoard } from '../puzzles/galton/Board';
import { JugsBoard } from '../puzzles/jugs/Board';
import { ChessBoard } from '../puzzles/chess/Board';
import { CodebreakBoard } from '../puzzles/codebreak/Board';
import { UnscrambleBoard } from '../puzzles/unscramble/Board';

export type BoardProps = { puzzle: Puzzle<any>; timeline: Timeline; size: number };

/** One board component per puzzle family. */
export const boards: Record<string, React.FC<BoardProps>> = {
  'magic-square': MagicSquareBoard,
  motion: MotionBoard,
  freefall: FreefallBoard,
  seesaw: SeesawBoard,
  gears: GearsBoard,
  projectile: ProjectileBoard,
  collision: CollisionBoard,
  'ramp-race': RampRaceBoard,
  pendulum: PendulumBoard,
  'make-number': MakeNumberBoard,
  liars: LiarsBoard,
  chance: ChanceBoard,
  'data-rank': DataRankBoard,
  'data-growth': DataGrowthBoard,
  'data-cross': DataCrossBoard,
  'geo-size': GeoSizeBoard,
  'geo-length': GeoLengthBoard,
  'geo-borders': GeoBordersBoard,
  illusion: IllusionBoard,
  'count-shapes': CountShapesBoard,
  matchsticks: MatchsticksBoard,
  space: SpaceBoard,
  elements: ElementsBoard,
  'money-math': MoneyBoard,
  maze: MazeBoard,
  'cube-net': CubeNetBoard,
  'spot-diff': SpotDiffBoard,
  sequence: SequenceBoard,
  'mental-math': MentalMathBoard,
  'time-puzzle': TimePuzzleBoard,
  'sort-race': SortRaceBoard,
  galton: GaltonBoard,
  jugs: JugsBoard,
  chess: ChessBoard,
  codebreak: CodebreakBoard,
  unscramble: UnscrambleBoard,
};
