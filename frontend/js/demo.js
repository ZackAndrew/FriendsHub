/**
 * In-memory backend for the demo mode. It is used only when the user chooses the
 * demo explicitly; data is reset on page reload.
 */
import { addDays, toDateInput, toLocalDateTime } from './utils.js';

const at = (daysAhead, time) => `${toDateInput(addDays(new Date(), daysAhead))}T${time}:00`;

export const demoUser = {
    id: 1,
    username: 'demo_user',
    name: 'Демо Користувач',
    email: 'demo@example.com',
    role: 'USER',
    status: 'ACTIVATED'
};

const participant = (userId, username, status, role = 'GUEST') => ({ userId, username, status, role });

const db = {
    friends: [
        { friendshipId: 101, userId: 2, username: 'oleksiy_k', name: 'Олексій Коваленко', since: '2026-02-15T14:30:00' },
        { friendshipId: 102, userId: 3, username: 'maria_s', name: 'Марія Сидоренко', since: '2026-03-01T09:15:00' },
        { friendshipId: 103, userId: 4, username: 'dmytro_b', name: 'Дмитро Бойко', since: '2026-03-10T18:00:00' }
    ],
    friendRequests: [
        { id: 201, requesterId: 5, requesterUsername: 'tetyana_v', requesterName: 'Тетяна Василенко' }
    ],
    routines: [
        { name: 'Робочий графік', daysOfWeek: [1, 2, 3, 4, 5], startTime: '09:00:00', endTime: '18:00:00' },
        { name: 'Тренування', daysOfWeek: [2, 4], startTime: '19:00:00', endTime: '20:30:00' }
    ],
    meetings: [
        {
            id: 401,
            title: 'Прогулянка та кава',
            organizerId: 2,
            organizerName: 'Олексій Коваленко',
            startTime: null,
            endTime: null,
            participants: [
                participant(2, 'oleksiy_k', 'VOTING', 'ORGANIZER'),
                participant(1, 'demo_user', 'VOTING'),
                participant(3, 'maria_s', 'VOTING')
            ],
            options: [
                { id: 501, startTime: at(1, '18:30'), endTime: at(1, '20:00'), votesCount: 1 },
                { id: 502, startTime: at(2, '19:00'), endTime: at(2, '20:30'), votesCount: 0 }
            ]
        },
        {
            id: 402,
            title: 'Планування проєкту',
            organizerId: 1,
            organizerName: 'Демо Користувач',
            startTime: at(1, '16:00'),
            endTime: at(1, '17:30'),
            participants: [participant(1, 'demo_user', 'ACCEPTED', 'ORGANIZER'), participant(4, 'dmytro_b', 'ACCEPTED')],
            options: []
        }
    ],
    voted: new Set(),
    notifications: [
        { id: 1, message: 'Meeting request "Прогулянка та…" from oleksiy_k', isRead: false, relatedMeetingId: 401, createdAt: new Date(Date.now() - 3600000).toISOString() },
        { id: 2, message: 'Friendship request from tetyana_v.', isRead: false, relatedMeetingId: null, createdAt: new Date(Date.now() - 86400000).toISOString() }
    ]
};

const me = (meeting) => meeting.participants.find((p) => p.username === demoUser.username);

const newMeeting = (body, extra) => {
    const meeting = {
        id: Date.now(),
        title: body.title,
        organizerId: demoUser.id,
        organizerName: demoUser.name,
        startTime: null,
        endTime: null,
        options: [],
        ...extra,
        participants: [
            participant(demoUser.id, demoUser.username, extra.startTime ? 'ACCEPTED' : 'VOTING', 'ORGANIZER'),
            ...body.participantNames.map((username, i) => participant(i + 2, username, extra.startTime ? 'PENDING' : 'VOTING'))
        ]
    };
    db.meetings.unshift(meeting);
    return meeting;
};

const demoSlots = (body) => {
    const [hours, minutes] = body.dailyStartTime.split(':').map(Number);
    const from = new Date(body.windowStart);
    const to = new Date(body.windowEnd);
    const slots = [];

    for (let day = addDays(from, 0); day <= to && slots.length < 3; day = addDays(day, 1)) {
        const start = new Date(day);
        start.setHours(hours, minutes, 0, 0);
        const end = new Date(start.getTime() + body.durationMinutes * 60000);
        const isoDay = start.getDay() || 7;
        if (start < from || end > to || !body.preferredDaysOfWeek.includes(isoDay)) continue;
        slots.push({ start: toLocalDateTime(start), end: toLocalDateTime(end), availableUserIds: [1, 2], score: 100 - slots.length * 20 });
    }
    return slots;
};

const routes = [
    ['GET', /^\/api\/friends$/, () => db.friends],
    ['GET', /^\/api\/friends\/pending$/, () => db.friendRequests],
    ['PATCH', /^\/api\/friends\/requests\/(\d+)\/(accept|decline)$/, (body, [, id, action]) => {
        const index = db.friendRequests.findIndex((r) => r.id === Number(id));
        if (index === -1) return null;
        const [request] = db.friendRequests.splice(index, 1);
        if (action === 'accept') {
            db.friends.push({
                friendshipId: Date.now(),
                userId: request.requesterId,
                username: request.requesterUsername,
                name: request.requesterName,
                since: new Date().toISOString()
            });
        }
        return {};
    }],
    ['PATCH', /^\/api\/friends\/request\/(\d+)\/removeFriend$/, (body, [, id]) => {
        db.friends = db.friends.filter((f) => f.friendshipId !== Number(id));
        return {};
    }],
    ['POST', /^\/api\/friends\/request\/\d+$/, () => ({})],
    ['GET', /^\/api\/users\/by-username\/(.+)$/, (body, [, username]) => ({ id: 99, username: decodeURIComponent(username) })],

    ['GET', /^\/api\/routines$/, () => db.routines],
    ['PUT', /^\/api\/routines$/, (body) => { db.routines = body; return null; }],
    ['POST', /^\/api\/availability\/calculate$/, demoSlots],

    ['GET', /^\/api\/meeting\/my$/, () => db.meetings],
    ['GET', /^\/api\/meeting\/pending$/, () => db.meetings.filter((m) => {
        const status = me(m)?.status;
        return status === 'PENDING' || (status === 'VOTING' && m.organizerId !== demoUser.id && !db.voted.has(m.id));
    })],
    ['POST', /^\/api\/meeting$/, (body) => newMeeting(body, { startTime: body.startTime, endTime: body.endTime })],
    ['POST', /^\/api\/meeting\/propose$/, (body) => newMeeting(body, {
        options: body.proposedOptions.map((o, i) => ({ id: Date.now() + i, startTime: o.start, endTime: o.end, votesCount: 0 }))
    })],
    ['POST', /^\/api\/meeting\/(\d+)\/vote$/, (body, [, id]) => {
        const meeting = db.meetings.find((m) => m.id === Number(id));
        meeting.options.filter((o) => body.selectedOptionIds.includes(o.id)).forEach((o) => { o.votesCount += 1; });
        db.voted.add(meeting.id);
        return meeting;
    }],
    ['POST', /^\/api\/meeting\/(\d+)\/finalize\?winningOptionId=(\d+)$/, (body, [, id, optionId]) => {
        const meeting = db.meetings.find((m) => m.id === Number(id));
        const option = meeting.options.find((o) => o.id === Number(optionId));
        meeting.startTime = option.startTime;
        meeting.endTime = option.endTime;
        meeting.participants.forEach((p) => { p.status = 'ACCEPTED'; });
        return meeting;
    }],
    ['PATCH', /^\/api\/meeting\/(\d+)\/(accept|decline)$/, (body, [, id, action]) => {
        const meeting = db.meetings.find((m) => m.id === Number(id));
        me(meeting).status = action === 'accept' ? 'ACCEPTED' : 'DECLINED';
        return meeting;
    }],
    ['DELETE', /^\/api\/meeting\/(\d+)\/cancel$/, (body, [, id]) => {
        db.meetings = db.meetings.filter((m) => m.id !== Number(id));
        return null;
    }],

    ['GET', /^\/api\/notifications\/unread-count$/, () => db.notifications.filter((n) => !n.isRead).length],
    ['GET', /^\/api\/notifications\?unreadOnly=(true|false)$/, (body, [, unread]) => db.notifications.filter((n) => unread === 'false' || !n.isRead)],
    ['PATCH', /^\/api\/notifications\/read-all$/, () => { db.notifications.forEach((n) => { n.isRead = true; }); return null; }],
    ['PATCH', /^\/api\/notifications\/(\d+)\/read$/, (body, [, id]) => {
        const item = db.notifications.find((n) => n.id === Number(id));
        if (item) item.isRead = true;
        return null;
    }]
];

export function handleDemoRequest(endpoint, options = {}) {
    const method = options.method || 'GET';
    const body = options.body ? JSON.parse(options.body) : null;

    for (const [routeMethod, pattern, handler] of routes) {
        const match = routeMethod === method && endpoint.match(pattern);
        if (match) {
            const result = handler(body, match);
            // Copy, so that views cannot change the "database" by accident
            return Promise.resolve(result === null ? null : structuredClone(result));
        }
    }
    return Promise.reject(new Error('Ця дія недоступна в демо-режимі'));
}
