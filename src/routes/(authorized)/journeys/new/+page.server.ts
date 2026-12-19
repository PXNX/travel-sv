import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Creating a journey is a POST action (the home page's "Blank journey"), never a
// GET: preloading or refreshing this URL used to insert an orphan journey each time.
export const load: PageServerLoad = async () => {
	redirect(303, '/');
};
