let authBrowser = null;
let hudBrowser = null;

// PLITKOKLAD RP вЂ” VEHICLE CONTROLS
let plitSeatbeltEnabled = false;

function togglePlitSeatbelt() {
    const player = mp.players.local;
    if (!player.vehicle) {
        pushHudNotification('info', 'Р Р•РњР•РќР¬', 'РЎРЅР°С‡Р°Р»Р° СЃСЏРґСЊС‚Рµ РІ Р°РІС‚РѕРјРѕР±РёР»СЊ');
        return;
    }

    plitSeatbeltEnabled = !plitSeatbeltEnabled;

    // 32 вЂ” РІРѕР·РјРѕР¶РЅРѕСЃС‚СЊ РІС‹Р»РµС‚РµС‚СЊ С‡РµСЂРµР· Р»РѕР±РѕРІРѕРµ СЃС‚РµРєР»Рѕ.
    player.setConfigFlag(32, !plitSeatbeltEnabled);

    // Р—Р°РїСЂРµС‚ РІС‹С‚Р°СЃРєРёРІР°РЅРёСЏ РёР· Р°РІС‚РѕРјРѕР±РёР»СЏ.
    player.setConfigFlag(26, plitSeatbeltEnabled);
    player.setCanBeDraggedOut(!plitSeatbeltEnabled);

    // Р—Р°С‰РёС‚Р° РѕС‚ РІС‹Р±СЂР°СЃС‹РІР°РЅРёСЏ СЃ РјРѕС‚РѕС†РёРєР»Р°.
    player.setCanBeKnockedOffVehicle(plitSeatbeltEnabled ? 1 : 0);

    pushHudNotification(
        'success',
        'Р Р•РњР•РќР¬',
        plitSeatbeltEnabled ? 'Р РµРјРµРЅСЊ РїСЂРёСЃС‚С‘РіРЅСѓС‚' : 'Р РµРјРµРЅСЊ РѕС‚СЃС‚С‘РіРЅСѓС‚'
    );
}

function enterPassengerVehicle() {
    const player = mp.players.local;
    const pos = player.position;
    const vehicle = mp.game.vehicle.getClosestVehicle(pos.x, pos.y, pos.z, 5.0, 0, 70);

    if (!vehicle || vehicle === 0) return;

    // РџСЂРѕРІРµСЂСЏРµРј РїР°СЃСЃР°Р¶РёСЂСЃРєРёРµ РјРµСЃС‚Р°: 0 вЂ” РїРµСЂРµРґРЅРµРµ, РґР°Р»РµРµ Р·Р°РґРЅРёРµ.
    for (let seat = 0; seat <= 7; seat++) {
        if (mp.game.vehicle.isSeatFree(vehicle, seat)) {
            mp.game.task.enterVehicle(player.handle, vehicle, 10000, seat, 1.0, 1, 0);
            return;
        }
    }

    if (typeof pushHudNotification === 'function')
        pushHudNotification('warning', 'РђР’РўРћРњРћР‘РР›Р¬', 'РЎРІРѕР±РѕРґРЅС‹С… РїР°СЃСЃР°Р¶РёСЂСЃРєРёС… РјРµСЃС‚ РЅРµС‚');
}
let hudNotificationsReady = false;
let pendingHudNotifications = [];
let menuBrowser = null;
let invBrowser = null;
let bankBrowser = null;
let clothesBrowser = null;
let spawnBrowser = null;
let shop24Browser = null;
let autoshopBrowser = null;
let xmenuBrowser = null;
let gmenuBrowser = null;
let deathBrowser = null;
let vehicleKeysBrowser = null;

let authCam = null;
let camAngle = 0;
let camInterval = null;
let chatOpen = false;

// Р вЂўР Т‘Р С‘Р Р…Р В°РЎРЏ Р С—РЎР‚Р С•Р Р†Р ВµРЎР‚Р С”Р В°: Р С•РЎвЂљР С”РЎР‚РЎвЂ№РЎвЂљР С• Р В»Р С‘ РЎвЂ¦Р С•РЎвЂљРЎРЉ Р С”Р В°Р С”Р С•Р Вµ-РЎвЂљР С• Р С•Р С”Р Р…Р С• Р С‘Р В»Р С‘ РЎвЂЎР В°РЎвЂљ
let adminBrowser = null;
function isAnyUiOpen() {
    return Boolean(adminBrowser ||
        chatOpen ||
        authBrowser ||
        spawnBrowser ||
        menuBrowser ||
        invBrowser ||
        bankBrowser ||
        clothesBrowser ||
        shop24Browser ||
        autoshopBrowser ||
        xmenuBrowser ||
        gmenuBrowser ||
        deathBrowser ||
        vehicleKeysBrowser ||
        mp.players.local.isTypingInTextChat
    );
}

// --- Р С™Р В°РЎРѓРЎвЂљР С•Р СР Р…РЎвЂ№Р в„– РЎвЂЎР В°РЎвЂљ Р С‘ РЎС“Р Р†Р ВµР Т‘Р С•Р СР В»Р ВµР Р…Р С‘РЎРЏ ---

// --- Р•Р”РРќРђРЇ РЎРРЎРўР•РњРђ РР“Р РћР’Р«РҐ РљР›РђР’РРЁ ---
const gameKeybinds = {};
const gameKeybindHandlers = {};
const savedKeybinds = mp.storage.data.keybinds || {};
mp.storage.data.keybinds = savedKeybinds;

function registerKeybind(id, defaultKey, onDown, onUp) {
    let key = Number(savedKeybinds[id] || defaultKey);

    if (!Number.isInteger(key) || key < 1 || key > 255) {
        key = defaultKey;
    }

    if (Object.keys(gameKeybinds).some(other => gameKeybinds[other] === key)) {
        key = defaultKey;
    }

    if (Object.keys(gameKeybinds).some(other => gameKeybinds[other] === key)) {
        console.error('[KEYBINDS] Default key conflict:', id);
        return;
    }

    gameKeybinds[id] = key;
    gameKeybindHandlers[id] = { onDown, onUp };

    if (onDown) mp.keys.bind(key, false, onDown);
    if (onUp) mp.keys.bind(key, true, onUp);
}

function setGameKeybind(id, newKey) {
    const key = Number(newKey);
    const handlers = gameKeybindHandlers[id];

    if (!handlers || !Number.isInteger(key) || key < 1 || key > 255) return false;

    const conflict = Object.keys(gameKeybinds).find(other =>
        other !== id && gameKeybinds[other] === key
    );

    if (conflict) {
        mp.events.call('client:menuNotify', 'error', 'РљР»Р°РІРёС€Р° СѓР¶Рµ РЅР°Р·РЅР°С‡РµРЅР°');
        return false;
    }

    const oldKey = gameKeybinds[id];

    if (handlers.onDown) mp.keys.unbind(oldKey, false, handlers.onDown);
    if (handlers.onUp) mp.keys.unbind(oldKey, true, handlers.onUp);

    gameKeybinds[id] = key;
    savedKeybinds[id] = key;

    if (handlers.onDown) mp.keys.bind(key, false, handlers.onDown);
    if (handlers.onUp) mp.keys.bind(key, true, handlers.onUp);

    mp.storage.flush();
    return true;
}

function getGameKeybinds() {
    return JSON.stringify(gameKeybinds);
}
// --- CLIENT-SIDE KEYBIND CAPTURE ---
let keybindCaptureId = null;
const keybindCaptureHandlers = {};

function stopClientKeybindCapture() {
    Object.keys(keybindCaptureHandlers).forEach(code => {
        mp.keys.unbind(Number(code), false, keybindCaptureHandlers[code]);
        delete keybindCaptureHandlers[code];
    });
    keybindCaptureId = null;
}

function startClientKeybindCapture(id) {
    if (typeof id !== 'string' || !gameKeybindHandlers[id]) return;

    stopClientKeybindCapture();
    keybindCaptureId = id;

    // Keyboard VK codes + Mouse 4 / Mouse 5
    const codes = [5, 6];
    for (let code = 8; code <= 255; code++) codes.push(code);

    codes.forEach(code => {
        const handler = () => {
            if (!keybindCaptureId) return;

            const targetId = keybindCaptureId;
            stopClientKeybindCapture();

            if (code === 27) {
                mp.events.call('client:menuNotify', 'info', 'РР·РјРµРЅРµРЅРёРµ РѕС‚РјРµРЅРµРЅРѕ');
                if (menuBrowser) menuBrowser.execute('finishKeybindCapture()');
                return;
            }

            if (setGameKeybind(targetId, code)) {
                mp.events.call('client:menuNotify', 'success', 'РљР»Р°РІРёС€Р° СЃРѕС…СЂР°РЅРµРЅР°');
            }

            if (menuBrowser) {
                menuBrowser.execute('finishKeybindCapture()');
                menuBrowser.execute('setKeybinds(' + getGameKeybinds() + ')');
            }
        };

        keybindCaptureHandlers[code] = handler;
        mp.keys.bind(code, false, handler);
    });

    mp.events.call('client:menuNotify', 'info', 'РќР°Р¶РјРёС‚Рµ РєР»Р°РІРёС€Сѓ РёР»Рё Mouse 4/5. Esc вЂ” РѕС‚РјРµРЅР°');
}
// --- END CLIENT-SIDE KEYBIND CAPTURE ---
// --- РљРћРќР•Р¦ РЎРРЎРўР•РњР« РљР›РђР’РРЁ ---
// --- PROXIMITY VOICE: PUSH TO TALK ---
let voiceAuthorized = false;
let voicePttActive = false;
let voicePttKey = 0x4E; // N РїРѕ СѓРјРѕР»С‡Р°РЅРёСЋ

registerKeybind('voice', voicePttKey, startProximityVoice, stopProximityVoice);
// --- HUD DISPLAY MODES: 0 = FULL, 1 = NO HINTS, 2 = HIDDEN ---
let hudDisplayMode = 0;

function setHudDisplayMode(mode) {
    hudDisplayMode = mode;

    if (!hudBrowser) return;

    if (mode === 2) {
        hudBrowser.active = false;
        return;
    }

    hudBrowser.active = true;

    const hintsDisplay = mode === 1 ? 'none' : '';
    hudBrowser.execute(
        "const hints = document.querySelector('.hints'); if (hints) hints.style.display = '" + hintsDisplay + "';"
    );
}

function restoreHudAfterUi() {
    setHudDisplayMode(hudDisplayMode);
}

function toggleHudDisplay() {
    if (isAnyUiOpen()) return;
    if (!hudBrowser) return;

    setHudDisplayMode((hudDisplayMode + 1) % 3);
}

registerKeybind('hudToggle', 0x30, null, toggleHudDisplay);

function stopProximityVoice() {
    if (!voicePttActive) return;
    voicePttActive = false;
    mp.voiceChat.muted = true;
}

function startProximityVoice() {
    if (!voiceAuthorized || voicePttActive || isAnyUiOpen()) return;
    if (mp.voiceChat.isAllowed === false) return;

    voicePttActive = true;
    mp.voiceChat.muted = false;
}

mp.voiceChat.muted = true;

// keyup=false вЂ” РЅР°Р¶Р°С‚РёРµ, keyup=true вЂ” РѕС‚РїСѓСЃРєР°РЅРёРµ



mp.events.add('client:authSuccess', () => {
    voiceAuthorized = true;
    mp.voiceChat.muted = true;
});

mp.events.add('client:openAuth', () => {
    voiceAuthorized = false;
    stopProximityVoice();
    mp.voiceChat.muted = true;
});

mp.events.add('render', () => {
    if (voicePttActive && isAnyUiOpen()) {
        stopProximityVoice();
    }
});

mp.gui.chat.show(false);
const customChat = mp.browsers.new('package://cef/chat/index.html');
customChat.markAsChat();

mp.events.add('cef:chatClosed', () => {
    chatOpen = false;
});

function pushHudNotification(type, title, message, duration = 4500) {
    const item = {
        type: String(type || 'info'),
        title: String(title || ''),
        message: String(message || ''),
        duration: Math.max(1500, Math.min(Number(duration) || 4500, 10000))
    };

    if (hudBrowser && hudNotificationsReady) {
        hudBrowser.execute(`showHudNotification(${JSON.stringify(item.type)}, ${JSON.stringify(item.title)}, ${JSON.stringify(item.message)}, ${item.duration})`);
    } else {
        pendingHudNotifications.push(item);
        if (pendingHudNotifications.length > 20) pendingHudNotifications.shift();
    }
}

mp.events.add('client:notify', (type, title, message, duration = 4500) => {
    pushHudNotification(type, title, message, duration);
});

mp.events.add('client:menuNotify', (type, message) => {
    pushHudNotification(type, 'PLITKOKLAD RP', message, 4000);
});

mp.events.add('cef:hudReady', () => {
    hudNotificationsReady = true;

    const queued = pendingHudNotifications.splice(0);
    queued.forEach(item => {
        pushHudNotification(item.type, item.title, item.message, item.duration);
    });
});

// Р С™Р В»Р В°Р Р†Р С‘РЎв‚¬Р В° T (0x54) РІР‚вЂќ РЎвЂЎР В°РЎвЂљ
registerKeybind('chat', 0x54, null, () => {
    if (isAnyUiOpen()) return;
    chatOpen = true;
    customChat.execute('openChat(true)');
});

// Р РЋР С”РЎР‚РЎвЂ№Р Р†Р В°Р ВµР С РЎРѓРЎвЂљР В°Р Р…Р Т‘Р В°РЎР‚РЎвЂљР Р…РЎвЂ№Р в„– HUD GTA
mp.events.add('render', () => {
    mp.game.ui.hideHudComponentThisFrame(3);
    mp.game.ui.hideHudComponentThisFrame(4);
    mp.game.ui.hideHudComponentThisFrame(7);
    mp.game.ui.hideHudComponentThisFrame(9);
});

// --- DISABLE GTA DEFAULT WEAPON WHEEL AND HOTKEYS ---
mp.events.add('render', () => {
    const weaponControls = [
        14, 15, 16, 17, 37,
        157, 158, 159, 160, 161, 162, 163, 164
    ];

    weaponControls.forEach(control => {
        mp.game.controls.disableControlAction(0, control, true);
    });
});
// --- END GTA WEAPON WHEEL BLOCK ---
mp.events.add('playerReady', () => {
    
mp.gui.chat.show(false);
    mp.players.local.freezePosition(true);
    mp.game.cam.doScreenFadeOut(0);
    mp.events.callRemote('server:checkAccount');
});

// --- Р С’Р Р†РЎвЂљР С•РЎР‚Р С‘Р В·Р В°РЎвЂ Р С‘РЎРЏ ---
mp.events.add('client:openAuth', (mode, savedLogin) => {
    mp.game.ui.displayRadar(false);

    const center = new mp.Vector3(-75.0, -818.0, 260.0);
    const radius = 260.0;
    mp.game.streaming.setFocusPosAndVel(center.x, center.y, center.z, 0, 0, 0);

    authCam = mp.cameras.new('default', new mp.Vector3(center.x + radius, center.y, 300.0), new mp.Vector3(0, 0, 0), 50);
    authCam.pointAtCoord(center.x, center.y, center.z);
    authCam.setActive(true);
    mp.game.cam.renderScriptCams(true, false, 0, true, false);

    camInterval = setInterval(() => {
        if (!authCam) return;
        camAngle += 0.002;
        const x = center.x + Math.cos(camAngle) * radius;
        const y = center.y + Math.sin(camAngle) * radius;
        authCam.setCoord(x, y, 295.0);
        authCam.pointAtCoord(center.x, center.y, center.z);
    }, 16);

    authBrowser = mp.browsers.new('package://cef/auth/index.html');
    setTimeout(() => {
        if (authBrowser) {
            authBrowser.execute(`initAuth(${JSON.stringify(mode)}, ${JSON.stringify(savedLogin)})`);
        }
        mp.gui.cursor.show(true, true);
        mp.game.cam.doScreenFadeIn(500);
    }, 500);
});

mp.events.add('cef:register', (login, email, password) => mp.events.callRemote('server:register', login, email, password));
mp.events.add('cef:login', (login, password) => mp.events.callRemote('server:login', login, password));
mp.events.add('client:authError', (msg) => {
    if (authBrowser) authBrowser.execute(`showError(${JSON.stringify(msg)})`);
});

mp.events.add('client:authSuccess', () => {
    if (authBrowser) { authBrowser.destroy(); authBrowser = null; }
    if (camInterval) { clearInterval(camInterval); camInterval = null; }
    if (authCam) { authCam.destroy(); authCam = null; }

    mp.game.streaming.clearFocus();
    mp.game.cam.renderScriptCams(false, true, 1200, true, false);
    mp.game.ui.displayRadar(true);
    mp.gui.cursor.show(false, false);
    mp.gui.chat.show(true);
    mp.players.local.freezePosition(false);

    hudNotificationsReady = false;
    hudBrowser = mp.browsers.new('package://cef/hud/index.html');
});

// --- Р СљР ВµР Р…РЎР‹ РЎРѓР С—Р В°Р Р†Р Р…Р В° ---
mp.events.add('client:openSpawn', (jsonData) => {
    if (spawnBrowser) return;
    spawnBrowser = mp.browsers.new('package://cef/spawn/index.html');
    mp.gui.cursor.show(true, true);
    setTimeout(() => {
        if (spawnBrowser) spawnBrowser.execute(`initSpawn(${jsonData})`);
    }, 150);
});

mp.events.add('client:closeSpawn', () => {
    if (spawnBrowser) {
        spawnBrowser.destroy();
        spawnBrowser = null;
        mp.gui.cursor.show(false, false);
    }
});

mp.events.add('cef:selectSpawn', (type) => {
    mp.events.callRemote('server:selectSpawn', type);
});

// --- Shop24 (24/7 РјР°РіР°Р·РёРЅ) ---
mp.events.add('client:openShop24', () => {
    if (shop24Browser) return;
    shop24Browser = mp.browsers.new('package://cef/shop24/index.html');
    mp.gui.cursor.show(true, true);
    mp.players.local.freezePosition(true);
});

mp.events.add('cef:closeShop24', () => {
    if (shop24Browser) {
        shop24Browser.destroy();
        shop24Browser = null;
        mp.gui.cursor.show(false, false);
        mp.players.local.freezePosition(false);
    }
});

mp.events.add('cef:shop24Purchase', (productId, productName, price) => {
    mp.events.callRemote('server:shop24Purchase', productId, productName, price);
});

// --- Р вЂ“Р С‘Р Р†Р С•Р Вµ Р С•Р В±Р Р…Р С•Р Р†Р В»Р ВµР Р…Р С‘Р Вµ HUD Р С‘ РЎРѓР С—Р С‘Р Т‘Р С•Р СР ВµРЎвЂљРЎР‚Р В° ---
setInterval(() => {
    if (!hudBrowser) return;
    const p = mp.players.local;

    const hudData = {
        online: mp.players.length,
        id: p.remoteId,
        staticId: p.getVariable('accountId') || 0,
        cash: p.getVariable('money') || 0,
        bank: p.getVariable('bank') || 0
    };

    hudBrowser.execute(`updateHud(${JSON.stringify(hudData)})`);
    hudBrowser.execute(`updateMicState(${voicePttActive})`);

    const veh = p.vehicle;
    if (veh) {
        const speed = Math.round(veh.getSpeed() * 3.6);
        const rpm = Number(veh.rpm) || 0;
        const gear = Number(veh.gear) || 0;
        const engine = veh.getIsEngineRunning();
        const locked = veh.getDoorLockStatus() === 2;
        hudBrowser.execute(`updateSpeedo(true, ${speed}, ${rpm}, ${gear}, ${engine}, ${locked})`);
    } else {
        hudBrowser.execute(`updateSpeedo(false, 0, 0, 0, false, false)`);
    }}, 120);

// Р С›РЎвЂљР С”Р В»РЎР‹РЎвЂЎР В°Р ВµР С Р В°Р Р†РЎвЂљР С•Р В·Р В°Р С—РЎС“РЎРѓР С” Р Т‘Р Р†Р С‘Р С–Р В°РЎвЂљР ВµР В»РЎРЏ
mp.events.add('playerEnterVehicle', () => {
    mp.players.local.setConfigFlag(429, true);
});

// B (0x42) РІР‚вЂќ Р Т‘Р Р†Р С‘Р С–Р В°РЎвЂљР ВµР В»РЎРЉ
registerKeybind('passenger', 0x47, null, enterPassengerVehicle);
registerKeybind('seatbelt', 0x4A, null, togglePlitSeatbelt);
registerKeybind('engine', 0x42, null, () => {
    if (isAnyUiOpen()) return;
    if (mp.players.local.vehicle) mp.events.callRemote('server:toggleEngine');
});

// L (0x4C) РІР‚вЂќ Р В·Р В°Р СР С”Р С‘
registerKeybind('lock', 0x4C, null, () => {
    if (isAnyUiOpen()) return;
    mp.events.callRemote('server:toggleLock');
});

// --- Р СљР ВµР Р…РЎР‹ Р С‘Р С–РЎР‚Р С•Р С”Р В° (M РІР‚вЂќ 0x4D) ---
function toggleMenu() {
    if (menuBrowser) {
        menuBrowser.destroy();
        menuBrowser = null;
        mp.gui.cursor.show(false, false);
        return;
    }
    if (isAnyUiOpen()) return;

    menuBrowser = mp.browsers.new('package://cef/menu/index.html');
    mp.gui.cursor.show(true, true);
    setTimeout(() => mp.events.callRemote('server:getMenuData'), 150);
}

registerKeybind('menu', 0x4D, null, toggleMenu);

// --- X-MENU (Animation Circle Menu) - X key (0x58) ---

function toggleXMenu() {
    if (xmenuBrowser) {
        xmenuBrowser.destroy();
        xmenuBrowser = null;
        mp.gui.cursor.show(false, false);
        mp.players.local.freezePosition(false);
        return;
    }
    if (isAnyUiOpen()) return;

    xmenuBrowser = mp.browsers.new('package://cef/xmenu/index.html');
    mp.gui.cursor.show(true, true);
    mp.players.local.freezePosition(true);
    setTimeout(() => mp.events.callRemote('server:getXMenuData'), 150);
}

registerKeybind('xmenu', 0x58, null, toggleXMenu); // X key

mp.events.add('cef:xmenu:closed', () => {
    if (xmenuBrowser) {
        xmenuBrowser.destroy();
        xmenuBrowser = null;
        mp.gui.cursor.show(false, false);
        mp.players.local.freezePosition(false);
    }
});

mp.events.add('cef:xmenu:playAnim', (animKey) => {
    mp.events.callRemote('cef:xmenu:playAnim', animKey);
});

mp.events.add('cef:xmenu:stopAnim', () => {
    mp.events.callRemote('cef:xmenu:stopAnim');
});

mp.events.add('cef:xmenu:addFavorite', (animKey) => {
    mp.events.callRemote('cef:xmenu:addFavorite', animKey);
});

mp.events.add('cef:xmenu:removeFavorite', (index) => {
    mp.events.callRemote('cef:xmenu:removeFavorite', index);
});

mp.events.add('cef:xmenu:addBind', (slotIndex, animKey) => {
    mp.events.callRemote('cef:xmenu:addBind', slotIndex, animKey);
});

mp.events.add('cef:xmenu:removeBind', (slotIndex) => {
    mp.events.callRemote('cef:xmenu:removeBind', slotIndex);
});

// --- Server opens X-Menu (e.g. from G-Menu animation category) ---
mp.events.add('client:openXMenu', (jsonData) => {
    if (!xmenuBrowser) return;
    xmenuBrowser.call('client:openXMenu', jsonData);
});

// --- G-MENU (Radial Menu) - G key (0x47) ---

function toggleGMenu() {
    if (gmenuBrowser) {
        gmenuBrowser.destroy();
        gmenuBrowser = null;
        mp.gui.cursor.show(false, false);
        return;
    }
    if (isAnyUiOpen()) return;

    gmenuBrowser = mp.browsers.new('package://cef/gmenu/index.html');
    mp.gui.cursor.show(true, true);
    setTimeout(() => mp.events.callRemote('server:getGMenuData'), 150);
}

registerKeybind('gmenu', 0x72, null, toggleGMenu); // F3 key

mp.events.add('client:openGMenu', (jsonData) => {
    if (!gmenuBrowser) return;
    gmenuBrowser.call('client:openGMenu', jsonData);
});
mp.events.add('cef:gmenu:closed', () => {
    if (gmenuBrowser) {
        gmenuBrowser.destroy();
        gmenuBrowser = null;
        mp.gui.cursor.show(false, false);
    }
});

mp.events.add('cef:gmenu:action', (action, data) => {
    mp.events.callRemote('cef:gmenu:action', action, data);
});

mp.events.add('client:setMenuData', (jsonData) => { if (menuBrowser) menuBrowser.execute(`setMenuData(${jsonData})`); });

mp.events.add('cef:sendReport', (text) => mp.events.callRemote('server:sendReport', text));
mp.events.add('cef:redeemPromo', (code) => mp.events.callRemote('server:redeemPromo', code));
mp.events.add('cef:buyShopItem', (key) => mp.events.callRemote('server:buyShopItem', key));
mp.events.add('cef:playAnim', (id) => mp.events.callRemote('server:playAnim', id));
mp.events.add('cef:stopAnim', () => mp.events.callRemote('server:stopAnim'));
mp.events.add('cef:toggleHud', (state) => {
    if (!hudBrowser) return;
    if (Boolean(state)) restoreHudAfterUi();
    else hudBrowser.active = false;
});
mp.events.add('cef:toggleRadar', (state) => mp.game.ui.displayRadar(Boolean(state)));
mp.events.add('cef:closeMenu', () => { if (menuBrowser) toggleMenu(); });
mp.events.add('cef:startKeybindCapture', (id) => startClientKeybindCapture(id));

mp.events.add('cef:requestKeybinds', () => {
    if (menuBrowser) menuBrowser.execute('setKeybinds(' + getGameKeybinds() + ')');
});

mp.events.add('cef:setKeybind', (id, code) => {
    if (typeof id !== 'string') return;
    if (setGameKeybind(id, code)) {
        mp.events.call('client:menuNotify', 'success', 'РљР»Р°РІРёС€Р° СЃРѕС…СЂР°РЅРµРЅР°');
        if (menuBrowser) menuBrowser.execute('setKeybinds(' + getGameKeybinds() + ')');
    }
});

// --- Р ВР Р…Р Р†Р ВµР Р…РЎвЂљР В°РЎР‚РЎРЉ (I РІР‚вЂќ 0x49) РЎРѓ Р В¶Р С‘Р Р†Р С•Р в„– 3D-Р С”Р В°Р СР ВµРЎР‚Р С•Р в„– Р Р…Р В° Р С—Р ВµРЎР‚РЎРѓР С•Р Р…Р В°Р В¶Р В° ---
let invCam = null;

function createInvCamera() {
    const p = mp.players.local;
    if (p.vehicle) return; // Р вЂ™ Р СР В°РЎв‚¬Р С‘Р Р…Р Вµ Р С”Р В°Р СР ВµРЎР‚РЎС“ Р Р…Р Вµ Р В»Р С•Р СР В°Р ВµР С

    const pos = p.position;
    const rad = (p.getHeading() * Math.PI) / 180;
    const fx = -Math.sin(rad);
    const fy = Math.cos(rad);

    // Р С™Р В°Р СР ВµРЎР‚Р В° Р Р† 2.2 Р СР ВµРЎвЂљРЎР‚Р В°РЎвЂ¦ Р С—РЎР‚РЎРЏР СР С• Р С—Р ВµРЎР‚Р ВµР Т‘ Р С—Р ВµРЎР‚РЎРѓР С•Р Р…Р В°Р В¶Р ВµР С
    const camPos = new mp.Vector3(pos.x + fx * 2.2, pos.y + fy * 2.2, pos.z + 0.35);
    invCam = mp.cameras.new('default', camPos, new mp.Vector3(0, 0, 0), 45);
    invCam.pointAtCoord(pos.x, pos.y, pos.z + 0.05);
    invCam.setActive(true);
    mp.game.cam.renderScriptCams(true, true, 300, true, false);
}

function destroyInvCamera() {
    if (invCam) {
        mp.game.cam.renderScriptCams(false, true, 300, true, false);
        invCam.destroy();
        invCam = null;
    }
}

function toggleInventory() {
    if (invBrowser) {
        invBrowser.destroy();
        invBrowser = null;
        mp.gui.cursor.show(false, false);
        destroyInvCamera();
        restoreHudAfterUi();
        mp.game.ui.displayRadar(true);
        return;
    }
    if (isAnyUiOpen()) return;

    if (hudBrowser) hudBrowser.active = false;
    mp.game.ui.displayRadar(false);
    createInvCamera();

    invBrowser = mp.browsers.new('package://cef/inventory/index.html');
    mp.gui.cursor.show(true, true);
    setTimeout(() => mp.events.callRemote('server:getInventory'), 150);
}

registerKeybind('inventory', 0x49, null, toggleInventory);
mp.events.add('client:setInventory', (jsonList) => { if (invBrowser) invBrowser.execute(`setInventory(${jsonList})`); });
mp.events.add('cef:useItem', (itemKey) => mp.events.callRemote('server:useItem', itemKey));
mp.events.add('cef:dropItem', (itemKey) => mp.events.callRemote('server:dropItem', itemKey));
mp.events.add('cef:transferItem', (itemKey) => mp.events.callRemote('server:transferItem', itemKey));
mp.events.add('cef:closeInventory', () => { if (invBrowser) toggleInventory(); });
mp.events.add('client:vehicleKeys:show', (json) => {
    if (isAnyUiOpen()) return;
    if (hudBrowser) hudBrowser.active = false;
    mp.game.ui.displayRadar(false);
    vehicleKeysBrowser = mp.browsers.new('package://cef/vehiclekeys/index.html');
    mp.gui.cursor.show(true, true);
    setTimeout(() => {
        if (vehicleKeysBrowser) vehicleKeysBrowser.execute('setVehicles(' + json + ')');
    }, 250);
});
mp.events.add('client:vehicleKeys:crafted', () => {
    if (!vehicleKeysBrowser) return;
    vehicleKeysBrowser.destroy();
    vehicleKeysBrowser = null;
    mp.gui.cursor.show(false, false);
    restoreHudAfterUi();
    mp.game.ui.displayRadar(true);
});
mp.events.add('cef:vehicleKeys:craft', (id) => mp.events.callRemote('server:vehicleKeys:craft', id));
mp.events.add('cef:vehicleKeys:close', () => {
    if (!vehicleKeysBrowser) return;
    vehicleKeysBrowser.destroy();
    vehicleKeysBrowser = null;
    mp.gui.cursor.show(false, false);
    restoreHudAfterUi();
    mp.game.ui.displayRadar(true);
});

// --- Р В Р В°Р В±Р С•РЎвЂљР В° (РЎвЂЎР ВµР С”Р С—Р С•Р С‘Р Р…РЎвЂљРЎвЂ№) ---
let jobCheckpoint = null;
let jobBlip = null;

function clearJobMarkers() {
    if (jobCheckpoint) { jobCheckpoint.destroy(); jobCheckpoint = null; }
    if (jobBlip) { jobBlip.destroy(); jobBlip = null; }
}

mp.events.add('client:setJobCheckpoint', (x, y, z) => {
    clearJobMarkers();
    const pos = new mp.Vector3(x, y, z);
    jobCheckpoint = mp.checkpoints.new(1, new mp.Vector3(x, y, z - 1.0), 3.5, {
        color: [16, 185, 129, 180], visible: true, dimension: 0
    });
    jobBlip = mp.blips.new(1, pos, { name: 'Р СћР С•РЎвЂЎР С”Р В° Р Т‘Р С•РЎРѓРЎвЂљР В°Р Р†Р С”Р С‘', color: 2, shortRange: false });
    jobBlip.setRoute(true);
});

mp.events.add('client:clearJobCheckpoint', clearJobMarkers);
mp.events.add('playerEnterCheckpoint', (cp) => {
    if (cp === jobCheckpoint) mp.events.callRemote('server:jobCheckpointReached');
});

// --- Р вЂР В°Р Р…Р С” ---
mp.events.add('client:openBank', () => {
    if (isAnyUiOpen()) return;
    bankBrowser = mp.browsers.new('package://cef/bank/index.html');
    mp.gui.cursor.show(true, true);
});

mp.events.add('client:updateBank', (jsonStr) => { if (bankBrowser) bankBrowser.execute(`updateBank(${jsonStr})`); });

function closeBank() {
    if (bankBrowser) { bankBrowser.destroy(); bankBrowser = null; mp.gui.cursor.show(false, false); }
}

mp.events.add('cef:closeBank', closeBank);
mp.events.add('cef:bankDeposit', (amt) => mp.events.callRemote('server:bankDeposit', amt));
mp.events.add('cef:bankWithdraw', (amt) => mp.events.callRemote('server:bankWithdraw', amt));
mp.events.add('cef:bankTransfer', (id, amt) => mp.events.callRemote('server:bankTransfer', id, amt));

// --- Р СљР В°Р С–Р В°Р В·Р С‘Р Р… Р С•Р Т‘Р ВµР В¶Р Т‘РЎвЂ№ ---
mp.events.add('client:openClothes', (jsonStr) => {
    if (isAnyUiOpen()) return;
    clothesBrowser = mp.browsers.new('package://cef/clothes/index.html');
    mp.gui.cursor.show(true, true);
    setTimeout(() => { if (clothesBrowser) clothesBrowser.execute(`initClothes(${jsonStr})`); }, 150);
});

mp.events.add('client:clothesNotify', (type, text, newMoney) => {
    if (clothesBrowser) {
        clothesBrowser.execute(`clothesNotify(${JSON.stringify(type)}, ${JSON.stringify(text)}, ${newMoney === undefined ? 'undefined' : newMoney})`);
    }
});

function closeClothes() {
    if (clothesBrowser) {
        clothesBrowser.destroy();
        clothesBrowser = null;
        mp.gui.cursor.show(false, false);
        mp.events.callRemote('server:closeClothes');
    }
}

mp.events.add('cef:closeClothes', closeClothes);
mp.events.add('cef:previewClothes', (cat, id) => mp.events.callRemote('server:previewClothes', cat, id));
mp.events.add('cef:buyClothes', (cat, id) => mp.events.callRemote('server:buyClothes', cat, id));

// --- Р С’Р Р†РЎвЂљР С•РЎРѓР В°Р В»Р С•Р Р… (Plitkoklad AutoShop) ---
mp.events.add('client:openAutoshop', (jsonStr) => {
    if (isAnyUiOpen()) return;
    autoshopBrowser = mp.browsers.new('package://cef/autoshop/index.html');
    mp.gui.cursor.show(true, true);
    setTimeout(() => { if (autoshopBrowser) autoshopBrowser.execute(`onOpenAutoshop(${jsonStr})`); }, 150);
});

function closeAutoshop() {
    if (autoshopBrowser) { autoshopBrowser.destroy(); autoshopBrowser = null; mp.gui.cursor.show(false, false); }
}

mp.events.add('cef:autoshop:closed', closeAutoshop);
mp.events.add('cef:autoshop:buy', (vehicleIndex, isOrg, colorIndex) => mp.events.callRemote('server:autoshop:buy', vehicleIndex, isOrg ? 2 : 1, colorIndex));
mp.events.add('cef:autoshop:testDrive', (vehicleIndex) => mp.events.callRemote('server:autoshop:testDrive', vehicleIndex));

// --- Craft Menu ---

// --- Р вЂўР вЂќР ВР СњР С’Р Р‡ Р С”Р В»Р В°Р Р†Р С‘РЎв‚¬Р В° E (0x45) Р Т‘Р В»РЎРЏ Р Р†РЎРѓР ВµРЎвЂ¦ Р СР В°РЎР‚Р С”Р ВµРЎР‚Р С•Р Р† ---
registerKeybind('interact', 0x45, null, () => {
    if (isAnyUiOpen()) return;
    mp.events.callRemote('server:jobInteract');
    mp.events.callRemote('server:salonInteract');
    mp.events.callRemote('server:autoshop:open');
    mp.events.callRemote('server:bankInteract');
    mp.events.callRemote('server:clothesInteract');
    mp.events.callRemote('server:vehicleKeys:open');
});

// --- Р С’Р Т‘Р СР С‘Р Р…РЎРѓР С”Р С‘Р Вµ Р С”Р В»Р С‘Р ВµР Р…РЎвЂљРЎРѓР С”Р С‘Р Вµ Р С•Р В±РЎР‚Р В°Р В±Р С•РЎвЂљРЎвЂЎР С‘Р С”Р С‘ ---
mp.events.add('client:setFreeze', (state) => {
    mp.players.local.freezePosition(Boolean(state));
});

mp.events.add('client:setGodMode', (state) => {
    mp.players.local.setInvincible(Boolean(state));
});

// NoClip
let noClipInterval = null;
let noClipEnabled = false;

mp.events.add('client:setNoClip', (enabled) => {
    const p = mp.players.local;
    noClipEnabled = Boolean(enabled);

    if (noClipInterval) {
        clearInterval(noClipInterval);
        noClipInterval = null;
    }

    if (noClipEnabled) {
        p.setCollision(false, false);
        p.freezePosition(false);

        noClipInterval = setInterval(() => {
            if (!noClipEnabled || !mp.players.local) return;

            const rot = mp.game.cam.getGameplayCamRot(2);
            const yaw = rot.z * Math.PI / 180;
            const pitch = rot.x * Math.PI / 180;

            const forward = new mp.Vector3(
                -Math.sin(yaw) * Math.cos(pitch),
                Math.cos(yaw) * Math.cos(pitch),
                Math.sin(pitch)
            );

            const right = new mp.Vector3(Math.cos(yaw), Math.sin(yaw), 0);
            let move = new mp.Vector3(0, 0, 0);

            if (mp.game.controls.isControlPressed(0, 32)) {
                move = new mp.Vector3(move.x + forward.x, move.y + forward.y, move.z + forward.z);
            }
            if (mp.game.controls.isControlPressed(0, 33)) {
                move = new mp.Vector3(move.x - forward.x, move.y - forward.y, move.z - forward.z);
            }
            if (mp.game.controls.isControlPressed(0, 35)) {
                move = new mp.Vector3(move.x + right.x, move.y + right.y, move.z);
            }
            if (mp.game.controls.isControlPressed(0, 34)) {
                move = new mp.Vector3(move.x - right.x, move.y - right.y, move.z);
            }
            if (mp.game.controls.isControlPressed(0, 22)) {
                move = new mp.Vector3(move.x, move.y, move.z + 1);
            }
            if (mp.game.controls.isControlPressed(0, 36)) {
                move = new mp.Vector3(move.x, move.y, move.z - 1);
            }

            const fast = mp.game.controls.isControlPressed(0, 21);
            const speed = fast ? 0.8 : 0.25;
            const pos = p.position;

            p.position = new mp.Vector3(
                pos.x + move.x * speed,
                pos.y + move.y * speed,
                pos.z + move.z * speed
            );
            p.setVelocity(0, 0, 0);
        }, 0);
    } else {
        p.setCollision(true, true);
        p.setVelocity(0, 0, 0);
    }
});
// F2 РІР‚вЂќ NoClip
savedKeybinds.noclip = 117;
mp.storage.data.keybinds = savedKeybinds;
registerKeybind('noclip', 117, null, () => {
    if (localAdminLevel >= 2) mp.events.callRemote('server:toggleNoClip');
});
registerKeybind('pickup', 113, null, () => {
    if (!isAnyUiOpen()) mp.events.callRemote('server:pickupDroppedItem');
});

// /tpm РІР‚вЂќ РЎвЂљР ВµР В»Р ВµР С—Р С•РЎР‚РЎвЂљ Р Р…Р В° Р СР ВµРЎвЂљР С”РЎС“
mp.events.add('client:tpWaypoint', () => {
    const wp = mp.game.ui.getFirstBlipInfoId(8); // Waypoint blip
    if (!mp.game.ui.doesBlipExist(wp)) {
        mp.events.callRemote('client:notify', ['error', 'Р СњР ВµРЎвЂљ Р СР ВµРЎвЂљР С”Р С‘', 'Р Р€РЎРѓРЎвЂљР В°Р Р…Р С•Р Р†Р С‘РЎвЂљР Вµ РЎвЂљР С•РЎвЂЎР С”РЎС“ Р Р…Р В° Р С”Р В°РЎР‚РЎвЂљР Вµ (M).', 4000]);
        return;
    }
    const pos = mp.game.ui.getBlipCoords(wp);
    const z = mp.game.gameplay.getGroundZFor3dCoord(pos.x, pos.y, 1000.0, 0, false);
    mp.events.callRemote('server:tpToCoords', pos.x, pos.y, z + 1.0);
});

require('./weapons/index');
require('./sgr_client');
mp.events.add('client:chatMessage', (text) => {
    if (customChat) {
        customChat.execute(`chatAPI.push(${JSON.stringify(text)})`);
    }
});

let localAdminLevel = 0;
mp.events.add('client:setAdminLevel', (level) => {
    localAdminLevel = Number(level) || 0;
});
// --- PLITKOKLAD ADMIN PANEL: F4 ---
function toggleAdminPanel() {
    if (adminBrowser) {
        adminBrowser.destroy();
        adminBrowser = null;
        mp.gui.cursor.show(false, false);
        return;
    }
    if (localAdminLevel < 1 || isAnyUiOpen()) return;
    adminBrowser = mp.browsers.new('package://cef/adminpanel/index.html');
    
    mp.gui.cursor.show(true, true);
}

registerKeybind('adminPanel', 0x73, null, toggleAdminPanel);

mp.events.add('client:admin:setPlayers', (playersJson) => {
    if (!adminBrowser) return;
    adminBrowser.execute('window.setPlayers(' + JSON.stringify(playersJson) + ');');
});
mp.events.add('cef:adminPanel:action', (action, targetId, value, reason) => {
    if (!adminBrowser || localAdminLevel < 1) return;
    mp.events.callRemote('server:admin:action', action, targetId, value, reason);
});
mp.events.add('client:admin:setReports', (json) => {
    if (adminBrowser) adminBrowser.execute('window.setReports(' + JSON.stringify(json) + ');');
});
mp.events.add('client:admin:setAppeals', (json) => {
    if (adminBrowser) adminBrowser.execute('window.setAppeals(' + JSON.stringify(json) + ');');
});
mp.events.add('client:admin:setPunishments', (json) => {
    if (adminBrowser) adminBrowser.execute('window.setPunishments(' + JSON.stringify(json) + ');');
});
mp.events.add('cef:adminPanel:reportAction', (id, action, response) => {
    if (adminBrowser && localAdminLevel >= 1)
        mp.events.callRemote('server:admin:reportAction', id, action, response || '');
});
mp.events.add('cef:adminPanel:appealAction', (id, action, response) => {
    if (adminBrowser && localAdminLevel >= 2)
        mp.events.callRemote('server:admin:appealAction', id, action, response || '');
});
mp.events.add('cef:adminPanel:refresh', () => {
    if (!adminBrowser || localAdminLevel < 1) return;
    mp.events.callRemote('server:admin:getPlayers');
    mp.events.callRemote('server:admin:getReports');
    mp.events.callRemote('server:admin:getAppeals');
    mp.events.callRemote('server:admin:getPunishments');
    mp.events.callRemote('server:admin:getFactions');
    mp.events.callRemote('server:admin:getStaff');
});// ================= ADMIN_PANEL_STAGE2_BRIDGES =================
mp.events.add('client:admin:setFactions',(json)=>{if(adminBrowser)adminBrowser.execute('window.setFactions('+JSON.stringify(json)+');');});
mp.events.add('client:admin:setVehicles',(json)=>{if(adminBrowser)adminBrowser.execute('window.setVehicles('+JSON.stringify(json)+');');});
mp.events.add('client:admin:setStaff',(json)=>{if(adminBrowser)adminBrowser.execute('window.setStaff('+JSON.stringify(json)+');');});
mp.events.add('cef:adminPanel:factionAction',(action,targetId,factionId,rank)=>{if(adminBrowser&&localAdminLevel>=1)mp.events.callRemote('server:admin:factionAction',action,targetId,factionId,rank);});
mp.events.add('cef:adminPanel:manageRanks', (action, factionId, rankIndex, value) => {
    if (!adminBrowser || localAdminLevel < 5) return;
    mp.events.callRemote('server:admin:manageRanks', action, factionId, rankIndex, value || '');
});
mp.events.add('cef:adminPanel:vehicleAction',(action,targetId,dbId,model)=>{if(adminBrowser&&localAdminLevel>=2)mp.events.callRemote('server:admin:vehicleAction',action,targetId,dbId,model);});
mp.events.add('cef:adminPanel:staffLevel',(targetId,level)=>{if(adminBrowser&&localAdminLevel>=5)mp.events.callRemote('server:admin:setStaffLevel',targetId,level);});
mp.events.add('cef:adminPanel:refreshStage2',(targetId)=>{
 if(!adminBrowser||localAdminLevel<1)return;
 mp.events.callRemote('server:admin:getFactions');
 mp.events.callRemote('server:admin:getStaff');
    mp.events.callRemote('server:admin:getMap');
    mp.events.callRemote('server:admin:getEvents');
    mp.events.callRemote('server:admin:getLogs');
 if(localAdminLevel>=2&&targetId!==undefined&&targetId!==null)mp.events.callRemote('server:admin:getVehicles',targetId);
});
// ================= END ADMIN_PANEL_STAGE2_BRIDGES =================
// ================= PLITKOKLAD_PANEL_PLAYER_VEHICLE_BRIDGES =================
mp.events.add('cef:adminPanel:toolAction', (action, targetId, extraJson) => {
    if (!adminBrowser || localAdminLevel < 1) return;
    mp.events.callRemote('server:admin:toolAction', action, targetId, extraJson || '{}');
});
mp.events.add('cef:adminPanel:vehicleTool', (action, targetId, model) => {
    if (!adminBrowser || localAdminLevel < 2) return;
    mp.events.callRemote('server:admin:vehicleTool', action, targetId, model || '');
});
// ================= END PLITKOKLAD_PANEL_PLAYER_VEHICLE_BRIDGES =================
mp.events.add('cef:adminPanel:ready', () => {
    if (!adminBrowser || localAdminLevel < 1) return;
    mp.events.callRemote('server:admin:getPlayers');
    mp.events.callRemote('server:admin:getReports');
    mp.events.callRemote('server:admin:getAppeals');
    mp.events.callRemote('server:admin:getPunishments');
    mp.events.callRemote('server:admin:getFactions');
    mp.events.callRemote('server:admin:getStaff');
    mp.events.callRemote('server:admin:getMap');

});
mp.events.add('cef:adminPanel:close', () => {
    if (!adminBrowser) return;
    adminBrowser.destroy();
    adminBrowser = null;
    mp.gui.cursor.show(false, false);
});
// --- END ADMIN PANEL ---

// ================= ADMIN EXTRA CLIENT BRIDGES =================
mp.events.add('client:admin:setMap', (json) => {
    if (adminBrowser) adminBrowser.execute('window.setMap(' + JSON.stringify(json) + ');');
});
mp.events.add('client:admin:setEvents', (json) => {
    if (adminBrowser) adminBrowser.execute('window.setEvents(' + JSON.stringify(json) + ');');
});
mp.events.add('client:admin:setLogs', (json) => {
    if (adminBrowser) adminBrowser.execute('window.setLogs(' + JSON.stringify(json) + ');');
});
mp.events.add('cef:adminPanel:mapRefresh', () => {
    if (adminBrowser && localAdminLevel >= 1) mp.events.callRemote('server:admin:getMap');
});
mp.events.add('cef:adminPanel:eventsRefresh', () => {
    if (adminBrowser && localAdminLevel >= 1) mp.events.callRemote('server:admin:getEvents');
});
mp.events.add('cef:adminPanel:logsRefresh', () => {
    if (adminBrowser && localAdminLevel >= 1) mp.events.callRemote('server:admin:getLogs');
});
mp.events.add('cef:adminPanel:mapTeleport', (id) => {
    if (adminBrowser && localAdminLevel >= 2) mp.events.callRemote('server:admin:mapTeleport', id);
});
mp.events.add('cef:adminPanel:eventAction', (action, id, title, description) => {
    if (adminBrowser && localAdminLevel >= 4)
        mp.events.callRemote('server:admin:eventAction', action, id, title, description);
});
mp.events.add('cef:adminPanel:worldAction', (action, value) => {
    if (adminBrowser && localAdminLevel >= 4)
        mp.events.callRemote('server:admin:worldAction', action, value);
});
mp.events.add('cef:adminPanel:zoneAction', (action, id, data) => {
    if (adminBrowser && localAdminLevel >= 4)
        mp.events.callRemote('server:admin:zoneAction', action, id, data);
});
// ================= END ADMIN EXTRA CLIENT BRIDGES =================
// Close any open intervals on disconnect
mp.events.add('playerQuit', (player, exitType, reason) => {
    if (player === mp.players.local) {
        if (noClipInterval) {
            clearInterval(noClipInterval);
            noClipInterval = null;
        }
    }
});




















// --- DEATH CAMERA ---
let deathCam = null;

function startDeathCamera() {
    stopDeathCamera();

    const player = mp.players.local;
    const pos = player.position;
    const heading = player.getHeading() * Math.PI / 180;

    const camPos = new mp.Vector3(
        pos.x + Math.sin(heading) * 3.5,
        pos.y - Math.cos(heading) * 3.5,
        pos.z + 1.4
    );

    deathCam = mp.cameras.new('default', camPos, new mp.Vector3(0, 0, 0), 45);
    deathCam.pointAtCoord(pos.x, pos.y, pos.z + 0.5);
    deathCam.setActive(true);
    mp.game.cam.renderScriptCams(true, true, 700, true, false);
}

function stopDeathCamera() {
    mp.game.cam.renderScriptCams(false, true, 500, true, false);

    if (deathCam) {
        deathCam.destroy();
        deathCam = null;
    }
}

// --- DEATH MENU CLIENT BRIDGE ---
mp.events.add('client:showDeathMenu', (data) => {
    if (deathBrowser) return;

    if (hudBrowser) hudBrowser.active = false;

    mp.game.ui.displayRadar(false);
    mp.game.graphics.setTimecycleModifier('NG_blackout');

    deathBrowser = mp.browsers.new('package://cef/death/index.html');
    startDeathCamera();
    mp.gui.cursor.show(true, true);

    setTimeout(() => {
        if (deathBrowser) {
            deathBrowser.execute(`initDeath(${JSON.stringify(data)})`);
        }
    }, 200);
});

mp.events.add('cef:deathWaitMedics', () => {
    mp.events.callRemote('server:deathWaitMedics');
});

mp.events.add('cef:deathGiveUp', () => {
    mp.events.callRemote('server:deathGiveUp');
});

mp.events.add('client:extendDeathTimer', (seconds) => {
    if (deathBrowser) {
        deathBrowser.execute(`extendDeathTimer(${Number(seconds)})`);
    }
});

mp.events.add('client:closeDeathMenu', () => {
    stopDeathCamera();

    if (deathBrowser) {
        deathBrowser.destroy();
        deathBrowser = null;
    }

    mp.gui.cursor.show(false, false);
    mp.game.graphics.clearTimecycleModifier();

    restoreHudAfterUi();
    mp.game.ui.displayRadar(true);
});

mp.events.add('client:setDeathScreen', (state) => {
    if (state) {
        mp.game.graphics.setTimecycleModifier('NG_blackout');
    } else {
        mp.game.graphics.clearTimecycleModifier();
    }
});

mp.events.add('client:setDeathGps', (x, y, z, playerName) => {
    mp.game.ui.setNewWaypoint(Number(x), Number(y));
    mp.gui.chat.push(`!{#ef4444}[EMS] Р’С‹Р·РѕРІ: ${playerName}`);
});

mp.events.add('playerSpawn', () => {
    stopDeathCamera();

    if (deathBrowser) {
        deathBrowser.destroy();
        deathBrowser = null;
    }

    mp.gui.cursor.show(false, false);
    mp.game.graphics.clearTimecycleModifier();

    restoreHudAfterUi();
    mp.game.ui.displayRadar(true);
});





// ================= PLITKOKLAD_GREEN_ZONE_DAMAGE_BLOCK =================
mp.events.add('incomingDamage', (sourceEntity, sourcePlayer, targetEntity, weapon, boneIndex, damage) => {
    try {
        const local = mp.players.local;

        if (targetEntity === local && local.getVariable('inGreenZone') === true) {
            return true;
        }

        if (
            sourcePlayer &&
            typeof sourcePlayer.getVariable === 'function' &&
            sourcePlayer.getVariable('inGreenZone') === true
        ) {
            return true;
        }
    } catch (e) {}
});
// ================= END GREEN_ZONE_INCOMING_DAMAGE =================

let lastGreenZoneHudState = null;

mp.events.add('render', () => {
    try {
        const local = mp.players.local;
        if (!local || !hudBrowser) return;

        const active = local.getVariable('inGreenZone') === true;

        if (active !== lastGreenZoneHudState) {
            lastGreenZoneHudState = active;
            hudBrowser.execute('updateGreenZone(' + (active ? 'true' : 'false') + ');');
        }
    } catch (e) {}
});

// РњРѕСЃРєРѕРІСЃРєРёРµ С‡Р°СЃС‹ HUD: РІСЂРµРјСЏ РїРѕСЃС‚СѓРїР°РµС‚ СЃ СЃРµСЂРІРµСЂР°.
mp.events.add('client:syncMoscowClock', (time, date) => {
    if (!hudBrowser) return;
    const safeTime = JSON.stringify(String(time || ''));
    const safeDate = JSON.stringify(String(date || ''));
    hudBrowser.execute(`updateMoscowClock(${safeTime}, ${safeDate});`);
});

// ================= PLITKOKLAD_FLAT_GREEN_MARKERS =================
const plitkokladFlatMarkers = [
    { x: -56.8, y: -1096.6, z: 25.42, size: 1.5 },
    { x: 149.9, y: -1040.5, z: 28.32, size: 1.3 },
    { x: -1032.0, y: -2734.5, z: 19.12, size: 1.3 },
    { x: 33.2, y: -1348.2, z: 28.52, size: 1.3 },
    { x: 75.4, y: -1392.9, z: 28.32, size: 1.4 },
    { x: 25.7, y: -1347.3, z: 28.52, size: 1.5 },
    { x: -1026.5, y: -2733.5, z: 19.12, size: 1.5 },
    { x: -45.5, y: -1104.2, z: 25.42, size: 1.2 }
];

mp.events.add('render', () => {
    const local = mp.players.local;
    if (!local || local.dimension !== 0) return;

    for (const point of plitkokladFlatMarkers) {
        mp.game.graphics.drawMarker(
            1,
            point.x, point.y, point.z,
            0, 0, 0,
            0, 0, 0,
            point.size, point.size, 0.035,
            34, 197, 94, 190,
            false, false, 2, false,
            null, null, false
        );
    }
});
// ================= END PLITKOKLAD_FLAT_GREEN_MARKERS =================


// PLITKOKLAD RP вЂ” disable GTA radio and native carjacking
mp.events.add('render', () => {
    mp.game.audio.setFrontendRadioActive(false);
    mp.game.audio.setUserRadioControlEnabled(false);

    // РЁС‚Р°С‚РЅР°СЏ РїРѕСЃР°РґРєР° Рё РІС‹С…РѕРґ РЅР° F СЂР°Р·СЂРµС€РµРЅС‹.

    if (mp.players.local.vehicle) {
        [81, 82, 83, 84, 85].forEach(control => {
            mp.game.controls.disableControlAction(0, control, true);
        });

        mp.game.audio.setFrontendRadioActive(false);
    }
});

// PLITKOKLAD RP вЂ” FULL VEHICLE PROTECTION
mp.events.add('playerEnterVehicle', (vehicle, seat) => {
    const player = mp.players.local;

    player.setCanSmashGlass(false, false);
    player.setConfigFlag(184, true);

    if (vehicle && vehicle.handle) {
        mp.game.vehicle.setVehicleNeedsToBeHotwired(vehicle.handle, false);
        mp.game.audio.setVehRadioStation(vehicle.handle, 'OFF');
    }

    // РќРѕРІС‹Р№ Р°РІС‚РѕРјРѕР±РёР»СЊ вЂ” СЂРµРјРµРЅСЊ РѕС‚СЃС‚С‘РіРЅСѓС‚.
    plitSeatbeltEnabled = false;
    player.setConfigFlag(32, true);
    player.setConfigFlag(26, false);
    player.setCanBeDraggedOut(true);
    player.setCanBeKnockedOffVehicle(0);
});

mp.events.add('playerLeaveVehicle', () => {
    const player = mp.players.local;

    plitSeatbeltEnabled = false;
    player.setConfigFlag(32, true);
    player.setConfigFlag(26, false);
    player.setCanBeDraggedOut(true);
    player.setCanBeKnockedOffVehicle(0);
});