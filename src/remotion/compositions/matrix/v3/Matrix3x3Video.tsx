import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { COLORS3, SCENES_3 } from './constants3';
import { Scene1Intro3 } from './scenes/Scene1Intro3';
import { Scene2Elem3 } from './scenes/Scene2Elem3';
import { Scene3Row1, Scene4Rows23 } from './scenes/SceneRowComb3';
import { SceneRectRow } from './scenes/SceneRectRow';
import { Scene5Cols } from './scenes/SceneColComb3';
import { SceneRectCol } from './scenes/SceneRectCol';
import { Scene6Outer3 } from './scenes/Scene6Outer3';
import { SceneRectOuter } from './scenes/SceneRectOuter';
import { Scene6Summary3 } from './scenes/Scene6Summary3';

export const Matrix3x3Video: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 42%, #FFFFFF 0%, ${COLORS3.bg} 70%, #F1F5F9 100%)`,
        overflow: 'hidden',
      }}
    >
      <Sequence from={SCENES_3.intro.from} durationInFrames={SCENES_3.intro.duration}>
        <Scene1Intro3 />
      </Sequence>

      <Sequence from={SCENES_3.elementwise.from} durationInFrames={SCENES_3.elementwise.duration}>
        <Scene2Elem3 />
      </Sequence>

      <Sequence from={SCENES_3.row1.from} durationInFrames={SCENES_3.row1.duration}>
        <Scene3Row1 duration={SCENES_3.row1.duration} />
      </Sequence>

      <Sequence from={SCENES_3.rows23.from} durationInFrames={SCENES_3.rows23.duration}>
        <Scene4Rows23 duration={SCENES_3.rows23.duration} />
      </Sequence>

      <Sequence from={SCENES_3.rectRow.from} durationInFrames={SCENES_3.rectRow.duration}>
        <SceneRectRow duration={SCENES_3.rectRow.duration} />
      </Sequence>

      <Sequence from={SCENES_3.cols.from} durationInFrames={SCENES_3.cols.duration}>
        <Scene5Cols duration={SCENES_3.cols.duration} />
      </Sequence>

      <Sequence from={SCENES_3.rectCol.from} durationInFrames={SCENES_3.rectCol.duration}>
        <SceneRectCol duration={SCENES_3.rectCol.duration} />
      </Sequence>

      <Sequence from={SCENES_3.outer.from} durationInFrames={SCENES_3.outer.duration}>
        <Scene6Outer3 duration={SCENES_3.outer.duration} />
      </Sequence>

      <Sequence from={SCENES_3.rectOuter.from} durationInFrames={SCENES_3.rectOuter.duration}>
        <SceneRectOuter duration={SCENES_3.rectOuter.duration} />
      </Sequence>

      <Sequence from={SCENES_3.summary.from} durationInFrames={SCENES_3.summary.duration}>
        <Scene6Summary3 />
      </Sequence>
    </AbsoluteFill>
  );
};
