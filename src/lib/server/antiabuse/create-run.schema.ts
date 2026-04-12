import { z } from 'zod';

export const createRunSchema = z.object({
	// runs autenticadas agora podem ser vinculadas no start; runs anônimas continuam
	// sendo identificadas apenas no submit final
	clientInfo: z
		.object({
			platform: z.string().optional(),
			build: z.string().optional()
		})
		.optional()
});

export type CreateRunInput = z.infer<typeof createRunSchema>;
