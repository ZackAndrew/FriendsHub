import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, plural, toLocalDateTime, nextHalfHour, formatDay, parseServerTimestamp, initialOf } from '../js/utils.js';
import { describeMeeting, sortMeetings, upcomingMeetings, awaitingReply } from '../js/meeting-state.js';
import { handleDemoRequest } from '../js/demo.js';
import { errorMessage } from '../js/errors.js';

const user = { id: 1, username: 'me' };
const now = new Date('2030-01-10T12:00:00');

const meeting = (id, { start = null, end = null, organizerId = 2, status = 'PENDING' } = {}) => ({
    id,
    organizerId,
    startTime: start,
    endTime: end,
    participants: [{ userId: 999, username: 'me', status }]
});

test('escapeHtml neutralises markup and quotes', () => {
    assert.equal(escapeHtml(`<img src=x onerror="a('b')">&`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
    assert.equal(escapeHtml(null), '');
});

test('plural picks the Ukrainian form', () => {
    const forms = (n) => plural(n, 'друг', 'друзі', 'друзів');
    assert.deepEqual([0, 1, 2, 5, 11, 12, 21, 22, 111].map(forms),
        ['0 друзів', '1 друг', '2 друзі', '5 друзів', '11 друзів', '12 друзів', '21 друг', '22 друзі', '111 друзів']);
});

test('toLocalDateTime keeps wall-clock time', () => {
    assert.equal(toLocalDateTime(new Date(2030, 0, 5, 7, 8, 9)), '2030-01-05T07:08:09');
});

test('nextHalfHour always moves into the future', () => {
    assert.equal(toLocalDateTime(nextHalfHour(new Date(2030, 0, 5, 14, 7, 30))), '2030-01-05T14:30:00');
    assert.equal(toLocalDateTime(nextHalfHour(new Date(2030, 0, 5, 14, 30, 0))), '2030-01-05T15:00:00');
    assert.equal(toLocalDateTime(nextHalfHour(new Date(2030, 0, 5, 23, 45, 0))), '2030-01-06T00:00:00');
});

test('formatDay capitalises only the first letter', () => {
    assert.equal(formatDay('2030-01-07T10:00:00'), 'Понеділок, 7 січня');
});

test('server timestamps without a zone are UTC', () => {
    assert.equal(parseServerTimestamp('2030-01-05T10:00:00').toISOString(), '2030-01-05T10:00:00.000Z');
    assert.equal(parseServerTimestamp('2030-01-05T10:00:00+02:00').toISOString(), '2030-01-05T08:00:00.000Z');
    assert.equal(parseServerTimestamp(null), null);
});

test('initialOf handles empty values and emoji', () => {
    assert.equal(initialOf('  андрій'), 'А');
    assert.equal(initialOf('😀x'), '😀');
    assert.equal(initialOf(''), '?');
});

test('a guest can vote until the vote is registered', () => {
    const poll = meeting(5, { status: 'VOTING' });
    assert.equal(describeMeeting(poll, user, new Set([5]), now).canVote, true);
    const voted = describeMeeting(poll, user, new Set(), now);
    assert.equal(voted.canVote, false);
    assert.equal(voted.hasVoted, true);
});

test('the organizer neither votes nor declines', () => {
    const view = describeMeeting(meeting(5, { status: 'VOTING', organizerId: 1 }), user, new Set([5]), now);
    assert.deepEqual([view.canVote, view.hasVoted, view.canDecline], [false, false, false]);
});

test('an invitation can be accepted or declined until it is over', () => {
    const future = { start: '2030-01-11T10:00:00', end: '2030-01-11T11:00:00' };
    const past = { start: '2030-01-09T10:00:00', end: '2030-01-09T11:00:00' };

    const invited = describeMeeting(meeting(1, future), user, new Set(), now);
    assert.deepEqual([invited.canAccept, invited.canDecline], [true, true]);

    const declined = describeMeeting(meeting(1, { ...future, status: 'DECLINED' }), user, new Set(), now);
    assert.deepEqual([declined.canAccept, declined.canDecline], [true, false]);

    const over = describeMeeting(meeting(1, past), user, new Set(), now);
    assert.deepEqual([over.isPast, over.canAccept, over.canDecline], [true, false, false]);
});

test('meetings are ordered: polls, upcoming, past', () => {
    const list = [
        meeting(1, { start: '2030-01-01T10:00:00', end: '2030-01-01T11:00:00' }),
        meeting(2, { start: '2030-01-20T10:00:00', end: '2030-01-20T11:00:00' }),
        meeting(3),
        meeting(4, { start: '2030-01-11T10:00:00', end: '2030-01-11T11:00:00' }),
        meeting(5, { start: '2030-01-09T10:00:00', end: '2030-01-09T11:00:00' })
    ];
    assert.deepEqual(sortMeetings(list, now).map((m) => m.id), [3, 4, 2, 5, 1]);
    assert.deepEqual(upcomingMeetings(list, user, now).map((m) => m.id), [4, 2]);
});

test('declined meetings are not upcoming', () => {
    const list = [meeting(1, { start: '2030-01-11T10:00:00', end: '2030-01-11T11:00:00', status: 'DECLINED' })];
    assert.deepEqual(upcomingMeetings(list, user, now), []);
});

test('backend errors are translated', () => {
    assert.equal(errorMessage(400, "Username 'bob' is already taken"), 'Юзернейм «bob» уже зайнятий');
    assert.equal(errorMessage(500, 'You already voted'), 'Ви вже проголосували');
    assert.match(errorMessage(500, 'Internal server error'), /помилка 500/);
    assert.match(errorMessage(502), /недоступний/);
});

test('ended invitations no longer wait for a reply', () => {
    const list = [
        meeting(1, { start: '2030-01-09T10:00:00', end: '2030-01-09T11:00:00' }),
        meeting(2, { start: '2030-01-11T10:00:00', end: '2030-01-11T11:00:00' }),
        meeting(3)
    ];
    assert.deepEqual(awaitingReply(list, now).map((m) => m.id), [2, 3]);
});

test('demo slots respect the period and the chosen days', async () => {
    const slots = await handleDemoRequest('/api/availability/calculate', {
        method: 'POST',
        body: JSON.stringify({
            windowStart: '2030-01-07T00:00:00',
            windowEnd: '2030-01-13T23:59:59',
            preferredDaysOfWeek: [2, 7],
            dailyStartTime: '18:00:00',
            durationMinutes: 60
        })
    });
    assert.deepEqual(slots.map((s) => s.start), ['2030-01-08T18:00:00', '2030-01-13T18:00:00']);
});
