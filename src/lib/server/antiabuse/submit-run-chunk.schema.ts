import { z } from 'zod';
import { MAX_TICKS } from 'visao-engine/constants';

const inputFrameSchema = z.object({
	tick: z.number().int().min(0),
	buttons: z.number().int().min(0).max(15)
});

export const submitRunChunkSchema = z
	.object({
		submitToken: z.uuid(),
		chunkIndex: z.number().int().min(0),
		fromTick: z.number().int().min(0).max(MAX_TICKS),
		toTick: z.number().int().min(0).max(MAX_TICKS),
		initialButtons: z.number().int().min(0).max(15),
		inputs: z.array(inputFrameSchema).max(MAX_TICKS)
	})
	.refine((payload) => payload.toTick >= payload.fromTick, {
		message: 'toTick must be greater than or equal to fromTick',
		path: ['toTick']
	});

export type SubmitRunChunkInput = z.infer<typeof submitRunChunkSchema>;
