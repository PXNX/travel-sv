import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	// Deny by default: ADMIN_EMAILS decides who gets in (auth.ts sets isAdmin).
	if (!locals.user?.isAdmin) throw error(403, 'Admins only');
};
