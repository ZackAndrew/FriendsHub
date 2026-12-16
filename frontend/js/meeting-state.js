/**
 * What a meeting means for the current user. Pure functions, covered by tests.
 */

/**
 * @param meeting    MeetingResponseDto
 * @param user       current user
 * @param pendingIds ids returned by /api/meeting/pending (still waiting for this user)
 */
export function describeMeeting(meeting, user, pendingIds, now = new Date()) {
    // Participants are matched by username: participant.userId is not the user's id
    const me = (meeting.participants || []).find((p) => p.username === user.username);
    const isOrganizer = meeting.organizerId === user.id;
    const isPoll = !meeting.startTime;
    const isPast = !isPoll && new Date(meeting.endTime) <= now;
    const isDeclined = me?.status === 'DECLINED';
    // The organizer is counted as voted by the server
    const waitsForVote = isPoll && !isOrganizer && me?.status === 'VOTING';

    return {
        isOrganizer,
        isPoll,
        isPast,
        isDeclined,
        canVote: waitsForVote && pendingIds.has(meeting.id),
        hasVoted: waitsForVote && !pendingIds.has(meeting.id),
        canAccept: !isPoll && !isPast && !isOrganizer && Boolean(me) && me.status !== 'ACCEPTED',
        canDecline: !isPast && !isOrganizer && Boolean(me) && !isDeclined
    };
}

/** Polls first, then upcoming meetings from the nearest, then past ones from the latest. */
export function sortMeetings(meetings, now = new Date()) {
    const group = (m) => (!m.startTime ? 0 : new Date(m.endTime) > now ? 1 : 2);
    return [...meetings].sort((a, b) => {
        if (group(a) !== group(b)) return group(a) - group(b);
        if (group(a) === 0) return b.id - a.id;
        const diff = new Date(a.startTime) - new Date(b.startTime);
        return group(a) === 1 ? diff : -diff;
    });
}

export function upcomingMeetings(meetings, user, now = new Date()) {
    return sortMeetings(meetings, now).filter((m) =>
        m.startTime
        && new Date(m.endTime) > now
        && (m.participants || []).find((p) => p.username === user.username)?.status !== 'DECLINED');
}

/** The server keeps listing unanswered invitations after their time has passed. */
export function awaitingReply(pending, now = new Date()) {
    return pending.filter((m) => !m.endTime || new Date(m.endTime) > now);
}
