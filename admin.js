const db = require('./db');

const ADMIN_RANKS = {
    1: 'Хелпер',
    2: 'Модератор',
    3: 'Администратор',
    4: 'Ст. Администратор',
    5: 'Владелец'
};

// Автосоздание таблиц банов и логов
db.query(`
    CREATE TABLE IF NOT EXISTS bans (
        id INT AUTO_INCREMENT PRIMARY KEY,
        account_id INT NOT NULL,
        login VARCHAR(32) NOT NULL,
        admin_name VARCHAR(64) NOT NULL,
        reason VARCHAR(255) NOT NULL,
        expires_at BIGINT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
`).catch((err) => console.error('[ADMIN] Ошибка создания таблицы bans:', err));

db.query(`
    CREATE TABLE IF NOT EXISTS admin_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        admin_id INT NOT NULL,
        admin_name VARCHAR(64) NOT NULL,
        action VARCHAR(64) NOT NULL,
        details VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
`).catch((err) => console.error('[ADMIN] Ошибка создания таблицы admin_logs:', err));

// ================= ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ =================

function checkAdmin(player, minLevel) {
    if (!player.adminLevel || player.adminLevel < minLevel) {
        if (global.notify) {
            global.notify(player, 'error', 'Доступ запрещён', `Нужен ${minLevel} уровень админки.`);
        } else {
            player.outputChatBox(`!{#ff2a4b}[Admin] Недостаточно прав (нужен ${minLevel}+ уровень).`);
        }
        return false;
    }
    return true;
}

function findPlayer(idStr, fallback = null) {
    if (idStr === undefined || idStr === null || idStr === '') return fallback;
    const id = parseInt(idStr, 10);
    if (isNaN(id)) return null;
    const target = mp.players.at(id);
    return (target && mp.players.exists(target)) ? target : null;
}

function canPunish(admin, target) {
    if (!admin || !target) return false;

    if (admin === target) {
        admin.outputChatBox('!{#ff2a4b}[Admin] Нельзя применять это действие к самому себе.');
        return false;
    }

    const adminLevel = Number(admin.adminLevel || 0);
    const targetLevel = Number(target.adminLevel || 0);

    if (targetLevel >= adminLevel && adminLevel < 5) {
        admin.outputChatBox('!{#ff2a4b}[Admin] Вы не можете применить это к администратору равного или высшего уровня.');
        return false;
    }

    return true;
}

function broadcastAdmins(msg) {
    mp.players.forEach((p) => {
        if (p.adminLevel && p.adminLevel >= 1) {
            p.outputChatBox(msg);
        }
    });
}

function logAdmin(admin, action, details) {
    if (!admin || !admin.accountId) return;
    db.query(
        'INSERT INTO admin_logs (admin_id, admin_name, action, details) VALUES (?, ?, ?, ?)',
        [admin.accountId, admin.name, action, String(details).slice(0, 250)]
    ).catch(() => {});
}

// ================= УРОВЕНЬ 1: ХЕЛПЕР =================

mp.events.addCommand('ahelp', (player) => {
    if (!checkAdmin(player, 1)) return;
    const lvl = player.adminLevel;
    player.outputChatBox(`!{#ff2a4b}=== Plitkoklad RP Admin (${ADMIN_RANKS[lvl] || lvl} | ур. ${lvl}) ===`);
    player.outputChatBox('!{#e5e7eb}[1] /a, /admins, /ans [id] [текст], /stats [id], /hp, /armour, /slap, /goto');
    if (lvl >= 2) player.outputChatBox('!{#e5e7eb}[2] /tp [x y z], /gethere, /freeze, /unfreeze, /mute [id мин прич], /unmute, /kick, /fixveh, /delveh');
    if (lvl >= 3) player.outputChatBox('!{#e5e7eb}[3] /ban [id дни прич], /unban [логин], /arez [id], /setdim [id dim], /invis, /god');
    if (lvl >= 4) player.outputChatBox('!{#e5e7eb}[4] /veh [модель], /givegun [id оружие патроны], /ao [текст], /settime, /setweather, /skin');
    if (lvl >= 5) player.outputChatBox('!{#e5e7eb}[5] /setadmin [id] [0-5]');
});

// Админ-чат: /a [текст]
mp.events.addCommand('a', (player, fullText) => {
    if (!checkAdmin(player, 1)) return;
    if (!fullText) return player.outputChatBox('!{#ff2a4b}Использование: /a [сообщение]');
    const rank = ADMIN_RANKS[player.adminLevel] || 'Admin';
    broadcastAdmins(`!{#ff2a4b}[A] ${rank} ${player.name} [${player.id}]: !{#ffffff}${fullText}`);
});

// Список админов онлайн: /admins
mp.events.addCommand('admins', (player) => {
    if (!checkAdmin(player, 1)) return;
    player.outputChatBox('!{#ff2a4b}=== Администрация в сети ===');
    let count = 0;
    mp.players.forEach((p) => {
        if (p.adminLevel && p.adminLevel >= 1) {
            count++;
            player.outputChatBox(`!{#e5e7eb}- ${p.name} [${p.id}] | ${ADMIN_RANKS[p.adminLevel] || p.adminLevel} (${p.adminLevel} ур.)`);
        }
    });
    if (count === 0) player.outputChatBox('!{#9ca3af}Никого нет в сети.');
});

// Ответ на репорт / личное сообщение от админа: /ans [id] [текст]
mp.events.addCommand('ans', (player, fullText, idStr, ...msgArr) => {
    if (!checkAdmin(player, 1)) return;
    const target = findPlayer(idStr);
    const text = msgArr.join(' ').trim();
    if (!target || !text) return player.outputChatBox('!{#ff2a4b}Использование: /ans [id] [ответ]');

    target.outputChatBox(`!{#f59e0b}[Ответ от ${player.name}]: !{#ffffff}${text}`);
    broadcastAdmins(`!{#f59e0b}[A] ${player.name} ответил ${target.name} [${target.id}]: !{#ffffff}${text}`);
    logAdmin(player, 'ans', `-> ${target.name}: ${text}`);
});

// Статистика игрока: /stats [id]
mp.events.addCommand('stats', (player, fullText, idStr) => {
    if (!checkAdmin(player, 1)) return;
    const target = findPlayer(idStr, player);
    if (!target) return player.outputChatBox('!{#ff2a4b}[Admin] Игрок не найден.');

    const cash = target.getVariable('money') || 0;
    const bank = target.getVariable('bank') || 0;
    player.outputChatBox(`!{#ff2a4b}=== Статистика ${target.name} [${target.id}] (#${target.accountId || 0}) ===`);
    player.outputChatBox(`!{#e5e7eb}HP: ${Math.round(target.health)} | Броня: ${Math.round(target.armour)} | Dim: ${target.dimension}`);
    player.outputChatBox(`!{#e5e7eb}Наличные: $${cash.toLocaleString('ru-RU')} | Банк: $${bank.toLocaleString('ru-RU')} | Фракция: ${target.factionId || 0} (ранг ${target.factionRank || 0})`);
});

// /hp [id] [кол-во]
mp.events.addCommand('hp', (player, fullText, idStr, amountStr) => {
    if (!checkAdmin(player, 1)) return;
    const target = findPlayer(idStr, player);
    if (!target) return player.outputChatBox('!{#ff2a4b}[Admin] Игрок не найден.');

    const parsed = parseInt(amountStr, 10);
    const hp = isNaN(parsed) ? 100 : Math.max(0, Math.min(100, parsed));
    target.health = hp;
    player.outputChatBox(`!{#10b981}[Admin] Вы установили ${hp} HP игроку ${target.name} [${target.id}].`);
});

// /armour [id] [кол-во]
mp.events.addCommand('armour', (player, fullText, idStr, amountStr) => {
    if (!checkAdmin(player, 1)) return;
    const target = findPlayer(idStr, player);
    if (!target) return player.outputChatBox('!{#ff2a4b}[Admin] Игрок не найден.');

    const parsed = parseInt(amountStr, 10);
    const arm = isNaN(parsed) ? 100 : Math.max(0, Math.min(100, parsed));
    target.armour = arm;
    player.outputChatBox(`!{#10b981}[Admin] Вы установили ${arm} брони игроку ${target.name} [${target.id}].`);
});

// /slap [id] — подкинуть игрока вверх
mp.events.addCommand('slap', (player, fullText, idStr) => {
    if (!checkAdmin(player, 1)) return;
    const target = findPlayer(idStr);
    if (!target) return player.outputChatBox('!{#ff2a4b}Использование: /slap [id]');
    if (!canPunish(player, target)) return;

    const p = target.position;
    target.position = new mp.Vector3(p.x, p.y, p.z + 4.5);
    player.outputChatBox(`!{#f59e0b}[Admin] Вы подкинули игрока ${target.name} [${target.id}].`);
});

// /goto [id] — телепорт к игроку
mp.events.addCommand('goto', (player, fullText, idStr) => {
    if (!checkAdmin(player, 1)) return;
    const target = findPlayer(idStr);
    if (!target) return player.outputChatBox('!{#ff2a4b}Использование: /goto [id]');

    const pos = target.position;
    player.dimension = target.dimension;
    player.position = new mp.Vector3(pos.x + 1.5, pos.y, pos.z);
    player.outputChatBox(`!{#10b981}[Admin] Вы телепортировались к ${target.name} [${target.id}].`);
});

// ================= УРОВЕНЬ 2: МОДЕРАТОР =================

// /tp [x] [y] [z]
mp.events.addCommand('tp', (player, fullText, x, y, z) => {
    if (!checkAdmin(player, 2)) return;
    const px = parseFloat(x), py = parseFloat(y), pz = parseFloat(z);
    if (isNaN(px) || isNaN(py) || isNaN(pz)) {
        return player.outputChatBox('!{#ff2a4b}Использование: /tp [x] [y] [z]');
    }
    player.position = new mp.Vector3(px, py, pz);
    player.outputChatBox('!{#10b981}[Admin] Телепортация выполнена.');
});

// /gethere [id]
mp.events.addCommand('gethere', (player, fullText, idStr) => {
    if (!checkAdmin(player, 2)) return;
    const target = findPlayer(idStr);
    if (!target) return player.outputChatBox('!{#ff2a4b}Использование: /gethere [id]');

    const pos = player.position;
    target.dimension = player.dimension;
    target.position = new mp.Vector3(pos.x + 1.5, pos.y, pos.z);
    player.outputChatBox(`!{#10b981}[Admin] Игрок ${target.name} [${target.id}] телепортирован к вам.`);
    target.outputChatBox(`!{#f59e0b}[Admin] Администратор ${player.name} телепортировал вас к себе.`);
});

// /freeze [id] и /unfreeze [id]
mp.events.addCommand('freeze', (player, fullText, idStr) => {
    if (!checkAdmin(player, 2)) return;
    const target = findPlayer(idStr);
    if (!target) return player.outputChatBox('!{#ff2a4b}Использование: /freeze [id]');
    if (!canPunish(player, target)) return;

    target.call('client:setFreeze', [true]);
    player.outputChatBox(`!{#f59e0b}[Admin] Вы заморозили ${target.name} [${target.id}].`);
    target.outputChatBox(`!{#ff2a4b}[Admin] Администратор ${player.name} заморозил вас.`);
});

mp.events.addCommand('unfreeze', (player, fullText, idStr) => {
    if (!checkAdmin(player, 2)) return;
    const target = findPlayer(idStr);
    if (!target) return player.outputChatBox('!{#ff2a4b}Использование: /unfreeze [id]');

    target.call('client:setFreeze', [false]);
    player.outputChatBox(`!{#10b981}[Admin] Вы разморозили ${target.name} [${target.id}].`);
    target.outputChatBox(`!{#10b981}[Admin] Администратор ${player.name} разморозил вас.`);
});

// /mute [id] [минуты] [причина] и /unmute [id]
mp.events.addCommand('mute', async (player, fullText, idStr, minStr, ...reasonArr) => {
    if (!checkAdmin(player, 2)) return;
    const target = findPlayer(idStr);
    const mins = parseInt(minStr, 10);
    const reason = reasonArr.join(' ').trim() || 'Нарушение правил чата';
    if (!target || isNaN(mins) || mins < 1 || mins > 1440) {
        return player.outputChatBox('!{#ff2a4b}Использование: /mute [id] [минуты 1-1440] [причина]');
    }
    if (!canPunish(player, target)) return;

    if (!target.accountId) return;
    const muteUntil = Date.now() + mins * 60 * 1000;
    await db.query(
        `INSERT INTO player_mutes (account_id, muted_until, admin_name, reason)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE muted_until = VALUES(muted_until),
         admin_name = VALUES(admin_name), reason = VALUES(reason)`,
        [target.accountId, muteUntil, player.name, reason]
    );
    target.muteUntil = muteUntil;
    broadcastAdmins(`!{#ff2a4b}[Admin] ${player.name} выдал мут ${target.name} [${target.id}] на ${mins} мин. Причина: ${reason}`);
    target.outputChatBox(`!{#ff2a4b}[Мут] Администратор ${player.name} заблокировал вам чат на ${mins} мин. Причина: ${reason}`);
    logAdmin(player, 'mute', `${target.name} (${mins}m): ${reason}`);
});

mp.events.addCommand('unmute', async (player, fullText, idStr) => {
    if (!checkAdmin(player, 2)) return;
    const target = findPlayer(idStr);
    if (!target) return player.outputChatBox('!{#ff2a4b}Использование: /unmute [id]');

    if (!target.accountId) return;
    await db.query('DELETE FROM player_mutes WHERE account_id = ?', [target.accountId]);
    target.muteUntil = 0;
    player.outputChatBox(`!{#10b981}[Admin] Вы сняли мут с ${target.name} [${target.id}].`);
    target.outputChatBox(`!{#10b981}[Мут] Администратор ${player.name} снял с вас блокировку чата.`);
});

// /kick [id] [причина]
mp.events.addCommand('kick', (player, fullText, idStr, ...reasonArr) => {
    if (!checkAdmin(player, 2)) return;
    const target = findPlayer(idStr);
    if (!target) return player.outputChatBox('!{#ff2a4b}Использование: /kick [id] [причина]');
    if (!canPunish(player, target)) return;

    const reason = reasonArr.join(' ').trim() || 'Нарушение правил';
    logAdmin(player, 'kick', `${target.name}: ${reason}`);
    broadcastAdmins(`!{#ff2a4b}[Admin] ${player.name} кикнул ${target.name} [${target.id}]. Причина: ${reason}`);
    target.kick(reason);
});

// /fixveh — починить транспорт
mp.events.addCommand('fixveh', (player) => {
    if (!checkAdmin(player, 2)) return;
    if (!player.vehicle) return player.outputChatBox('!{#ff2a4b}[Admin] Вы должны находиться в транспорте.');
    player.vehicle.repair();
    player.outputChatBox('!{#10b981}[Admin] Транспорт отремонтирован.');
});

// /delveh — удалить транспорт, в котором сидишь (или ближайший в 5м)
mp.events.addCommand('delveh', (player) => {
    if (!checkAdmin(player, 2)) return;
    let veh = player.vehicle;
    if (!veh) {
        let minD = 5.0;
        mp.vehicles.forEachInRange(player.position, minD, (v) => {
            const d = v.dist(player.position);
            if (d < minD) { minD = d; veh = v; }
        });
    }
    if (!veh || !mp.vehicles.exists(veh)) return player.outputChatBox('!{#ff2a4b}[Admin] Рядом нет транспорта.');
    veh.destroy();
    player.outputChatBox('!{#10b981}[Admin] Транспорт удалён.');
});

// ================= УРОВЕНЬ 3: АДМИНИСТРАТОР =================

// /ban [id] [дни] [причина]
mp.events.addCommand('ban', async (player, fullText, idStr, daysStr, ...reasonArr) => {
    if (!checkAdmin(player, 3)) return;
    const target = findPlayer(idStr);
    const days = parseInt(daysStr, 10);
    const reason = reasonArr.join(' ').trim() || 'Нарушение правил сервера';

    if (!target || !target.accountId || isNaN(days) || days < 1 || days > 3650) {
        return player.outputChatBox('!{#ff2a4b}Использование: /ban [id] [дни 1-3650] [причина]');
    }
    if (!canPunish(player, target)) return;

    const expiresAt = Date.now() + days * 24 * 60 * 60 * 1000;
    try {
        const [acc] = await db.query('SELECT login FROM accounts WHERE id = ? LIMIT 1', [target.accountId]);
        const login = acc.length ? acc[0].login : target.name;

        await db.query(
            'INSERT INTO bans (account_id, login, admin_name, reason, expires_at) VALUES (?, ?, ?, ?, ?)',
            [target.accountId, login, player.name, reason, expiresAt]
        );
        logAdmin(player, 'ban', `${target.name} (${days}d): ${reason}`);
        broadcastAdmins(`!{#ff2a4b}[BAN] ${player.name} забанил ${target.name} на ${days} дн. Причина: ${reason}`);
        target.kick(`Вы забанены на ${days} дн. Администратор: ${player.name}. Причина: ${reason}`);
    } catch (err) {
        console.error('[ADMIN] Ошибка бана:', err);
        player.outputChatBox('!{#ff2a4b}[Admin] Ошибка при записи бана в БД.');
    }
});

// /unban [логин]
mp.events.addCommand('unban', async (player, fullText, login) => {
    if (!checkAdmin(player, 3)) return;
    if (!login) return player.outputChatBox('!{#ff2a4b}Использование: /unban [логин]');

    try {
        const [res] = await db.query('DELETE FROM bans WHERE login = ?', [login.trim()]);
        if (res.affectedRows === 0) {
            return player.outputChatBox(`!{#f59e0b}[Admin] Активный бан для логина "${login}" не найден.`);
        }
        logAdmin(player, 'unban', login);
        player.outputChatBox(`!{#10b981}[Admin] Аккаунт ${login} разбанен.`);
    } catch (err) {
        console.error('[ADMIN] Ошибка разбана:', err);
    }
});

// /arez [id] — мгновенно поднять игрока (без 5-сек анимации)
mp.events.addCommand('arez', async (player, fullText, idStr) => {
    if (!checkAdmin(player, 3)) return;

    const target = findPlayer(idStr, player);
    if (!target) return player.outputChatBox('!{#ff2a4b}[Admin] Игрок не найден.');

    const pos = new mp.Vector3(target.position.x, target.position.y, target.position.z);
    const death = require('./death');
    const revived = await death.revivePlayer(target, pos);

    if (!revived) {
        return player.outputChatBox('!{#ff2a4b}[Admin] Не удалось воскресить игрока.');
    }

    player.outputChatBox(`!{#10b981}[Admin] Вы воскресили игрока ${target.name} [${target.id}].`);
    target.outputChatBox(`!{#10b981}[Admin] Администратор ${player.name} воскресил вас.`);
});

// /setdim [id] [измерение]
mp.events.addCommand('setdim', (player, fullText, idStr, dimStr) => {
    if (!checkAdmin(player, 3)) return;
    const target = findPlayer(idStr, player);
    const dim = parseInt(dimStr, 10);
    if (!target || isNaN(dim) || dim < 0) return player.outputChatBox('!{#ff2a4b}Использование: /setdim [id] [0+]');

    target.dimension = dim;
    player.outputChatBox(`!{#10b981}[Admin] Измерение игрока ${target.name} изменено на ${dim}.`);
});

// /invis — невидимость
mp.events.addCommand('invis', (player) => {
    if (!checkAdmin(player, 3)) return;
    player.alpha = player.alpha === 0 ? 255 : 0;
    const state = player.alpha === 0 ? 'включена' : 'выключена';
    player.outputChatBox(`!{#10b981}[Admin] Невидимость ${state}.`);
});

// /god — режим бессмертия
mp.events.addCommand('god', (player) => {
    if (!checkAdmin(player, 3)) return;
    player.godMode = !player.godMode;
    player.call('client:setGodMode', [player.godMode]);
    player.outputChatBox(`!{#10b981}[Admin] Режим бессмертия ${player.godMode ? 'включён' : 'выключен'}.`);
});

// ================= УРОВЕНЬ 4: СТ. АДМИНИСТРАТОР =================

// /givegun [id] [оружие] [патроны]
mp.events.addCommand('givegun', (player, fullText, idStr, weaponName, ammoStr) => {
    if (!checkAdmin(player, 4)) return;
    const target = findPlayer(idStr);
    const ammo = parseInt(ammoStr, 10) || 120;
    if (!target || !weaponName) {
        return player.outputChatBox('!{#ff2a4b}Использование: /givegun [id] [weapon_pistol / weapon_carbinerifle] [патроны]');
    }

    const wName = weaponName.startsWith('weapon_') ? weaponName : `weapon_${weaponName}`;
    target.giveWeapon(mp.joaat(wName), ammo);
    player.outputChatBox(`!{#10b981}[Admin] Вы выдали ${wName} (${ammo} патр.) игроку ${target.name}.`);
    logAdmin(player, 'givegun', `${target.name}: ${wName} x${ammo}`);
});

// /ao [текст] — глобальное объявление на весь сервер
mp.events.addCommand('ao', (player, fullText) => {
    if (!checkAdmin(player, 4)) return;
    if (!fullText) return player.outputChatBox('!{#ff2a4b}Использование: /ao [текст объявления]');
    mp.players.forEach((p) => {
        p.outputChatBox(`!{#ff2a4b}[Plitkoklad RP | Объявление] ${player.name}: !{#ffffff}${fullText}`);
    });
});

// /settime [час 0-23]
mp.events.addCommand('settime', (player, fullText, hourStr) => {
    if (!checkAdmin(player, 4)) return;
    const h = parseInt(hourStr, 10);
    if (isNaN(h) || h < 0 || h > 23) return player.outputChatBox('!{#ff2a4b}Использование: /settime [0-23]');
    mp.world.time.set(h, 0, 0);
    broadcastAdmins(`!{#10b981}[Admin] ${player.name} установил время сервера: ${h}:00.`);
});

// /setweather [EXTRASUNNY | CLEAR | RAIN | THUNDER | FOGGY | XMAS]
mp.events.addCommand('setweather', (player, fullText, weather) => {
    if (!checkAdmin(player, 4)) return;
    if (!weather) return player.outputChatBox('!{#ff2a4b}Использование: /setweather [EXTRASUNNY / CLEAR / RAIN / THUNDER / FOGGY / XMAS]');
    mp.world.weather = weather.toUpperCase();
    broadcastAdmins(`!{#10b981}[Admin] ${player.name} сменил погоду на ${weather.toUpperCase()}.`);
});

// /skin [id] [модель]
mp.events.addCommand('skin', (player, fullText, idStr, model) => {
    if (!checkAdmin(player, 4)) return;
    const target = findPlayer(idStr);
    if (!target || !model) return player.outputChatBox('!{#ff2a4b}Использование: /skin [id] [название_модели]');
    target.model = mp.joaat(model);
    player.outputChatBox(`!{#10b981}[Admin] Скин игрока ${target.name} изменён на ${model}.`);
});

// ================= УРОВЕНЬ 5: ВЛАДЕЛЕЦ =================

// /setadmin [id] [0-5]
mp.events.addCommand('setadmin', async (player, fullText, idStr, levelStr) => {
    if (!checkAdmin(player, 5)) return;
    const target = findPlayer(idStr);
    const level = parseInt(levelStr, 10);
    if (!target || !target.accountId || !Number.isInteger(level) || level < 0 || level > 5) {
        return player.outputChatBox('!{#ff2a4b}Использование: /setadmin [id] [0-5]');
    }
    if (target === player) {
        return player.outputChatBox('!{#ff2a4b}Нельзя изменять собственный уровень администрации.');
    }

    const currentTargetLevel = Number(target.adminLevel || 0);
    const currentAdminLevel = Number(player.adminLevel || 0);

    if (currentTargetLevel >= currentAdminLevel) {
        return player.outputChatBox('[ADMIN] Нельзя изменять уровень равного или старшего администратора.');
    }
    if (level >= currentAdminLevel) {
        return player.outputChatBox('[ADMIN] Нельзя назначить уровень равный или выше собственного.');
    }
    target.adminLevel = level;
    await db.query('UPDATE accounts SET admin_level = ? WHERE id = ?', [level, target.accountId]);
    target.call('client:setAdminLevel', [level]);
    logAdmin(player, 'setadmin', `${target.name} -> lvl ${level}`);

    const rName = ADMIN_RANKS[level] || 'Игрок';
    player.outputChatBox(`!{#10b981}[Admin] Игроку ${target.name} [${target.id}] назначен уровень ${level} (${rName}).`);
    target.outputChatBox(`!{#ff2a4b}[Admin] Вам назначен ${level} уровень прав администратора (${rName}).`);
});
// ================= NOCLIP (F2) И ТЕЛЕПОРТ ПО МЕТКЕ (/tpm) =================

mp.events.add('server:toggleNoClip', (player) => {
    if (!player.adminLevel || player.adminLevel < 2) return;

    player.noClip = !player.noClip;
    player.alpha = player.noClip ? 0 : 255;
    player.call('client:setNoClip', [player.noClip]);

    const status = player.noClip ? 'включён' : 'выключен';
    if (global.notify) {
        global.notify(player, 'info', 'NoClip', `Режим полёта ${status}.`, 2500);
    } else {
        player.outputChatBox(`!{#38bdf8}[Admin] NoClip ${status}.`);
    }
});

// /tpm — телепорт на метку карты (уровень 2+)
mp.events.addCommand('tpm', (player) => {
    if (!checkAdmin(player, 2)) return;
    player.call('client:tpWaypoint');
});
// /testprop [модель] — заспавнить объект под ногами и выровнять через SGR
mp.events.addCommand('testprop', (player, fullText, model) => {
    if (!checkAdmin(player, 2)) return;
    const propName = model || 'prop_cs_burger_01';
    const pos = player.position;
    const obj = mp.objects.new(mp.joaat(propName), new mp.Vector3(pos.x + 1.0, pos.y, pos.z));
    obj.setVariable('sgr', true);
    obj.setVariable('sgrSide', false);
    player.outputChatBox(`!{#10b981}[SGR] Объект ${propName} создан.`);
});
// /cl [компонент] [drawable] [texture] — примерить одежду
// Компоненты: 11 - верх, 4 - штаны, 6 - обувь, 3 - торс (руки), 8 - майка
mp.events.addCommand('cl', (player, fullText, comp, draw, tex) => {
    if (!checkAdmin(player, 2)) return;
    player.setClothes(parseInt(comp) || 11, parseInt(draw) || 0, parseInt(tex) || 0, 2);
    player.outputChatBox(`!{#10b981}[Одежда] Компонент: ${comp}, Drawable: ${draw}, Texture: ${tex}`);
});

// /pr [слот] [drawable] [texture] — примерить пропы (0 - шапки, 1 - очки)
mp.events.addCommand('pr', (player, fullText, slot, draw, tex) => {
    if (!checkAdmin(player, 2)) return;
    player.setProp(parseInt(slot) || 0, parseInt(draw) || 0, parseInt(tex) || 0);
    player.outputChatBox(`!{#10b981}[Проп] Слот: ${slot}, Drawable: ${draw}, Texture: ${tex}`);
});
mp.events.addCommand('maxcl', (player) => {
    if (!checkAdmin(player, 2)) return;
    player.call('client:getMaxClothes');
});

mp.events.add('server:maxClothesResult', (player, linesJson) => {
    try {
        const lines = JSON.parse(linesJson);
        lines.forEach((line) => player.outputChatBox(line));
    } catch {}
});

// ================= ADMIN PANEL: ONLINE PLAYERS =================
mp.events.add('server:admin:getPlayers', (player) => {
    if (!player.adminLevel || player.adminLevel < 1) return;

    const players = [];
    mp.players.forEach((p) => {
        players.push({
            id: p.id,
            name: p.name,
            accountId: p.accountId || 0,
            adminLevel: p.adminLevel || 0,
            health: Math.round(p.health),
            armour: Math.round(p.armour),
            dimension: p.dimension,
            money: p.getVariable('money') || 0,
            bank: p.getVariable('bank') || 0,
            factionId: p.factionId || 0,
            factionRank: p.factionRank || 0
        });
    });

    player.call('client:admin:setPlayers', [JSON.stringify(players)]);
});
// ================= END ADMIN PANEL =================


// ================= ADMIN PANEL: PLAYER ACTIONS =================
db.query(`
    CREATE TABLE IF NOT EXISTS admin_warnings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        account_id INT NOT NULL,
        player_name VARCHAR(64) NOT NULL,
        admin_name VARCHAR(64) NOT NULL,
        reason VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
`).catch(err => console.error('[ADMIN] Ошибка создания admin_warnings:', err));

mp.events.add('server:admin:action', async (admin, action, targetId, value, reason) => {
    const target = findPlayer(targetId);
    if (!target) {
        admin.outputChatBox('!{#ff2a4b}[Admin] Игрок не найден.');
        return;
    }

    if (admin === target) {
        admin.outputChatBox('!{#ff2a4b}[Admin] Нельзя применить это действие к себе.');
        return;
    }

    const why = String(reason || 'Не указана').trim().slice(0, 250);
    let requiredLevel = 1;

    if (action === 'warn') requiredLevel = 1;
    else if (action === 'kick' || action === 'mute' || action === 'unmute') requiredLevel = 2;
    else if (action === 'ban') requiredLevel = 3;
    else return;

    if (!checkAdmin(admin, requiredLevel)) return;
    if (!canPunish(admin, target)) return;

    try {
        if (action === 'warn') {
            if (!target.accountId) return;
            await db.query(
                'INSERT INTO admin_warnings (account_id, player_name, admin_name, reason) VALUES (?, ?, ?, ?)',
                [target.accountId, target.name, admin.name, why]
            );
            target.outputChatBox(`!{#f59e0b}[Предупреждение] ${admin.name}: ${why}`);
            broadcastAdmins(`!{#f59e0b}[Admin] ${admin.name} выдал предупреждение ${target.name} [${target.id}]. Причина: ${why}`);
            logAdmin(admin, 'warn', `${target.name}: ${why}`);
        }

        if (action === 'kick') {
            logAdmin(admin, 'kick', `${target.name}: ${why}`);
            broadcastAdmins(`!{#ff2a4b}[Admin] ${admin.name} кикнул ${target.name} [${target.id}]. Причина: ${why}`);
            target.kick(why);
        }

        if (action === 'mute') {
            const mins = parseInt(value, 10);
            if (!Number.isInteger(mins) || mins < 1 || mins > 1440) {
                admin.outputChatBox('!{#ff2a4b}[Admin] Укажи срок мута от 1 до 1440 минут.');
                return;
            }
            if (!target.accountId) return;
            const muteUntil = Date.now() + mins * 60000;
            await db.query(
                `INSERT INTO player_mutes (account_id, muted_until, admin_name, reason)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE muted_until = VALUES(muted_until),
                 admin_name = VALUES(admin_name), reason = VALUES(reason)`,
                [target.accountId, muteUntil, admin.name, why]
            );
            target.muteUntil = muteUntil;
            target.outputChatBox(`!{#ff2a4b}[Мут] Вы заблокированы на ${mins} мин. Причина: ${why}`);
            broadcastAdmins(`!{#ff2a4b}[Admin] ${admin.name} выдал мут ${target.name} на ${mins} мин. Причина: ${why}`);
            logAdmin(admin, 'mute', `${target.name} (${mins}m): ${why}`);
        }

        if (action === 'unmute') {
            if (!target.accountId) return;
            await db.query('DELETE FROM player_mutes WHERE account_id = ?', [target.accountId]);
            target.muteUntil = 0;
            target.outputChatBox(`!{#10b981}[Мут] Администратор ${admin.name} снял блокировку чата.`);
            logAdmin(admin, 'unmute', target.name);
        }

        if (action === 'ban') {
            const days = parseInt(value, 10);
            if (!target.accountId || !Number.isInteger(days) || days < 1 || days > 3650) {
                admin.outputChatBox('!{#ff2a4b}[Admin] Срок бана должен быть от 1 до 3650 дней.');
                return;
            }

            const [acc] = await db.query(
                'SELECT login FROM accounts WHERE id = ? LIMIT 1',
                [target.accountId]
            );
            const login = acc.length ? acc[0].login : target.name;
            const expiresAt = Date.now() + days * 86400000;

            await db.query(
                'INSERT INTO bans (account_id, login, admin_name, reason, expires_at) VALUES (?, ?, ?, ?, ?)',
                [target.accountId, login, admin.name, why, expiresAt]
            );

            logAdmin(admin, 'ban', `${target.name} (${days}d): ${why}`);
            broadcastAdmins(`!{#ff2a4b}[BAN] ${admin.name} забанил ${target.name} на ${days} дн. Причина: ${why}`);
            target.kick(`Бан на ${days} дн. Причина: ${why}`);
        }
    } catch (err) {
        console.error('[ADMIN PANEL] Ошибка действия:', err);
        admin.outputChatBox('!{#ff2a4b}[Admin] Не удалось выполнить действие.');
    }
});
// ================= END ADMIN PANEL PLAYER ACTIONS =================

// ================= ADMIN_PANEL_REPORTS_APPEALS_HISTORY =================
db.query(`
    CREATE TABLE IF NOT EXISTS admin_reports (
        id INT AUTO_INCREMENT PRIMARY KEY,
        account_id INT NOT NULL,
        player_name VARCHAR(64) NOT NULL,
        player_id INT NOT NULL DEFAULT 0,
        message TEXT NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'open',
        admin_id INT DEFAULT NULL,
        admin_name VARCHAR(64) DEFAULT NULL,
        response TEXT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
`).catch(err => console.error('[ADMIN PANEL] reports table:', err));

db.query(`
    CREATE TABLE IF NOT EXISTS admin_appeals (
        id INT AUTO_INCREMENT PRIMARY KEY,
        account_id INT NOT NULL,
        player_name VARCHAR(64) NOT NULL,
        message TEXT NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        admin_id INT DEFAULT NULL,
        admin_name VARCHAR(64) DEFAULT NULL,
        resolution TEXT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
`).catch(err => console.error('[ADMIN PANEL] appeals table:', err));

// Сохранение репорта из существующего меню
mp.events.add('server:admin:storeReport', async (player, message) => {
    try {
        if (!player || !player.accountId || typeof message !== 'string') return;
        const clean = message.trim().slice(0, 1000);
        if (clean.length < 5) return;

        await db.query(
            'INSERT INTO admin_reports (account_id, player_name, player_id, message) VALUES (?, ?, ?, ?)',
            [player.accountId, player.name, player.id, clean]
        );
    } catch (err) {
        console.error('[ADMIN PANEL] report save:', err);
    }
});

// Получить репорты
mp.events.add('server:admin:getReports', async (admin) => {
    if (!checkAdmin(admin, 1)) return;
    try {
        const [rows] = await db.query(
            `SELECT id, account_id, player_name, player_id, message, status,
                    admin_name, response, created_at
             FROM admin_reports
             ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'claimed' THEN 1 ELSE 2 END,
                      created_at DESC LIMIT 150`
        );
        admin.call('client:admin:setReports', [JSON.stringify(rows)]);
    } catch (err) {
        console.error('[ADMIN PANEL] get reports:', err);
    }
});

// Действия с репортом: claim / reply / close
mp.events.add('server:admin:reportAction', async (admin, reportId, action, response) => {
    if (!checkAdmin(admin, 1)) return;

    const id = Number.parseInt(reportId, 10);
    if (!Number.isInteger(id) || id < 1) return;

    if (!['claim', 'reply', 'close'].includes(action)) return;

    try {
        const [found] = await db.query(
            'SELECT id, account_id, player_name, status, admin_id FROM admin_reports WHERE id = ? LIMIT 1',
            [id]
        );

        if (!found.length) {
            admin.outputChatBox('!{#ff5555}[РЕПОРТ] Обращение не найдено.');
            return;
        }

        const report = found[0];

        const assignedAdminId = Number(report.admin_id || 0);
        const currentAdminLevel = Number(admin.adminLevel || 0);

        if (
            ['reply', 'close'].includes(action) &&
            report.status !== 'open' &&
            assignedAdminId > 0 &&
            assignedAdminId !== Number(admin.accountId) &&
            currentAdminLevel < 4
        ) {
            admin.outputChatBox('[ADMIN] \u0416\u0430\u043b\u043e\u0431\u0430 \u0437\u0430\u043a\u0440\u0435\u043f\u043b\u0435\u043d\u0430 \u0437\u0430 \u0434\u0440\u0443\u0433\u0438\u043c \u0430\u0434\u043c\u0438\u043d\u0438\u0441\u0442\u0440\u0430\u0442\u043e\u0440\u043e\u043c.');
            return;
        }

        if (report.status === 'closed') {
            admin.outputChatBox('!{#ff5555}[РЕПОРТ] Это обращение уже закрыто.');
            return;
        }

        if (action === 'claim') {
            if (report.status !== 'open') {
                admin.outputChatBox('!{#ff5555}[РЕПОРТ] Обращение уже взято или обработано.');
                return;
            }

            const [result] = await db.query(
                "UPDATE admin_reports SET status = 'claimed', admin_id = ?, admin_name = ? WHERE id = ? AND status = 'open'",
                [admin.accountId, admin.name, id]
            );

            if (!result.affectedRows) {
                admin.outputChatBox('!{#ff5555}[РЕПОРТ] Не удалось взять обращение.');
                return;
            }

            admin.outputChatBox(`!{#7CFC98}[РЕПОРТ] Обращение #${id} закреплено за вами.`);
        }

        if (action === 'reply') {
            const answer = String(response || '').trim().slice(0, 1000);

            if (!answer) {
                admin.outputChatBox('!{#ff5555}[РЕПОРТ] Введите текст ответа.');
                return;
            }

            if (report.status === 'answered') {
                admin.outputChatBox('!{#ff5555}[РЕПОРТ] На это обращение уже ответили.');
                return;
            }

            const [result] = await db.query(
                "UPDATE admin_reports SET status = 'answered', admin_id = ?, admin_name = ?, response = ? WHERE id = ? AND status IN ('open', 'claimed')",
                [admin.accountId, admin.name, answer, id]
            );

            if (!result.affectedRows) {
                admin.outputChatBox('!{#ff5555}[РЕПОРТ] Не удалось отправить ответ.');
                return;
            }

            mp.players.forEach(p => {
                if (p.accountId == report.account_id) {
                    const safeAnswer = answer.replace(/!\{/g, '! {');
                    p.outputChatBox(`!{#f59e0b}[РЕПОРТ] Ответ администрации: !{#ffffff}${safeAnswer}`);
                }
            });

            admin.outputChatBox(`!{#7CFC98}[РЕПОРТ] Ответ на обращение #${id} отправлен.`);
        }

        if (action === 'close') {
            const [result] = await db.query(
                "UPDATE admin_reports SET status = 'closed', admin_id = ?, admin_name = ? WHERE id = ? AND status <> 'closed'",
                [admin.accountId, admin.name, id]
            );

            if (!result.affectedRows) {
                admin.outputChatBox('!{#ff5555}[РЕПОРТ] Не удалось закрыть обращение.');
                return;
            }

            admin.outputChatBox(`!{#7CFC98}[РЕПОРТ] Обращение #${id} закрыто.`);
        }

        logAdmin(admin, 'report_' + action, 'Репорт #' + id + ' · ' + report.player_name);

        const [rows] = await db.query(
            `SELECT id, account_id, player_name, player_id, message, status,
                    admin_name, response, created_at
             FROM admin_reports
             ORDER BY CASE status
                WHEN 'open' THEN 0
                WHEN 'claimed' THEN 1
                WHEN 'answered' THEN 2
                ELSE 3
             END, created_at DESC
             LIMIT 150`
        );

        admin.call('client:admin:setReports', [JSON.stringify(rows)]);
    } catch (err) {
        console.error('[ADMIN PANEL] report action:', err);
        try {
            admin.outputChatBox('!{#ff5555}[РЕПОРТ] Ошибка обработки обращения. Подробности записаны в консоль сервера.');
        } catch (e) {}
    }
});
// Игрок может подать обжалование командой /appeal
mp.events.addCommand('appeal', async (player, fullText) => {
    if (!player.accountId) return;
    const message = String(fullText || '').trim().slice(0, 1500);
    if (message.length < 10) {
        player.outputChatBox('!{#ff5555}Использование: /appeal текст обжалования (минимум 10 символов)');
        return;
    }

    try {
        const [pending] = await db.query(
            "SELECT id FROM admin_appeals WHERE account_id = ? AND status = 'pending' LIMIT 1",
            [player.accountId]
        );
        if (pending.length) {
            player.outputChatBox('!{#ff5555}У вас уже есть обжалование на рассмотрении.');
            return;
        }

        await db.query(
            'INSERT INTO admin_appeals (account_id, player_name, message) VALUES (?, ?, ?)',
            [player.accountId, player.name, message]
        );
        player.outputChatBox('!{#7CFC98}Обжалование отправлено администрации.');
        broadcastAdmins(`!{#f59e0b}[ОБЖАЛОВАНИЕ] Новое обращение от ${player.name} [${player.id}]`);
    } catch (err) {
        console.error('[ADMIN PANEL] appeal save:', err);
        player.outputChatBox('!{#ff5555}Не удалось отправить обжалование.');
    }
});

// Получить обжалования
mp.events.add('server:admin:getAppeals', async (admin) => {
    if (!checkAdmin(admin, 1)) return;
    try {
        const [rows] = await db.query(
            `SELECT id, account_id, player_name, message, status,
                    admin_name, resolution, created_at
             FROM admin_appeals
             ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,
                      created_at DESC LIMIT 150`
        );
        admin.call('client:admin:setAppeals', [JSON.stringify(rows)]);
    } catch (err) {
        console.error('[ADMIN PANEL] get appeals:', err);
    }
});

// Решение по обжалованию: approve / reject
mp.events.add('server:admin:appealAction', async (admin, appealId, action, resolution) => {
    if (!checkAdmin(admin, 2)) return;
    const id = parseInt(appealId, 10);
    if (!Number.isInteger(id) || id < 1) return;
    if (action !== 'approve' && action !== 'reject') return;

    try {
        const [found] = await db.query('SELECT * FROM admin_appeals WHERE id = ? LIMIT 1', [id]);
        if (!found.length) return;

        const appeal = found[0];

        if (String(appeal.status).toLowerCase() !== 'pending') {
            return admin.outputChatBox('[ADMIN] Это обращение уже рассмотрено.');
        }

        const answer = String(resolution || '').trim().slice(0, 1000);
        if (!answer) return;

        const status = action === 'approve' ? 'approved' : 'rejected';
        const [updateResult] = await db.query(
            'UPDATE admin_appeals SET status = ?, admin_id = ?, admin_name = ?, resolution = ? WHERE id = ? AND status = ?',
            [status, admin.accountId, admin.name, answer, id, 'pending']
        );

        if (!updateResult || updateResult.affectedRows !== 1) {
            return admin.outputChatBox('[ADMIN] Обращение уже обработано другим администратором.');
        }

        mp.players.forEach(p => {
            if (p.accountId == appeal.account_id) {
                p.outputChatBox(`!{#f59e0b}[ОБЖАЛОВАНИЕ] Решение: ${status === 'approved' ? 'одобрено' : 'отклонено'}. ${answer}`);
            }
        });

        logAdmin(admin, 'appeal_' + action, 'Обжалование #' + id + ' · ' + appeal.player_name);
        const [rows] = await db.query(
            `SELECT id, account_id, player_name, message, status,
                    admin_name, resolution, created_at
             FROM admin_appeals
             ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,
                      created_at DESC LIMIT 150`
        );
        admin.call('client:admin:setAppeals', [JSON.stringify(rows)]);
    } catch (err) {
        console.error('[ADMIN PANEL] appeal action:', err);
    }
});

// История наказаний
mp.events.add('server:admin:getPunishments', async (admin) => {
    if (!checkAdmin(admin, 1)) return;
    try {
        const [logs] = await db.query(
            `SELECT id, admin_name, action, details, created_at
             FROM admin_logs
             WHERE action IN ('kick','mute','unmute')
             ORDER BY created_at DESC LIMIT 150`
        );

        const [warnings] = await db.query(
            `SELECT id, player_name, admin_name, reason, created_at
             FROM admin_warnings ORDER BY created_at DESC LIMIT 100`
        );

        const [bansRows] = await db.query(
            `SELECT id, login, admin_name, reason, created_at, expires_at
             FROM bans ORDER BY created_at DESC LIMIT 100`
        );

        const history = [];
        logs.forEach(x => history.push({
            type: x.action,
            target: x.details,
            admin: x.admin_name,
            reason: x.details,
            date: x.created_at
        }));
        warnings.forEach(x => history.push({
            type: 'warn',
            target: x.player_name,
            admin: x.admin_name,
            reason: x.reason,
            date: x.created_at
        }));
        bansRows.forEach(x => history.push({
            type: 'ban',
            target: x.login,
            admin: x.admin_name,
            reason: x.reason,
            date: x.created_at,
            expires: x.expires_at
        }));

        history.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        admin.call('client:admin:setPunishments', [JSON.stringify(history.slice(0, 200))]);
    } catch (err) {
        console.error('[ADMIN PANEL] get punishments:', err);
    }
});
// ================= END ADMIN_PANEL_REPORTS_APPEALS_HISTORY =================
// ================= ADMIN_PANEL_STAGE2_FACTIONS_VEHICLES_STAFF =================
const panelStage2Db = require('./db');
const panelStage2Factions = require('./factions');

function panelStage2Admin(player, level) {
    return !!player && Number(player.adminLevel || 0) >= level;
}
function panelStage2Target(id) {
    let found = null;
    mp.players.forEach(p => { if (Number(p.id) === Number(id)) found = p; });
    return found;
}
function panelStage2Send(player, event, data) {
    player.call(event, [JSON.stringify(data)]);
}
function panelStage2Plate() {
    return 'PR' + Math.random().toString(36).substring(2, 8).toUpperCase();
}

async function panelStage2BuildFactions(admin) {
    await panelStage2Factions.ready;
    if (!panelStage2Admin(admin, 1)) return;

    const factions = {};
    Object.keys(panelStage2Factions.FACTIONS).forEach(id => {
        const f = panelStage2Factions.FACTIONS[id];
        factions[id] = { id:Number(id), name:f.name, ranks:f.ranks };
    });

    const members = [];
    mp.players.forEach(p => {
        if (p.factionId) members.push({
            id:p.id,
            name:p.name,
            factionId:p.factionId,
            factionRank:p.factionRank || 0
        });
    });

    panelStage2Send(admin, 'client:admin:setFactions', { factions, members });
}

mp.events.add('server:admin:getFactions', async (admin) => {
    await panelStage2BuildFactions(admin);
});

mp.events.add('server:admin:factionAction', async (admin, action, targetId, factionId, rank) => {
    await panelStage2Factions.ready;
    if (!panelStage2Admin(admin, 1)) return;

    const target = panelStage2Target(targetId);
    if (!target || !target.accountId)
        return admin.outputChatBox('!{#ef4444}Игрок не найден.');

    const fid = Number(factionId);
    const r = Number(rank || 1);
    const faction = panelStage2Factions.FACTIONS[fid];

    if (action === 'setleader') {
        if (!panelStage2Admin(admin, 4))
            return admin.outputChatBox('!{#ef4444}Недостаточно прав.');
        if (fid !== 0 && !faction)
            return admin.outputChatBox('!{#ef4444}Фракция не найдена.');

        target.factionId = fid;
        target.factionRank = fid === 0 ? 0 : faction.ranks.length;
    } else if (action === 'transfer') {
        if (!panelStage2Admin(admin, 4))
            return admin.outputChatBox('!{#ef4444}Недостаточно прав.');
        if (!faction)
            return admin.outputChatBox('!{#ef4444}Выбери фракцию.');

        target.factionId = fid;
        target.factionRank = 1;
    } else {
        if (!faction ||
            Number(admin.factionId) !== fid ||
            Number(admin.factionRank || 0) < panelStage2Factions.getManagementRank(fid)) {
            return admin.outputChatBox('!{#ef4444}Нужен руководящий ранг вашей фракции.');
        }

        const adminFactionRank = Number(admin.factionRank || 0);
        const targetFactionRank = Number(target.factionRank || 0);

        if (['uninvite', 'setrank'].includes(action) &&
            Number(target.factionId) === fid &&
            targetFactionRank >= adminFactionRank) {
            return admin.outputChatBox('[FACTION] Нельзя изменять участника с равным или более высоким рангом.');
        }
        if (action === 'invite') {
            if (target.factionId)
                return admin.outputChatBox('!{#ef4444}Игрок уже состоит во фракции.');
            target.factionId = fid;
            target.factionRank = 1;
        } else if (action === 'uninvite') {
            if (Number(target.factionId) !== fid)
                return admin.outputChatBox('!{#ef4444}Игрок не состоит в вашей фракции.');
            target.factionId = 0;
            target.factionRank = 0;
        } else if (action === 'setrank') {
            if (Number(target.factionId) !== fid ||
                !Number.isInteger(r) || r < 1 || r > faction.ranks.length) {
                return admin.outputChatBox('!{#ef4444}Некорректный ранг или игрок не в вашей фракции.');
            }
            if (r >= adminFactionRank) {
                return admin.outputChatBox('[FACTION] Нельзя назначить ранг равный или выше собственного.');
            }
            target.factionRank = r;
        } else {
            return;
        }
    }

    target.setVariable('factionId', target.factionId);
    target.setVariable('factionRank', target.factionRank);

    await panelStage2Db.query(
        'UPDATE accounts SET faction_id = ?, faction_rank = ? WHERE id = ?',
        [target.factionId, target.factionRank, target.accountId]
    );

    if (typeof logAdmin === 'function')
        logAdmin(admin, 'faction_' + action, target.name);

    admin.outputChatBox('!{#10b981}Действие с фракцией выполнено.');
    target.outputChatBox('!{#f59e0b}[Фракция] Ваш состав или ранг был изменён администрацией.');
    await panelStage2BuildFactions(admin);
});

// ================= ADMIN_FACTION_RANK_EDITOR_BRIDGE =================
mp.events.add('server:admin:manageRanks', async (admin, action, factionId, rankIndex, value) => {
    if (!panelStage2Admin(admin, 5))
        return admin.outputChatBox('!{#ef4444}Редактор рангов доступен владельцу (5 уровень).');

    try {
        const ranks = await panelStage2Factions.manageRanks(
            String(action || ''),
            Number(factionId),
            Number(rankIndex),
            String(value || '')
        );

        if (typeof logAdmin === 'function')
            logAdmin(admin, 'faction_rank_' + action, 'Фракция ' + factionId);

        admin.outputChatBox('!{#10b981}Ранги фракции сохранены.');
        await panelStage2BuildFactions(admin);
    } catch (error) {
        admin.outputChatBox('!{#ef4444}' + String(error.message || 'Не удалось изменить ранги.'));
    }
});
// ================= END ADMIN_FACTION_RANK_EDITOR_BRIDGE =================
mp.events.add('server:admin:getVehicles', async (admin, targetId) => {
    if (!panelStage2Admin(admin, 2)) return;
    const target = panelStage2Target(targetId);
    if (!target || !target.accountId) return;
    const [rows] = await panelStage2Db.query(
        'SELECT id, model, name, plate FROM vehicles WHERE account_id = ? ORDER BY id DESC',
        [target.accountId]);
    panelStage2Send(admin, 'client:admin:setVehicles', { targetId:target.id, targetName:target.name, vehicles:rows });
});

mp.events.add('server:admin:vehicleAction', async (admin, action, targetId, dbId, model) => {
    if (!panelStage2Admin(admin, 2)) return;
    const target = panelStage2Target(targetId);
    if (!target || !target.accountId) return;
    const id = Number(dbId || 0);
    if (action === 'create') {
        const m = String(model || '').trim().toLowerCase();
        if (!/^[a-z0-9_]{2,64}$/.test(m)) return admin.outputChatBox('!{#ef4444}Некорректная модель.');
        const pos = target.position, plate = panelStage2Plate();
        const [res] = await panelStage2Db.query(
            'INSERT INTO vehicles (account_id,model,name,plate,color,pos_x,pos_y,pos_z,heading) VALUES (?,?,?,?,?,?,?,?,?)',
            [target.accountId,m,m,plate,'0,0,0',pos.x+3,pos.y,pos.z,target.heading||0]);
        let veh = null;
        try {
            veh = mp.vehicles.new(mp.joaat(m), new mp.Vector3(pos.x+3,pos.y,pos.z), {
                heading:target.heading||0, numberPlate:plate, locked:true, engine:false
            });
        } catch(e) {}
        if (!veh) {
            await panelStage2Db.query('DELETE FROM vehicles WHERE id = ?', [res.insertId]);
            return admin.outputChatBox('!{#ef4444}Модель не создалась в игре, запись отменена.');
        }
        veh.ownerId=target.accountId; veh.dbId=res.insertId; veh.vehName=m;
        if (!target.personalVehicles) target.personalVehicles=[];
        target.personalVehicles.push(veh);
        admin.outputChatBox('!{#10b981}Транспорт создан.');
    } else {
        const [rows] = await panelStage2Db.query('SELECT id FROM vehicles WHERE id=? AND account_id=? LIMIT 1',[id,target.accountId]);
        if (!rows.length) return admin.outputChatBox('!{#ef4444}Машина не найдена.');
        let veh=null;
        mp.vehicles.forEach(v=>{if(Number(v.dbId)===id && Number(v.ownerId)===Number(target.accountId))veh=v;});
        if (action==='delete') {
            await panelStage2Db.query('DELETE FROM vehicles WHERE id=? AND account_id=?',[id,target.accountId]);
            if(veh && mp.vehicles.exists(veh))veh.destroy();
            if(target.personalVehicles)target.personalVehicles=target.personalVehicles.filter(v=>Number(v.dbId)!==id);
        } else {
            if(!veh || !mp.vehicles.exists(veh))return admin.outputChatBox('!{#ef4444}Машина сейчас не заспавнена.');
            if(action==='goto'){admin.position=new mp.Vector3(veh.position.x+2,veh.position.y,veh.position.z);admin.dimension=veh.dimension;}
            else if(action==='repair'){veh.repair();veh.engineHealth=1000;veh.bodyHealth=1000;}
            else if(action==='lock'){veh.locked=!veh.locked;}
            else return;
        }
    }
    const [updated]=await panelStage2Db.query('SELECT id,model,name,plate FROM vehicles WHERE account_id=? ORDER BY id DESC',[target.accountId]);
    panelStage2Send(admin,'client:admin:setVehicles',{targetId:target.id,targetName:target.name,vehicles:updated});
});

mp.events.add('server:admin:getStaff', (admin) => {
    if (!panelStage2Admin(admin,1)) return;
    const staff=[];
    mp.players.forEach(p=>{if(Number(p.adminLevel||0)>0)staff.push({id:p.id,name:p.name,level:p.adminLevel});});
    panelStage2Send(admin,'client:admin:setStaff',staff);
});
mp.events.add('server:admin:setStaffLevel', async (admin,targetId,level) => {
    if (!panelStage2Admin(admin,5)) return;
    const target=panelStage2Target(targetId), n=Number(level);
    if(!target || !target.accountId || !Number.isInteger(n) || n<0 || n>5)return;
    if(target === admin) {
        return admin.outputChatBox('!{#ef4444}Нельзя изменять собственный уровень администрации.');
    }
    const currentTargetLevel = Number(target.adminLevel || 0);
    const currentAdminLevel = Number(admin.adminLevel || 0);

    if (currentTargetLevel >= currentAdminLevel) {
        return admin.outputChatBox('[ADMIN] Нельзя изменять уровень равного или старшего администратора.');
    }

    if (n >= currentAdminLevel) {
        return admin.outputChatBox('[ADMIN] Нельзя назначить уровень равный или выше собственного.');
    }
    await panelStage2Db.query('UPDATE accounts SET admin_level=? WHERE id=?',[n,target.accountId]);
    target.adminLevel=n;
    target.call('client:setAdminLevel',[n]);
    if(typeof logAdmin==='function')logAdmin(admin,'setadmin_panel',target.name+' -> '+n);
    admin.outputChatBox('!{#10b981}Уровень персонала обновлён.');
    mp.events.call('server:admin:getStaff',admin);
});
// ================= END ADMIN_PANEL_STAGE2 =================

// ================= PLITKOKLAD_PANEL_PLAYER_VEHICLE_TOOLS =================
const panelToolsMoney = require('./economy').changeMoney;

mp.events.add('server:admin:toolAction', async (admin, action, targetId, extraJson) => {
    if (!admin || Number(admin.adminLevel || 0) < 1) return;

    let extra = {};
    try { extra = JSON.parse(String(extraJson || '{}')); } catch(e) { return; }

    const target = findPlayer(String(targetId));
    if (!target || !target.accountId) return admin.outputChatBox('!{#ef4444}Игрок не найден.');
    if (target === admin) return admin.outputChatBox('!{#ef4444}Выберите другого игрока.');

    const level = Number(admin.adminLevel || 0);
    const deny = (min) => {
        if (level < min) {
            admin.outputChatBox('!{#ef4444}Недостаточно прав. Требуется уровень: ' + min);
            return true;
        }
        return false;
    };

    if (['goto','heal','armour'].includes(action)) {
        if (deny(1)) return;
    } else if (['gethere','freeze','unfreeze'].includes(action)) {
        if (deny(2)) return;
    } else if (action === 'setdimension') {
        if (deny(3)) return;
    } else if (action === 'givecash') {
        if (deny(4)) return;
    } else if (action === 'setadmin') {
        if (deny(5)) return;
    } else return;

    if (['freeze','unfreeze','gethere','setadmin'].includes(action) && !canPunish(admin, target)) return;

    try {
        if (action === 'goto') {
            const pos = target.position;
            admin.dimension = target.dimension;
            admin.position = new mp.Vector3(pos.x + 1.5, pos.y, pos.z);
        } else if (action === 'gethere') {
            const pos = admin.position;
            target.dimension = admin.dimension;
            target.position = new mp.Vector3(pos.x + 1.5, pos.y, pos.z);
            target.outputChatBox('!{#f59e0b}Администратор телепортировал вас к себе.');
        } else if (action === 'freeze' || action === 'unfreeze') {
            target.call('client:setFreeze', [action === 'freeze']);
            target.outputChatBox(action === 'freeze'
                ? '!{#ff4444}Администратор заморозил вас.'
                : '!{#10b981}Администратор разморозил вас.');
        } else if (action === 'heal') {
            target.health = 100;
        } else if (action === 'armour') {
            target.armour = 100;
        } else if (action === 'givecash') {
            const amount = Math.floor(Number(extra.amount));
            if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100000000) {
                return admin.outputChatBox('!{#ef4444}Укажи сумму от 1 до 100 000 000.');
            }
            if (!await panelToolsMoney(target, amount)) {
                return admin.outputChatBox('!{#ef4444}Не удалось сохранить баланс.');
            }
            target.outputChatBox('!{#10b981}Администратор выдал вам $' + amount.toLocaleString('ru-RU'));
            logAdmin(admin, 'panel_givemoney', target.name + ': ' + amount);
        } else if (action === 'setdimension') {
            const dimension = Math.floor(Number(extra.dimension));
            if (!Number.isInteger(dimension) || dimension < 0 || dimension > 2147483647) {
                return admin.outputChatBox('!{#ef4444}Некорректное измерение.');
            }
            target.dimension = dimension;
        } else if (action === 'setadmin') {
            const newLevel = Math.floor(Number(extra.level));
            if (!Number.isInteger(newLevel) || newLevel < 0 || newLevel > 5) {
                return admin.outputChatBox('!{#ef4444}Уровень должен быть от 0 до 5.');
            }
            if (Number(target.adminLevel || 0) >= level) {
                return admin.outputChatBox('!{#ef4444}Нельзя менять уровень равному или старшему администратору.');
            }
            if (newLevel >= level) {
                return admin.outputChatBox('[ADMIN] Нельзя назначить уровень равный или выше собственного.');
            }
            target.adminLevel = newLevel;
            await db.query('UPDATE accounts SET admin_level = ? WHERE id = ?', [newLevel, target.accountId]);
            target.call('client:setAdminLevel', [newLevel]);
            logAdmin(admin, 'setadmin_panel', target.name + ' -> ' + newLevel);
        }

        logAdmin(admin, 'panel_' + action, target.name + ' [' + target.id + ']');
        admin.outputChatBox('!{#10b981}Действие выполнено: ' + action);
    } catch (error) {
        console.error('[AdminPanel] toolAction error:', error);
        admin.outputChatBox('!{#ef4444}Ошибка выполнения действия.');
    }
});

mp.events.add('server:admin:vehicleTool', (admin, action, targetId, model) => {
    if (!admin || Number(admin.adminLevel || 0) < 2) {
        if (admin) admin.outputChatBox('!{#ef4444}Для управления транспортом нужен 2 уровень администрации.');
        return;
    }

    try {
        if (action === 'spawn') {
            const target = targetId === 'self' ? admin : findPlayer(String(targetId));
            if (!target) return admin.outputChatBox('!{#ef4444}Игрок не найден.');

            const m = String(model || '').trim().toLowerCase();
            if (!/^[a-z0-9_]{2,64}$/.test(m)) return admin.outputChatBox('!{#ef4444}Некорректная модель.');

            const pos = target.position;
            const veh = mp.vehicles.new(mp.joaat(m),
                new mp.Vector3(pos.x + 3, pos.y, pos.z),
                { heading: target.heading || 0, dimension: target.dimension, numberPlate: 'ADMIN' });

            if (!veh) return admin.outputChatBox('!{#ef4444}Не удалось создать автомобиль. Проверь модель.');
            veh.dimension = target.dimension;
            veh.adminSpawned = true;
            veh.vehName = m;
            logAdmin(admin, 'panel_vehicle_spawn', m + ' near ' + target.name);
            admin.outputChatBox('!{#10b981}Создан автомобиль ' + m + ' возле ' + target.name + '.');
            if (target !== admin) target.outputChatBox('!{#f59e0b}Администратор создал рядом с вами транспорт.');
            return;
        }

        const veh = admin.vehicle;
        if (!veh || !mp.vehicles.exists(veh)) return admin.outputChatBox('!{#ef4444}Сначала сядьте в автомобиль.');

        if (action === 'repair') {
            veh.repair();
            veh.engineHealth = 1000;
            veh.bodyHealth = 1000;
        } else if (action === 'delete') {
            veh.destroy();
        } else if (action === 'bring') {
            const pos = admin.position;
            veh.dimension = admin.dimension;
            veh.position = new mp.Vector3(pos.x + 3, pos.y, pos.z);
        } else {
            return;
        }

        logAdmin(admin, 'panel_vehicle_' + action, veh.vehName || veh.model);
        admin.outputChatBox('!{#10b981}Действие с транспортом выполнено.');
    } catch (error) {
        console.error('[AdminPanel] vehicleTool error:', error);
        admin.outputChatBox('!{#ef4444}Ошибка управления транспортом.');
    }
});
// ================= END PLITKOKLAD_PANEL_PLAYER_VEHICLE_TOOLS =================

