const db = require('./db');

const zones = new Map();
const zoneShapes = new Map();
let blackoutEnabled = false;
// Автоматическая синхронизация игрового времени с Москвой
let autoMoscowTime = true;

function syncMoscowTime() {
    if (!autoMoscowTime) return;

    try {
        const parts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/Moscow',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23'
        }).formatToParts(new Date());

        const get = type => Number(parts.find(p => p.type === type).value);
        mp.world.time.set(get('hour'), get('minute'), get('second'));
    } catch (e) {
        console.error('[MOSCOW TIME] Sync error:', e);
    }
}

syncMoscowTime();
setInterval(syncMoscowTime, 30000);
function broadcastMoscowClock() {
    try {
        const parts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/Moscow',
            hour: '2-digit',
            minute: '2-digit',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hourCycle: 'h23'
        }).formatToParts(new Date());

        const get = type => parts.find(p => p.type === type).value;
        const time = get('hour') + ':' + get('minute');
        const date = get('day') + '.' + get('month') + '.' + get('year');

        mp.players.forEach(player => {
            if (player && typeof player.call === 'function') {
                player.call('client:syncMoscowClock', [time, date]);
            }
        });
    } catch (e) {
        console.error('[MOSCOW CLOCK HUD] Sync error:', e);
    }
}

broadcastMoscowClock();
setInterval(broadcastMoscowClock, 15000);

const ready = (async () => {
    await db.query(`CREATE TABLE IF NOT EXISTS admin_events (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(100) NOT NULL,
        description TEXT,
        status VARCHAR(20) NOT NULL DEFAULT 'planned',
        created_by VARCHAR(64) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        started_at TIMESTAMP NULL,
        ended_at TIMESTAMP NULL
    )`);

    await db.query(`CREATE TABLE IF NOT EXISTS admin_event_members (
        event_id INT NOT NULL,
        account_id INT NOT NULL,
        player_name VARCHAR(64) NOT NULL,
        PRIMARY KEY(event_id, account_id)
    )`);

    await db.query(`CREATE TABLE IF NOT EXISTS admin_green_zones (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(64) NOT NULL,
        x DOUBLE NOT NULL,
        y DOUBLE NOT NULL,
        z DOUBLE NOT NULL,
        radius FLOAT NOT NULL DEFAULT 30,
        enabled TINYINT(1) NOT NULL DEFAULT 1
    )`);

    
const defaultGreenZones = [
    { name: 'LSPD', x: 428.2, y: -981.3, z: 30.7, radius: 45 },
    { name: 'LSSD', x: -448.5, y: 6013.2, z: 31.7, radius: 45 },
    { name: 'EMS', x: 298.6, y: -584.5, z: 43.2, radius: 40 },
    { name: '�����', x: -556.73, y: -176.95, z: 38.14, radius: 40 },
    { name: '������� 24/7', x: 25.7, y: -1347.3, z: 29.5, radius: 20 },
    { name: '������� ������', x: 75.4, y: -1392.9, z: 29.3, radius: 20 },
    { name: 'Diamond Casino', x: 934.24, y: 45.05, z: 80.45, radius: 60 },
    { name: '����������� ����', x: 237.44, y: 217.66, z: 106.29, radius: 30 }
];

for (const zone of defaultGreenZones) {
    const [existing] = await db.query(
        'SELECT id FROM admin_green_zones WHERE name = ? LIMIT 1',
        [zone.name]
    );

    if (!existing.length) {
        await db.query(
            'INSERT INTO admin_green_zones (name, x, y, z, radius, enabled) VALUES (?, ?, ?, ?, ?, 1)',
            [zone.name, zone.x, zone.y, zone.z, zone.radius]
        );
    }
}
const [rows] = await db.query('SELECT * FROM admin_green_zones');
    for (const row of rows) {
        zones.set(Number(row.id), row);
        if (Number(row.enabled)) createZoneShape(row);
    }

    console.log('[ADMIN EXTRA] Модуль карты, мероприятий и мира загружен.');
})();

function admin(player, level) {
    return !!player && Number(player.adminLevel || 0) >= level;
}

function send(player, event, data) {
    if (player) player.call(event, [JSON.stringify(data)]);
}
function buildAdminMapData() {
    const players = [];
    mp.players.forEach(p => {
        const pos = p.position;
        players.push({
            id: p.id,
            name: p.name,
            x: Number(pos.x.toFixed(2)),
            y: Number(pos.y.toFixed(2)),
            z: Number(pos.z.toFixed(2)),
            dimension: p.dimension,
            health: Math.round(p.health),
            factionId: p.factionId || 0
        });
    });

    return { players, zones: Array.from(zones.values()) };
}

async function refreshAdminEventLists() {
    try {
        const [events] = await db.query(
            'SELECT * FROM admin_events ORDER BY id DESC LIMIT 100'
        );
        const [members] = await db.query(
            'SELECT event_id, account_id, player_name FROM admin_event_members ORDER BY player_name'
        );

        mp.players.forEach(p => {
            if (Number(p.adminLevel || 0) >= 1) {
                send(p, 'client:admin:setEvents', { events, members });
            }
        });
    } catch (e) {
        console.error('[ADMIN EXTRA] Ошибка обновления мероприятий:', e);
    }
}
async function writeExtraAdminLog(player, action, details) {
    try {
        await db.query(
            'INSERT INTO admin_logs (admin_id, admin_name, action, details) VALUES (?, ?, ?, ?)',
            [Number(player.id), String(player.name || 'Unknown'),
             String(action).slice(0, 64), String(details || '').slice(0, 255)]
        );
    } catch (e) {
        console.error('[ADMIN EXTRA] Ошибка записи лога:', e);
    }
}

function createZoneShape(zone) {
    try {
        const shape = mp.colshapes.newSphere(
            Number(zone.x), Number(zone.y), Number(zone.z), Number(zone.radius)
        );
        zoneShapes.set(Number(zone.id), shape);
    } catch (e) {
        console.error('[ADMIN EXTRA] Ошибка создания зелёной зоны:', e);
    }
}

function removeZoneShape(id) {
    const shape = zoneShapes.get(Number(id));
    if (shape) {
        try { shape.destroy(); } catch (e) {}
        zoneShapes.delete(Number(id));
    }
}

mp.events.add('server:admin:getMap', async (player) => {
    if (!admin(player, 1)) return;
    await ready;

    const players = [];
    mp.players.forEach(p => {
        const pos = p.position;
        players.push({
            id: p.id,
            name: p.name,
            x: Number(pos.x.toFixed(2)),
            y: Number(pos.y.toFixed(2)),
            z: Number(pos.z.toFixed(2)),
            dimension: p.dimension,
            health: Math.round(p.health),
            factionId: p.factionId || 0
        });
    });

    send(player, 'client:admin:setMap', {
        players,
        zones: Array.from(zones.values())
    });
});

mp.events.add('server:admin:mapTeleport', (player, targetId) => {
    if (!admin(player, 2)) return;

    let target = null;
    mp.players.forEach(p => {
        if (Number(p.id) === Number(targetId)) target = p;
    });

    if (!target) return player.outputChatBox('!{#ef4444}Игрок не найден.');

    const pos = target.position;
    player.dimension = target.dimension;
    player.position = new mp.Vector3(pos.x + 1.5, pos.y, pos.z);
    player.outputChatBox('!{#10b981}Вы телепортированы к игроку ' + target.name + '.');
});

mp.events.add('server:admin:getEvents', async (player) => {
    if (!admin(player, 1)) return;
    await ready;

    const [events] = await db.query(
        'SELECT * FROM admin_events ORDER BY id DESC LIMIT 100'
    );

    const [members] = await db.query(
        'SELECT event_id, account_id, player_name FROM admin_event_members ORDER BY player_name'
    );

    send(player, 'client:admin:setEvents', { events, members });
});

mp.events.add('server:admin:eventAction', async (player, action, id, title, description) => {
    if (!admin(player, 4)) return;
    await ready;

    try {
        let eventId = Number(id);

        if (action === 'create') {
            const cleanTitle = String(title || '').trim().slice(0, 100);
            const cleanDescription = String(description || '').trim().slice(0, 2000);

            if (cleanTitle.length < 3)
                return player.outputChatBox('!{#ef4444}Название должно содержать минимум 3 символа.');

            const [insertResult] = await db.query(
                'INSERT INTO admin_events (title, description, created_by) VALUES (?, ?, ?)',
                [cleanTitle, cleanDescription, player.name]
            );
            eventId = Number(insertResult.insertId);
        } else if (action === 'start' || action === 'finish' || action === 'delete') {
            if (!Number.isInteger(eventId) || eventId < 1) return;

            if (action === 'start') {
                await db.query(
                    "UPDATE admin_events SET status='active', started_at=NOW() WHERE id=?",
                    [eventId]
                );
            } else if (action === 'finish') {
                await db.query(
                    "UPDATE admin_events SET status='finished', ended_at=NOW() WHERE id=?",
                    [eventId]
                );
            } else {
                await db.query('DELETE FROM admin_event_members WHERE event_id=?', [eventId]);
                await db.query('DELETE FROM admin_events WHERE id=?', [eventId]);
            }
        } else {
            return;
        }

        await writeExtraAdminLog(player, 'event_' + action, 'Мероприятие #' + eventId);

        player.outputChatBox('!{#10b981}Действие с мероприятием выполнено.');
        await refreshAdminEventLists();
    } catch (e) {
        console.error('[ADMIN EXTRA] eventAction:', e);
        player.outputChatBox('!{#ef4444}Ошибка управления мероприятием.');
    }
});

mp.events.addCommand('tpmp', async (player) => {
    await ready;
    const [rows] = await db.query(
        "SELECT id, title FROM admin_events WHERE status='active' ORDER BY id DESC LIMIT 1"
    );

    if (!rows.length) return player.outputChatBox('!{#ef4444}Сейчас нет активного мероприятия.');
    if (!player.accountId) return;

    await db.query(
        'INSERT IGNORE INTO admin_event_members (event_id, account_id, player_name) VALUES (?, ?, ?)',
        [rows[0].id, player.accountId, player.name]
    );

    player.outputChatBox('!{#10b981}Вы записаны на мероприятие: ' + rows[0].title);
    await refreshAdminEventLists();
});

mp.events.addCommand('nomp', async (player) => {
    await ready;
    if (!player.accountId) return;

    await db.query(
        `DELETE m FROM admin_event_members m
         INNER JOIN admin_events e ON e.id=m.event_id
         WHERE m.account_id=? AND e.status='active'`,
        [player.accountId]
    );

    player.outputChatBox('!{#f59e0b}Вы покинули мероприятие.');
    await refreshAdminEventLists();
});

mp.events.add('server:admin:worldAction', async (player, action, value) => {
    if (!admin(player, 4)) return;
    await ready;

    try {
        if (action === 'time') {
            const hour = Number(value);
            if (!Number.isInteger(hour) || hour < 0 || hour > 23)
                return player.outputChatBox('!{#ef4444}Час должен быть от 0 до 23.');

            autoMoscowTime = false;
            mp.world.time.set(hour, 0, 0);
            player.outputChatBox('!{#f59e0b}Автоматическое московское время отключено. Установлено ' + hour + ':00.');
        } else if (action === 'autoTime') {
            autoMoscowTime = String(value) === 'true';
            if (autoMoscowTime) syncMoscowTime();
            player.outputChatBox(autoMoscowTime
                ? '!{#10b981}Синхронизация с московским временем включена.'
                : '!{#f59e0b}Автоматическое время отключено.');
        } else if (action === 'weather') {
            const weather = String(value || '').toUpperCase();
            const allowed = ['EXTRASUNNY','CLEAR','CLOUDS','OVERCAST','RAIN','THUNDER','FOGGY','SMOG','XMAS','SNOW'];

            if (!allowed.includes(weather))
                return player.outputChatBox('!{#ef4444}Недопустимая погода.');

            mp.world.weather = weather;
        } else if (action === 'blackout') {
            blackoutEnabled = String(value) === 'true';
            mp.world.blackout.enabled = blackoutEnabled;
        } else {
            return;
        }

        await writeExtraAdminLog(player, 'world_' + action, String(value));

        player.outputChatBox('!{#10b981}Настройки мира обновлены.');
    } catch (e) {
        console.error('[ADMIN EXTRA] worldAction:', e);
        player.outputChatBox('!{#ef4444}Не удалось изменить настройки мира.');
    }
});

mp.events.add('server:admin:zoneAction', async (player, action, id, dataJson) => {
    if (!admin(player, 4)) return;
    await ready;

    try {
        if (action === 'create') {
            let data;
            try { data = JSON.parse(String(dataJson || '{}')); } catch (e) { return; }

            const name = String(data.name || '').trim().slice(0, 64);
            const x = Number(data.x), y = Number(data.y), z = Number(data.z);
            const radius = Number(data.radius);

            if (!name || ![x,y,z,radius].every(Number.isFinite) || radius < 2 || radius > 500)
                return player.outputChatBox('!{#ef4444}Проверь название, координаты и радиус зоны.');

            const [result] = await db.query(
                'INSERT INTO admin_green_zones (name,x,y,z,radius,enabled) VALUES (?,?,?,?,?,1)',
                [name,x,y,z,radius]
            );

            const zone = { id: result.insertId, name, x, y, z, radius, enabled: 1 };
            zones.set(Number(zone.id), zone);
            createZoneShape(zone);
        } else if (action === 'toggle') {
            const zoneId = Number(id);
            const zone = zones.get(zoneId);
            if (!zone) return;

            zone.enabled = Number(zone.enabled) ? 0 : 1;
            await db.query('UPDATE admin_green_zones SET enabled=? WHERE id=?', [zone.enabled, zoneId]);

            removeZoneShape(zoneId);
            if (Number(zone.enabled)) createZoneShape(zone);
        } else if (action === 'delete') {
            const zoneId = Number(id);
            if (!zones.has(zoneId)) return;

            removeZoneShape(zoneId);
            zones.delete(zoneId);
            await db.query('DELETE FROM admin_green_zones WHERE id=?', [zoneId]);
        } else {
            return;
        }

        await writeExtraAdminLog(player, 'green_zone_' + action, String(id || ''));

        const [rows] = await db.query('SELECT * FROM admin_green_zones ORDER BY id');
        send(player, 'client:admin:setMap', buildAdminMapData());
        player.outputChatBox('!{#10b981}Зелёные зоны обновлены.');
    } catch (e) {
        console.error('[ADMIN EXTRA] zoneAction:', e);
        player.outputChatBox('!{#ef4444}Ошибка управления зелёной зоной.');
    }
});

mp.events.add('playerEnterColshape', (player, shape) => {
    for (const [id, zoneShape] of zoneShapes) {
        if (shape === zoneShape) {
            player.setVariable('inGreenZone', true);
            player.setVariable('greenZoneId', id);
            break;
        }
    }
});

mp.events.add('playerExitColshape', (player, shape) => {
    for (const [id, zoneShape] of zoneShapes) {
        if (shape === zoneShape && Number(player.getVariable('greenZoneId')) === id) {
            player.setVariable('inGreenZone', false);
            player.setVariable('greenZoneId', 0);
            break;
        }
    }
});

mp.events.add('server:admin:getLogs', async (player) => {
    if (!admin(player, 1)) return;
    await ready;

    try {
        const [rows] = await db.query(
            'SELECT id, admin_id, admin_name, action, details, created_at FROM admin_logs ORDER BY id DESC LIMIT 200'
        );
        send(player, 'client:admin:setLogs', rows);
    } catch (e) {
        console.error('[ADMIN EXTRA] getLogs:', e);
    }
});





