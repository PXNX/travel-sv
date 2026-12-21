import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import { createSession, validateSessionToken } from './auth';

const dbMocks = vi.hoisted(() => {
	const limit = vi.fn();
	const values = vi.fn();
	const deleteWhere = vi.fn();
	const updateWhere = vi.fn(() => Promise.resolve());
	const updateSet = vi.fn(() => ({ where: updateWhere }));
	return { limit, values, deleteWhere, updateSet, updateWhere };
});

vi.mock('./db', () => ({
	db: {
		select: vi.fn(() => ({
			from: vi.fn(() => ({
				innerJoin: vi.fn(() => ({
					where: vi.fn(() => ({ limit: dbMocks.limit }))
				}))
			}))
		})),
		insert: vi.fn(() => ({ values: dbMocks.values })),
		delete: vi.fn(() => ({ where: dbMocks.deleteWhere })),
		update: vi.fn(() => ({ set: dbMocks.updateSet }))
	}
}));

const NOW = new Date('2026-06-01T12:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

function storedSession(expiresAt: Date) {
	return {
		session: { id: 'session-1', userId: 'user-1', expiresAt },
		user: {
			id: 'user-1',
			provider: 'google',
			providerId: 'google-1',
			email: 'ada@example.com',
			displayName: 'Ada Lovelace',
			avatarUrl: null
		}
	};
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
	dbMocks.limit.mockReset();
	dbMocks.values.mockReset().mockResolvedValue(undefined);
	dbMocks.deleteWhere.mockReset().mockResolvedValue(undefined);
	dbMocks.updateSet.mockClear();
	dbMocks.updateWhere.mockClear();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('createSession', () => {
	it('stores the sha256 hex digest of the token with a 30-day expiry', async () => {
		const result = await createSession('raw-token', 'user-1');
		const id = createHash('sha256').update('raw-token').digest('hex');
		const expiresAt = new Date(NOW.getTime() + 30 * DAY_MS);

		expect(result).toEqual({ id, userId: 'user-1', expiresAt });
		expect(dbMocks.values).toHaveBeenCalledWith({ id, userId: 'user-1', expiresAt });
	});
});

describe('validateSessionToken', () => {
	it('returns null for an unknown token without writing', async () => {
		dbMocks.limit.mockResolvedValue([]);

		await expect(validateSessionToken('unknown')).resolves.toBeNull();

		expect(dbMocks.deleteWhere).not.toHaveBeenCalled();
		expect(dbMocks.updateSet).not.toHaveBeenCalled();
	});

	it('deletes an expired session and returns null', async () => {
		dbMocks.limit.mockResolvedValue([storedSession(new Date(NOW.getTime() - 1000))]);

		await expect(validateSessionToken('expired')).resolves.toBeNull();

		expect(dbMocks.deleteWhere).toHaveBeenCalledTimes(1);
		expect(dbMocks.updateSet).not.toHaveBeenCalled();
	});

	it('renews a session expiring within 15 days and returns the new expiry', async () => {
		dbMocks.limit.mockResolvedValue([storedSession(new Date(NOW.getTime() + 10 * DAY_MS))]);

		const result = await validateSessionToken('almost-expired');
		const renewed = new Date(NOW.getTime() + 30 * DAY_MS);

		expect(dbMocks.updateSet).toHaveBeenCalledWith({ expiresAt: renewed });
		expect(result?.session.expiresAt).toEqual(renewed);
	});

	it('leaves a session far from expiry untouched', async () => {
		const expiresAt = new Date(NOW.getTime() + 20 * DAY_MS);
		dbMocks.limit.mockResolvedValue([storedSession(expiresAt)]);

		const result = await validateSessionToken('fresh');

		expect(dbMocks.updateSet).not.toHaveBeenCalled();
		expect(result?.session.expiresAt).toEqual(expiresAt);
	});

	it('maps displayName to name and always reports isAdmin false', async () => {
		dbMocks.limit.mockResolvedValue([storedSession(new Date(NOW.getTime() + 20 * DAY_MS))]);

		const result = await validateSessionToken('token');

		expect(result?.user).toEqual({
			id: 'user-1',
			email: 'ada@example.com',
			name: 'Ada Lovelace',
			isAdmin: false
		});
	});
});
