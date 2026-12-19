import { Google } from 'arctic';
import { db } from './db';
import { sessions, users } from './schema';
import { eq } from 'drizzle-orm';
import { encodeBase32LowerCaseNoPadding, encodeHexLowerCase } from '@oslojs/encoding';
import { sha256 } from '@oslojs/crypto/sha2';

// Read at runtime (like mn-sv) instead of $env/static/private: SvelteKit 3 only
// exports declared variables there, and these are server secrets.
const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;

// Comma-separated allowlist, read at runtime like the OAuth secrets. Empty means
// nobody is an admin, which is the safe default.
const ADMIN_EMAILS = new Set(
	(process.env.ADMIN_EMAILS ?? '')
		.split(',')
		.map((email) => email.trim().toLowerCase())
		.filter(Boolean)
);

export function isAdminEmail(email: string): boolean {
	return ADMIN_EMAILS.has(email.toLowerCase());
}

// T12 — Arctic Google provider
export const google = new Google(
	GOOGLE_CLIENT_ID ?? '',
	GOOGLE_CLIENT_SECRET ?? '',
	GOOGLE_REDIRECT_URI ?? 'http://localhost:3021/auth/callback/google'
);

export function generateSessionToken(): string {
	const bytes = new Uint8Array(20);
	crypto.getRandomValues(bytes);
	return encodeBase32LowerCaseNoPadding(bytes);
}

export async function createSession(
	token: string,
	userId: string
): Promise<{ id: string; userId: string; expiresAt: Date }> {
	const sessionId = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
	const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);

	await db.insert(sessions).values({
		id: sessionId,
		userId,
		expiresAt
	});

	return { id: sessionId, userId, expiresAt };
}

export async function validateSessionToken(
	token: string
): Promise<{ user: App.Locals['user']; session: { id: string; expiresAt: Date } } | null> {
	const sessionId = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));

	const result = await db
		.select({
			session: sessions,
			user: users
		})
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(eq(sessions.id, sessionId))
		.limit(1);

	if (result.length === 0) return null;

	const { session, user } = result[0];

	if (session.expiresAt < new Date()) {
		await db.delete(sessions).where(eq(sessions.id, sessionId));
		return null;
	}

	if (session.expiresAt.getTime() - Date.now() < 1000 * 60 * 60 * 24 * 15) {
		const newExpiry = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
		// Sliding expiry is a nice-to-have; do not put it on the request's critical path.
		void db
			.update(sessions)
			.set({ expiresAt: newExpiry })
			.where(eq(sessions.id, sessionId))
			.catch((err) => console.error('session expiry refresh failed', err));
		session.expiresAt = newExpiry;
	}

	return {
		user: {
			id: user.id,
			email: user.email,
			name: user.displayName,
			isAdmin: isAdminEmail(user.email)
		},
		session: {
			id: session.id,
			expiresAt: session.expiresAt
		}
	};
}

export async function invalidateSession(sessionId: string): Promise<void> {
	await db.delete(sessions).where(eq(sessions.id, sessionId));
}
