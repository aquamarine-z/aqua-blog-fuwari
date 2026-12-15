import React from "react";
import { AbsoluteFill, Audio, Sequence } from "remotion";
import { COLORS3, SCENES_3 } from "./matrix/v3/constants3";
import { Scene1Intro3 } from "./matrix/v3/scenes/Scene1Intro3";
import { Scene2Elem3 } from "./matrix/v3/scenes/Scene2Elem3";
import { Scene6Outer3 } from "./matrix/v3/scenes/Scene6Outer3";
import { Scene6Summary3 } from "./matrix/v3/scenes/Scene6Summary3";
import { Scene5Cols } from "./matrix/v3/scenes/SceneColComb3";
import { SceneRectCol } from "./matrix/v3/scenes/SceneRectCol";
import { SceneRectOuter } from "./matrix/v3/scenes/SceneRectOuter";
import { SceneRectRow } from "./matrix/v3/scenes/SceneRectRow";
import { Scene3Row1, Scene4Rows23 } from "./matrix/v3/scenes/SceneRowComb3";

export const MathMatrixMultiplicationLesson: React.FC = () => {
	return (
		<AbsoluteFill
			style={{
				background: `radial-gradient(circle at 50% 42%, #FFFFFF 0%, ${COLORS3.bg} 70%, #F1F5F9 100%)`,
				overflow: "hidden",
				userSelect: "none",
				WebkitUserSelect: "none",
			}}
		>
			<Sequence from={SCENES_3.intro.from} durationInFrames={SCENES_3.intro.duration}>
				<Scene1Intro3 />
				<Audio src="/audio/matrix-3x3/m3_v2_intro.wav" />
			</Sequence>

			<Sequence from={SCENES_3.elementwise.from} durationInFrames={SCENES_3.elementwise.duration}>
				<Scene2Elem3 />
				<Audio src="/audio/matrix-3x3/m3_scene_2_elem.wav" />
			</Sequence>

			<Sequence from={SCENES_3.row1.from} durationInFrames={SCENES_3.row1.duration}>
				<Scene3Row1 duration={SCENES_3.row1.duration} />
				<Audio src="/audio/matrix-3x3/m3_scene_3_row1.wav" />
			</Sequence>

			<Sequence from={SCENES_3.rows23.from} durationInFrames={SCENES_3.rows23.duration}>
				<Scene4Rows23 duration={SCENES_3.rows23.duration} />
				<Audio src="/audio/matrix-3x3/m3_scene_4_rows23.wav" />
			</Sequence>

			<Sequence from={SCENES_3.rectRow.from} durationInFrames={SCENES_3.rectRow.duration}>
				<SceneRectRow duration={SCENES_3.rectRow.duration} />
				<Audio src="/audio/matrix-3x3/m3_rect_row.wav" />
			</Sequence>

			<Sequence from={SCENES_3.cols.from} durationInFrames={SCENES_3.cols.duration}>
				<Scene5Cols duration={SCENES_3.cols.duration} />
				<Audio src="/audio/matrix-3x3/m3_scene_5_cols.wav" />
			</Sequence>

			<Sequence from={SCENES_3.rectCol.from} durationInFrames={SCENES_3.rectCol.duration}>
				<SceneRectCol duration={SCENES_3.rectCol.duration} />
				<Audio src="/audio/matrix-3x3/m3_rect_col.wav" />
			</Sequence>

			<Sequence from={SCENES_3.outer.from} durationInFrames={SCENES_3.outer.duration}>
				<Scene6Outer3 duration={SCENES_3.outer.duration} />
				<Audio src="/audio/matrix-3x3/m3_v2_outer.wav" />
			</Sequence>

			<Sequence from={SCENES_3.rectOuter.from} durationInFrames={SCENES_3.rectOuter.duration}>
				<SceneRectOuter duration={SCENES_3.rectOuter.duration} />
				<Audio src="/audio/matrix-3x3/m3_rect_outer.wav" />
			</Sequence>

			<Sequence from={SCENES_3.summary.from} durationInFrames={SCENES_3.summary.duration}>
				<Scene6Summary3 />
				<Audio src="/audio/matrix-3x3/m3_v2_summary.wav" />
			</Sequence>
		</AbsoluteFill>
	);
};

export default MathMatrixMultiplicationLesson;
