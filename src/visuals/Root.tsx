import React from 'react';
import { Composition } from 'remotion';
import type { VideoProps } from '../core/types';
import { Shell } from './Shell';
import { StoryVideo3D } from './story3d/StoryVideo3D';

const Puzzle = Shell as unknown as React.FC<Record<string, unknown>>;
const Story = StoryVideo3D as unknown as React.FC<Record<string, unknown>>;

const meta = ({ props }: { props: Record<string, unknown> }) => {
  const p = props as unknown as VideoProps;
  const portrait = p.layout !== 'landscape';
  return {
    fps: p.timeline.fps,
    durationInFrames: p.timeline.durationInFrames,
    width: portrait ? 1080 : 1920,
    height: portrait ? 1920 : 1080,
  };
};

export const Root: React.FC = () => (
  <>
    <Composition id="Puzzle" component={Puzzle} fps={30} width={1080} height={1920} durationInFrames={300} defaultProps={{} as Record<string, unknown>} calculateMetadata={meta} />
    <Composition id="Story" component={Story} fps={30} width={1080} height={1920} durationInFrames={300} defaultProps={{} as Record<string, unknown>} calculateMetadata={meta} />
  </>
);
