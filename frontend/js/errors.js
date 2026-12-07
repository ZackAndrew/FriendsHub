/**
 * Turns backend error responses (English, sometimes generic) into messages for the user.
 */
const KNOWN_ERRORS = [
    [/^Username '(.+)' is already taken$/, 'Юзернейм «$1» уже зайнятий'],
    [/^Email '(.+)' is already taken$/, 'Пошта «$1» уже зареєстрована'],
    [/^Invalid username\/email or password$/, 'Неправильний логін або пароль'],
    [/^Friendship active or pending/, 'Ви вже друзі або запит ще очікує відповіді'],
    [/^Your previous request was declined/, 'Ваш попередній запит відхилили'],
    [/^User cannot send friendship request to himself$/, 'Не можна додати в друзі себе'],
    [/^User not found/, 'Користувача не знайдено'],
    [/^You already voted$/, 'Ви вже проголосували'],
    [/already accepted this meeting/, 'Ви вже прийняли це запрошення'],
    [/already DECLINED/, 'Ви вже відмовилися від участі'],
    [/^Voting for this meeting is already finished$/, 'Голосування вже завершене'],
    [/not friends with|only to friends/i, 'Запрошувати можна лише друзів'],
    [/^Invalid or missing token$|^Token is invalid$/, 'Посилання недійсне або вже використане'],
    [/^Token (has|is) expired$/, 'Термін дії посилання минув'],
    [/^Meeting not found$/, 'Зустріч не знайдено — можливо, її вже скасували']
];

export function errorMessage(status, serverMessage) {
    if (serverMessage && serverMessage !== 'Internal server error') {
        for (const [pattern, translation] of KNOWN_ERRORS) {
            const match = serverMessage.match(pattern);
            if (match) return translation.replace('$1', match[1] ?? '');
        }
        return serverMessage;
    }
    if (status === 502 || status === 503 || status === 504) {
        return 'Сервер зараз недоступний. Спробуйте за хвилину.';
    }
    return `Не вдалося виконати запит (помилка ${status}). Перевірте введені дані.`;
}
