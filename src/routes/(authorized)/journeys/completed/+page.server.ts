import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { journeys } from '#lib/server/schema';
import { and, asc, eq } from 'drizzle-orm';
import { withJourneyFacts } from '#lib/server/journeys';

export const load: PageServerLoad = async ({ locals }) => {
	const completed = await db
		.select()
		.from(journeys)
		.where(and(eq(journeys.ownerId, locals.user!.id), eq(journeys.isCompleted, true)))
		.orderBy(asc(journeys.updatedAt));

	return { journeys: await withJourneyFacts(completed) };
};
