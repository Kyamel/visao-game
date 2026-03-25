import { z } from 'zod';

export const createRunSchema = z.object({
	// sem dados do jogador — identificação acontece apenas no submit
	clientInfo: z
		.object({
			platform: z.string().optional(),
			build: z.string().optional()
		})
		.optional()
});

export type CreateRunInput = z.infer<typeof createRunSchema>;
