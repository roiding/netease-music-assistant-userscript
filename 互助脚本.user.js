// ==UserScript==
// @name         网易云音乐互助播放脚本
// @namespace    http://tampermonkey.net/
// @version      4.12.0
// @description  网易云互助播放，支持 LDC 红包、钱包与互助功能。
// @author       Netease Music Helper
// @license      Copyright Netease Music Helper
// @match        *://music.163.com/*
// @match        *://linux.do/latest*
// @match        *://roiding.dpdns.org/register*
// @match        *://roiding.dpdns.org/credit-cdk*
// @match        *://netease.ran-ding.gq/register*
// @match        *://netease.ran-ding.gq/credit-cdk*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_cookie
// @grant        GM_addStyle
// @grant        unsafeWindow
// @connect      roiding.dpdns.org
// @connect      netease.ran-ding.gq
// @connect      wanproxy.127.net
// @connect      127.net
// @connect      interface.music.163.com
// @connect      interface3.music.163.com
// ==/UserScript==

(function() {
    'use strict';
    if (window.self !== window.top) return;

    const SERVICE_ORIGINS = ['https://roiding.dpdns.org', 'https://netease.ran-ding.gq'];
    const CURRENT_VERSION = '4.12.0';
    const MUSICIAN_NOTE_TOPIC = '#音乐人黑胶VIP免费申领#';
    const MUSICIAN_VERIFY_SCENE = 'bd5d2f973ef74cd2a61325a412ae54d9';
    const MUSICIAN_NOTE_AUTO_DELETE_KEY = 'musicHelperMusicianNoteAutoDelete';
    const MUSICIAN_NOTE_LIBRARY_AUTO_KEY = 'musicHelperMusicianNoteLibraryAuto';
    const MUSICIAN_VIP_AUTO_CLAIM_KEY = 'musicHelperMusicianVipAutoClaim';
    const MUSICIAN_VIP_CLAIM_LOCK = 'music-helper-musician-vip-claim';
    const MUSICIAN_VIP_GET_PATH = '/api/nmusician/workbench/special/right/vip/get';
    const MUSICIAN_WEAPI_MODULUS = '00e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7';
    const MUSICIAN_WEAPI_EXPONENT = '010001';
    const MUSICIAN_WEAPI_PRESET_KEY = '0CoJUm6Qyw8W8jud';
    const MUSICIAN_WEAPI_IV = '0102030405060708';
    const MUSICIAN_NOTE_PROGRESS_DELAY_MS = 5 * 60 * 1000;
    const MUSICIAN_NOTE_PROGRESS_INTERVAL_MS = 60 * 1000;
    const MUSICIAN_NOTE_PROGRESS_MAX_ATTEMPTS = 5;
    const MUSICIAN_EAPI_KEY = 'e82ckenh8dichen8';
    const MUSICIAN_XEAPI_STATIC_KEY = 'ab1d5a430f6bb04a3f01e81ddd72bd916d5ce591248ac128714806d7f8fb1b84';
    const MUSICIAN_XEAPI_SIGN_KEY = 'mUHCwVNWJbunMqAHf5MImuirT6plvs6VSFW62MGHstFQxhBGdEoIhLItH3djc4+FB/OKty3+lL2rGeoFBpVe5g==';
    const MUSICIAN_XEAPI_DEVICE_KEY = 'musicHelperMusicianXeapiDevice';
    const MUSICIAN_XEAPI_APP_VERSION = '9.5.61';
    const MUSICIAN_XEAPI_OS = 'android';
    const MUSICIAN_XEAPI_OS_VERSION = '12';
    const MUSICIAN_XEAPI_USER_AGENT = 'NeteaseMusic/9.5.61.260802021928(9005061);Dalvik/2.1.0 (Linux; U; Android 12; HBN-AL00 Build/cd737a2.0)';
    const MUSICIAN_XEAPI_MODEL = 'HBN-AL00';
    const MUSICIAN_XEAPI_VERSION_CODE = '9005061';
    const MUSICIAN_XEAPI_KEY_URL = 'https://interface.music.163.com/api/bsr/sk/get';
    const MUSICIAN_XEAPI_ENDPOINT = 'https://interface3.music.163.com/xeapi';
    const MUSICIAN_XEAPI_SAME_ORIGIN_ENDPOINT = 'https://music.163.com/xeapi';
    const MUSICIAN_XEAPI_DELETE_PATH = '/xeapi/event/delete';
    const MUSICIAN_XEAPI_SHARE_PATH = '/xeapi/note/share/friends/resource';
    const MUSICIAN_XEAPI_NOS_TOKEN_PATH = '/api/nos/token/alloc';
    const MUSICIAN_XEAPI_IMG_INFO_PATH = '/api/upload/event/img/v1';
    const UPDATE_FALLBACK_URL = 'https://greasyfork.org/scripts';
    const MIN_HELP_TRACK_DURATION_MS = 30 * 1000;
    const LINUXDO_PROBE_SOURCE = 'music-helper-linuxdo-probe';
    const REGISTRATION_BRIDGE_SOURCE = 'music-helper-register-bridge';
    const CREDIT_CDK_BRIDGE_SOURCE = 'music-helper-credit-cdk-bridge';
    const CREDIT_CDK_PAGE_SOURCE = 'music-helper-credit-cdk-page';
    const REGISTRATION_PROBE_KEY_PREFIX = 'musicHelperRegistrationProbe:';
    const REGISTRATION_PROBE_CONTEXT_EVENT = 'music-helper-register-probe-context';
    const TOKEN_KEY = 'musicHelperToken';
    const LEGACY_TOKEN_KEY = 'linuxDoToken';
    const ACCESS_EXPIRES_AT_KEY = 'musicHelperAccessExpiresAt';
    const REFRESH_EXPIRES_AT_KEY = 'musicHelperRefreshExpiresAt';
    const ERROR_KEY = 'musicHelperLastError';
    const TAB_LOCK_KEY = 'musicHelperActiveTabLock';
    const TAB_ID_KEY = 'musicHelperTabId';
    const LATEST_SHOWN_ANNOUNCEMENT_ID_KEY = 'musicHelperLatestShownAnnouncementId';
    const VOLUNTEER_MODE_KEY = 'musicHelperVolunteerMode';
    const BOUNTY_MODE_KEY = 'musicHelperBountyMode';
    const DAILY_OWNER_HELP_COUNTS_KEY = 'musicHelperDailyOwnerHelpCounts:v1';
    const PENDING_PLAY_JOB_KEY = 'musicHelperPendingPlayJob:v1';
    const DAILY_OWNER_HELP_LIMIT = 10;
    const MAX_EXCLUDED_OWNER_IDS = 64;
    const TOKEN_REFRESH_SKEW_MS = 5000;
    const TAB_LOCK_HEARTBEAT_MS = 5000;
    const TAB_LOCK_STALE_MS = 15000;
    const PLAYBACK_STALL_REPORT_MS = 60 * 1000;
    const NO_TASK_RETRY_BASE_MS = 30 * 1000;
    const SHORT_TRACK_PENALTY_FALLBACK_SECONDS = 60;

    let isHelperRunning = false;
    let monitorTimer = null;
    let activePlaybackCleanup = null;
    let nextJobRetryTimer = null;
    let consecutiveNoTaskCount = 0;
    let nextRequestInFlight = false;
    let authConfig = null;
    let isDragging = false;
    let activeJoinState = null;
    let upgradeRequired = false;
    let refreshPromise = null;
    let tabLockTimer = null;
    let tabLockOwned = false;
    let economyState = null;
    let capacityState = null;
    let currentUserState = null;
    let currentParticipantState = null;
    let currentMerchantCredential = null;
    let creditConversionState = null;
    let creditConversionBusy = false;
    let currentAnnouncementId = '';
    let announcementRequestPromise = null;
    let announcementCheckedAfterLogin = false;
    let cancelBeaconJobId = '';
    let helperShopState = null;
    let helperPricingState = null;
    let helperPricingCleanup = null;
    let helperPricingBusy = false;
    let helperPurchaseBusy = false;
    let currentJobBountyRcredits = 0;
    let forcedBountyMode = null;
    let creditSpendingBusy = false;
    let redPacketRequestId = 0;
    let redPacketForegroundRequestId = 0;
    let redPacketBackgroundRefreshPending = false;
    let redPacketReminderDismissed = false;
    let redPacketPages = [];
    let redPacketPageIndex = 0;
    let redPacketPageUser = '';
    let redPacketCheckedUserId = '';
    let redPacketNotificationUserId = '';
    let redPacketSocket = null;
    let redPacketConnectionGeneration = 0;
    let redPacketReconnectTimer = null;
    let redPacketHeartbeatTimer = null;
    let redPacketConnectTimer = null;
    let redPacketReconnectAttempt = 0;
    let redPacketConnecting = false;
    let redPacketLastPong = 0;
    let paymentNotificationRequest = null;
    let musicianTaskSnapshot = null;
    let musicianTaskBusy = false;
    let musicianTaskEpoch = 0;
    let musicianTaskController = null;
    let musicianTaskScope = '';
    let musicianTaskAutoLoadedUserId = '';
    let musicianNoteProgressTimer = null;
    let musicianNoteProgressBusy = false;
    let musicianXeapiKeyCache = null;
    let musicianXeapiDeviceId = '';

    const TAB_INSTANCE_ID = getOrCreateTabInstanceId();

    function safeJSON(text) { try { return JSON.parse(text); } catch (e) { return null; } }
    function getUnsafeWindow() { try { return typeof unsafeWindow !== 'undefined' ? unsafeWindow : window; } catch(e) { return window; } }
    function getSafePlayer() { try { const uw = getUnsafeWindow(); return window.player || uw.player || null; } catch(e) { return null; } }
    function registrationProbeStorageKey(probeToken) { return `${REGISTRATION_PROBE_KEY_PREFIX}${String(probeToken || '').trim()}`; }
    function isServiceOrigin(origin) { return SERVICE_ORIGINS.includes(String(origin || '').replace(/\/+$/, '')); }
    function isRegistrationBridgePage() {
        try {
            return isServiceOrigin(window.location.origin) && window.location.pathname === '/register';
        } catch (e) {
            return false;
        }
    }
    function isCreditCdkBridgePage() {
        try {
            return isServiceOrigin(window.location.origin) && window.location.pathname === '/credit-cdk';
        } catch (e) {
            return false;
        }
    }
    function isMusicHostPage() {
        return window.location.hostname === 'music.163.com';
    }

    if (window.location.hostname === 'linux.do') {
        handleLinuxDoProbePage();
        return;
    }

    if (isRegistrationBridgePage()) {
        handleRegistrationBridgePage();
        return;
    }

    if (isCreditCdkBridgePage()) {
        handleCreditCdkBridgePage();
        return;
    }

    if (!isMusicHostPage()) {
        return;
    }

    function createLocalInstanceId() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
        return `tab_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    }

    function getOrCreateTabInstanceId() {
        try {
            const existing = sessionStorage.getItem(TAB_ID_KEY);
            if (existing) return existing;
            const created = createLocalInstanceId();
            sessionStorage.setItem(TAB_ID_KEY, created);
            return created;
        } catch (e) {
            return createLocalInstanceId();
        }
    }

    async function handleLinuxDoProbePage() {
        const params = new URLSearchParams(window.location.search);
        if (params.get('music_helper_probe') !== '1') return;
        const probeToken = String(params.get('music_helper_probe_token') || '').trim();
        const username = String(params.get('music_helper_username') || '').trim();

        const relayResult = (payload) => {
            const envelope = {
                source: LINUXDO_PROBE_SOURCE,
                probeToken,
                username,
                relayedAt: Date.now(),
                ...payload,
            };
            try {
                if (probeToken) {
                    GM_setValue(registrationProbeStorageKey(probeToken), JSON.stringify(envelope));
                }
            } catch (error) {
                return {
                    ok: false,
                    errorMessage: '本地同步缓存失败，请确认篡改猴脚本拥有存储权限后重试。',
                };
            }
            return envelope;
        };

        const showStatus = (text) => {
            try {
                const status = document.createElement('div');
                status.style.cssText = 'padding:24px;font:14px/1.6 sans-serif;color:#333;';
                status.textContent = String(text || '');
                document.body.replaceChildren(status);
            } catch (error) {}
        };

        if (!probeToken || !username) {
            relayResult({ ok: false, errorMessage: 'Linux.do 同步参数不完整，请返回互助面板刷新后重试。' });
            showStatus('Linux.do 同步参数不完整，请返回互助面板刷新后重试。');
            return;
        }

        showStatus('正在读取 Linux.do 活跃度画像...');
        try {
            const response = await fetch(`/u/${encodeURIComponent(username)}/card.json`, {
                method: 'GET',
                credentials: 'include',
                headers: { 'Accept': 'application/json' },
            });
            const rawText = await response.text();
            const payload = safeJSON(rawText);
            if (!response.ok || !payload || !payload.user) {
                relayResult({
                    ok: false,
                    status: response.status,
                    contentType: response.headers.get('content-type') || '',
                    bodyPreview: String(rawText || '').slice(0, 300),
                    errorMessage: response.status === 403
                        ? 'Linux.do 当前拒绝了画像读取，请确认本浏览器已经登录 Linux.do。'
                        : 'Linux.do 活跃度画像读取失败，请稍后重试。',
                });
                showStatus('Linux.do 活跃度画像读取失败，请返回互助面板重试。');
                return;
            }

            relayResult({
                ok: true,
                status: response.status,
                contentType: response.headers.get('content-type') || '',
                cardPayload: payload,
            });
            showStatus('Linux.do 活跃度画像已同步，当前窗口会自动关闭。');
            window.setTimeout(() => { try { window.close(); } catch (error) {} }, 300);
        } catch (error) {
            relayResult({
                ok: false,
                errorMessage: 'Linux.do 活跃度画像读取失败：' + String(error && error.message || error || 'request_failed'),
            });
            showStatus('Linux.do 活跃度画像读取失败，请返回互助面板重试。');
        }
    }

    function handleRegistrationBridgePage() {
        const pageWindow = getUnsafeWindow();
        let currentProbeToken = '';
        let probeListenerId = null;
        try {
            pageWindow.__musicHelperRegisterBridgeReady = true;
        } catch (e) {}

        const postProbePayload = (payload) => {
            try {
                pageWindow.postMessage({
                    source: REGISTRATION_BRIDGE_SOURCE,
                    type: 'probe-result',
                    payload,
                }, window.location.origin);
            } catch (error) {}
        };

        const consumeProbePayload = (probeToken) => {
            if (!probeToken) return;
            const storageKey = registrationProbeStorageKey(probeToken);
            const raw = GM_getValue(storageKey, '');
            if (!raw) return;
            try { GM_deleteValue(storageKey); } catch (error) {}
            const payload = safeJSON(raw);
            if (!payload || payload.probeToken !== probeToken) return;
            postProbePayload(payload);
        };

        const unbindProbeListener = () => {
            if (probeListenerId == null) return;
            try {
                GM_removeValueChangeListener(probeListenerId);
            } catch (error) {}
            probeListenerId = null;
        };

        const bindProbeListener = (probeToken) => {
            const normalizedProbeToken = String(probeToken || '').trim();
            if (normalizedProbeToken === currentProbeToken) return;
            unbindProbeListener();
            currentProbeToken = normalizedProbeToken;
            if (!currentProbeToken) return;
            const storageKey = registrationProbeStorageKey(currentProbeToken);
            try {
                probeListenerId = GM_addValueChangeListener(storageKey, (_name, _oldValue, newValue) => {
                    if (!newValue) return;
                    try { GM_deleteValue(storageKey); } catch (error) {}
                    const payload = typeof newValue === 'string' ? safeJSON(newValue) : newValue;
                    if (!payload || payload.probeToken !== currentProbeToken) return;
                    postProbePayload(payload);
                });
            } catch (error) {
                probeListenerId = null;
            }
            consumeProbePayload(currentProbeToken);
        };

        const syncProbeContext = () => {
            const bridge = pageWindow.__musicHelperRegisterProbeContext;
            bindProbeListener(String(bridge && bridge.probeToken || '').trim());
        };

        window.addEventListener(REGISTRATION_PROBE_CONTEXT_EVENT, syncProbeContext);
        window.addEventListener('focus', syncProbeContext);
        window.addEventListener('pageshow', syncProbeContext);
        window.addEventListener('pagehide', () => {
            const probeToken = currentProbeToken;
            unbindProbeListener();
            currentProbeToken = '';
            if (probeToken) {
                try { GM_deleteValue(registrationProbeStorageKey(probeToken)); } catch (error) {}
            }
        });
        syncProbeContext();
    }

    function handleCreditCdkBridgePage() {
        const pageWindow = getUnsafeWindow();

        const respond = (nonce, payload) => {
            try {
                pageWindow.postMessage({
                    source: CREDIT_CDK_BRIDGE_SOURCE,
                    type: 'proof-response',
                    nonce,
                    payload,
                }, window.location.origin);
            } catch (error) {}
        };

        const requestProof = async (nonce) => {
            const token = String(GM_getValue(TOKEN_KEY, '') || '').trim();
            const musicType = String(GM_getValue('myMusicType', 'song') || 'song').trim();
            const musicId = String(GM_getValue('myMusicId', '') || '').trim();
            if (!token) {
                respond(nonce, { installed: true, eligible: false, error: 'script_login_required' });
                return;
            }
            if (!/^(song|album)$/.test(musicType) || !/^\d+$/.test(musicId)) {
                respond(nonce, { installed: true, eligible: false, error: 'music_target_required' });
                return;
            }

            const body = { nonce, localMusicId: `${musicType}:${musicId}` };
            let currentToken = token;
            let result = await requestAPI('POST', '/credit-cdk/script-proof', body, currentToken);
            if (result.status === 401 && result.payload && result.payload.error === 'token_expired') {
                const refresh = await requestAPI('POST', '/auth/refresh', { token: currentToken }, '');
                if (refresh.status === 200 && refresh.payload && refresh.payload.token) {
                    currentToken = refresh.payload.token;
                    GM_setValue(TOKEN_KEY, currentToken);
                    GM_setValue(ACCESS_EXPIRES_AT_KEY, String(refresh.payload.access_expires_at || ''));
                    GM_setValue(REFRESH_EXPIRES_AT_KEY, String(refresh.payload.refresh_expires_at || ''));
                    result = await requestAPI('POST', '/credit-cdk/script-proof', body, currentToken);
                }
            }

            if (result.status !== 200 || !result.payload || !result.payload.proof) {
                respond(nonce, {
                    installed: true,
                    eligible: false,
                    error: result.payload && result.payload.error ? result.payload.error : 'script_proof_failed',
                    message: result.payload && result.payload.message ? result.payload.message : '',
                });
                return;
            }
            respond(nonce, {
                installed: true,
                eligible: true,
                proof: result.payload.proof,
                musicId: result.payload.musicId,
                user: result.payload.user,
            });
        };

        window.addEventListener('message', (event) => {
            if (event.source !== pageWindow || event.origin !== window.location.origin) return;
            const data = event.data;
            if (!data || data.source !== CREDIT_CDK_PAGE_SOURCE || data.type !== 'request-proof') return;
            const nonce = String(data.nonce || '').trim();
            if (!nonce) return;
            requestProof(nonce).catch(() => {
                respond(nonce, { installed: true, eligible: false, error: 'script_proof_failed' });
            });
        });
    }

    function readTabLock() {
        try {
            const raw = localStorage.getItem(TAB_LOCK_KEY);
            return raw ? safeJSON(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function isTabLockStale(lock) {
        const updatedAt = Number(lock && lock.updatedAt || 0);
        return !updatedAt || Date.now() - updatedAt > TAB_LOCK_STALE_MS;
    }

    function writeTabLock() {
        try {
            localStorage.setItem(TAB_LOCK_KEY, JSON.stringify({
                id: TAB_INSTANCE_ID,
                updatedAt: Date.now(),
            }));
        } catch (e) {}
    }

    function releaseTabLock() {
        if (tabLockTimer) {
            clearInterval(tabLockTimer);
            tabLockTimer = null;
        }
        try {
            const lock = readTabLock();
            if (lock && lock.id === TAB_INSTANCE_ID) {
                localStorage.removeItem(TAB_LOCK_KEY);
            }
        } catch (e) {}
        tabLockOwned = false;
    }

    function tryAcquireTabLock() {
        const current = readTabLock();
        if (!current || current.id === TAB_INSTANCE_ID || isTabLockStale(current)) {
            writeTabLock();
            const confirmed = readTabLock();
            tabLockOwned = !!(confirmed && confirmed.id === TAB_INSTANCE_ID);
            return tabLockOwned;
        }
        tabLockOwned = false;
        return false;
    }

    function startTabLockHeartbeat() {
        if (!tryAcquireTabLock()) return false;
        if (tabLockTimer) clearInterval(tabLockTimer);
        tabLockTimer = setInterval(() => {
            if (!tryAcquireTabLock()) {
                releaseTabLock();
                handleTabConflict();
            }
        }, TAB_LOCK_HEARTBEAT_MS);
        return true;
    }

    function ensureSingleTabLock() {
        const token = GM_getValue(TOKEN_KEY, '');
        if (!token) {
            releaseTabLock();
            return true;
        }
        if (tabLockOwned && tryAcquireTabLock()) return true;
        if (startTabLockHeartbeat()) return true;
        handleTabConflict();
        return false;
    }

    function triggerIframePlay() {
        try {
            const frame = document.getElementById('g_iframe');
            if (!frame || !frame.contentDocument) return false;
            const doc = frame.contentDocument;
            const playBtn = doc.querySelector('.u-btni-play') || doc.querySelector('[data-res-action="play"]') || doc.querySelector('#playall') || doc.querySelector('.u-btn2-2');
            if (playBtn) {
                ['mousedown', 'mouseup', 'click'].forEach(t => playBtn.dispatchEvent(new MouseEvent(t, { bubbles: true, view: frame.contentWindow })));
                return true;
            }
        } catch (e) {}
        return false;
    }

    function getActiveAudioElement() {
        try {
            const p = getSafePlayer();
            const audioCandidates = [];
            if (p && p.audio) audioCandidates.push(p.audio);
            document.querySelectorAll('audio').forEach((audio) => {
                if (!audioCandidates.includes(audio)) audioCandidates.push(audio);
            });
            const validAudio = (audio) => audio
                && Number.isFinite(Number(audio.duration))
                && Number(audio.duration) > 0
                && Number.isFinite(Number(audio.currentTime));
            return audioCandidates.find((candidate) => validAudio(candidate) && candidate.paused === false)
                || audioCandidates.find(validAudio)
                || null;
        } catch (e) {
            return null;
        }
    }

    function getProgress() {
        let cur = 0, dur = 0, state = '';
        const p = getSafePlayer();
        try {
            const audio = getActiveAudioElement();
            if (audio) {
                return {
                    cur: Math.max(0, Number(audio.currentTime || 0) * 1000),
                    dur: Number(audio.duration) * 1000,
                    state: audio.paused ? 'stop' : 'play',
                };
            }
        } catch(e) {}
        try {
            if (p && typeof p.getDuration === 'function' && typeof p.getPosition === 'function') {
                const playerDuration = Number(p.getDuration());
                const playerPosition = Number(p.getPosition());
                if (Number.isFinite(playerDuration) && playerDuration > 0 && Number.isFinite(playerPosition)) {
                    return {
                        cur: Math.max(0, playerPosition),
                        dur: playerDuration,
                        state: p.getState ? p.getState() : '',
                    };
                }
            }
        } catch(e) {}
        try {
            const timeEl = document.querySelector('.g-btmbar .time');
            if (timeEl) {
                const parts = timeEl.innerText.split('/').map(s => s.trim());
                if (parts.length === 2) {
                    const toMs = (t) => { const [m, s] = t.split(':').map(Number); return (m * 60 + s) * 1000; };
                    cur = toMs(parts[0]); dur = toMs(parts[1]);
                }
            }
            const playBtn = document.querySelector('.g-btmbar .ply');
            state = (playBtn && playBtn.classList.contains('pas')) ? 'play' : 'stop';
        } catch(e) {}
        return { cur, dur, state };
    }

    function getPlaybackRate() {
        try {
            const audio = getActiveAudioElement();
            if (audio && Number.isFinite(Number(audio.playbackRate))) {
                return Number(audio.playbackRate);
            }
        } catch (e) {}
        return 1;
    }

    function getCurrentPlayingSongId() {
        try {
            const currentLink = document.querySelector('.m-playbar .words a[href*="song?id="]')
                || document.querySelector('.m-playbar .words .name[href*="song?id="]')
                || document.querySelector('.g-btmbar a[href*="song?id="]');
            const fromHref = currentLink ? extractSongId(currentLink.getAttribute('href')) : '';
            if (fromHref) return fromHref;
            const currentData = document.querySelector('.m-playbar .words [data-res-id], .g-btmbar [data-res-id]');
            const fromData = String(currentData && currentData.getAttribute('data-res-id') || '').trim();
            return /^\d+$/.test(fromData) ? fromData : '';
        } catch (e) {}
        return '';
    }

    function getQueueCount() {
        try {
            const panelBtn = document.querySelector('.m-playbar a[data-action="panel"]');
            const count = Number((panelBtn && panelBtn.textContent || '').trim());
            return Number.isFinite(count) ? count : 0;
        } catch (e) {}
        return 0;
    }

    async function ensurePlaybarExpanded() {
        try {
            const hand = document.querySelector('.g-btmbar .hand, .m-playbar .hand');
            if (!hand) return false;
            const title = String(hand.getAttribute('title') || '').trim();
            if (title.includes('展开播放条')) {
                hand.click();
                await wait(300);
                return true;
            }
        } catch (e) {}
        return false;
    }

    function getVisibleQueuePanelState() {
        const panelBtn = document.querySelector('.m-playbar a[data-action="panel"]');
        const clearButton = Array.from(document.querySelectorAll('.m-playbar a, .m-playbar button, .m-layer a, .m-layer button'))
            .find((node) => {
                const text = String(node.textContent || '').trim();
                const title = String(node.getAttribute('title') || '').trim();
                const aria = String(node.getAttribute('aria-label') || '').trim();
                return text === '清除' || title === '清除' || aria === '清除';
            });
        return {
            queueCount: getQueueCount(),
            panelButtonVisible: !!(panelBtn && panelBtn.offsetParent !== null),
            clearButton,
        };
    }

    async function openQueuePanelBestEffort() {
        const panelBtn = document.querySelector('.m-playbar a[data-action="panel"]');
        if (!panelBtn) return null;
        for (let attempt = 0; attempt < 3; attempt += 1) {
            panelBtn.click();
            await wait(350 + attempt * 150);
            const state = getVisibleQueuePanelState();
            if (state.clearButton) {
                return state;
            }
        }
        return getVisibleQueuePanelState();
    }

    function ensureTargetSong(targetSongId) {
        if (!targetSongId) return;
        const currentHashSongId = extractSongId(window.location.hash);
        if (currentHashSongId !== String(targetSongId)) {
            window.location.hash = `#/song?id=${targetSongId}`;
        }
    }

    async function forcePlayTargetSong(targetSongId, expectedDurationMs = 0) {
        if (!targetSongId) return false;
        ensureTargetSong(targetSongId);
        const deadline = Date.now() + 20000;
        let previousPositionMs = 0;
        while (Date.now() < deadline) {
            const currentHashSongId = extractSongId(window.location.hash);
            if (currentHashSongId !== String(targetSongId)) {
                ensureTargetSong(targetSongId);
                await wait(400);
                continue;
            }

            const pageIssue = detectTargetPageIssue(targetSongId);
            if (pageIssue) {
                return { ok: false, reason: pageIssue.reason, title: pageIssue.title || '' };
            }

            const clicked = triggerIframePlay();
            await wait(clicked ? 1200 : 600);
            const currentPlayingSongId = getCurrentPlayingSongId();
            if (currentPlayingSongId === String(targetSongId)) {
                return { ok: true };
            }
            const progress = getProgress();
            const durationMatches = Number(expectedDurationMs || 0) <= 0
                || (progress.dur > 0 && Math.abs(progress.dur - Number(expectedDurationMs)) <= Math.max(12000, Number(expectedDurationMs) * 0.12));
            const progressAdvanced = progress.cur > previousPositionMs + 100;
            if (!currentPlayingSongId && durationMatches && progress.dur > 0 && (progress.state === 'play' || progressAdvanced)) {
                return { ok: true };
            }
            previousPositionMs = Math.max(previousPositionMs, Number(progress.cur || 0));
        }
        const timeoutIssue = detectTargetPageIssue(targetSongId);
        if (timeoutIssue) {
            return { ok: false, reason: timeoutIssue.reason, title: timeoutIssue.title || '' };
        }
        return { ok: false, reason: 'play_timeout' };
    }

    async function clearPlayQueueBestEffort(targetSongId = '') {
        await ensurePlaybarExpanded();
        const panelBtn = document.querySelector('.m-playbar a[data-action="panel"]');
        if (!panelBtn) return false;
        const queueCount = getQueueCount();
        const currentPlayingSongId = getCurrentPlayingSongId();
        const shouldForceClearSingle =
            !!targetSongId &&
            !!currentPlayingSongId &&
            currentPlayingSongId !== String(targetSongId);
        if (queueCount <= 0 && !shouldForceClearSingle) return false;

        const clearKeywords = ['清空', '清除', '删除全部', '清空列表', 'Clear'];
        const selectors = [
            '.m-playbar .listhdc a',
            '.m-playbar .listhdc .clear',
            '.m-playbar .listbd a',
            '.m-playbar .listlyric a',
            '.m-playbar a',
            '.m-playbar button',
            '.m-layer a',
            '.m-layer button',
        ];

        const findClearButton = () => {
            const exactMatches = [];
            for (const selector of selectors) {
                const nodes = document.querySelectorAll(selector);
                for (const node of nodes) {
                    const text = String(node.textContent || '').trim();
                    const title = String(node.getAttribute('title') || '').trim();
                    const aria = String(node.getAttribute('aria-label') || '').trim();
                    if (text === '清除' || title === '清除' || aria === '清除') {
                        exactMatches.push(node);
                        continue;
                    }
                    if (clearKeywords.some((keyword) => text.includes(keyword) || title.includes(keyword) || aria.includes(keyword))) {
                        exactMatches.push(node);
                    }
                }
            }
            return exactMatches[0] || null;
        };

        try {
            let state = await openQueuePanelBestEffort();
            let clearBtn = state && state.clearButton ? state.clearButton : findClearButton();
            if (!clearBtn) {
                if (shouldForceClearSingle) {
                    try {
                        const player = getSafePlayer();
                        if (player && typeof player.stop === 'function') {
                            player.stop();
                        }
                    } catch (e) {}
                }
                return false;
            }

            clearBtn.click();
            await wait(500);

            const confirmBtn = Array.from(document.querySelectorAll('.m-layer a, .m-layer button, .z-show a, .z-show button'))
                .find((node) => {
                    const text = String(node.textContent || '').trim();
                    return /确定|确认|清空|是/.test(text);
                });
            if (confirmBtn) {
                confirmBtn.click();
                await wait(500);
            }
            const finalCount = getQueueCount();
            return finalCount <= 1;
        } catch (e) {
            return false;
        } finally {
            try {
                panelBtn.click();
            } catch (e) {}
        }
    }

    function formatTime(ms) { if (isNaN(ms) || ms <= 0) return "00:00"; const s = Math.floor(ms / 1000); return `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`; }
    function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function normalizeVersion(value) {
        const match = String(value || '').trim().match(/^(\d+)\.(\d+)\.(\d+)/);
        return match ? `${match[1]}.${match[2]}.${match[3]}` : '';
    }
    function compareVersions(left, right) {
        const a = normalizeVersion(left).split('.').map(n => Number(n || 0));
        const b = normalizeVersion(right).split('.').map(n => Number(n || 0));
        for (let i = 0; i < 3; i += 1) {
            const delta = (a[i] || 0) - (b[i] || 0);
            if (delta !== 0) return delta > 0 ? 1 : -1;
        }
        return 0;
    }
    function getUpdateUrl() {
        return (authConfig && authConfig.updateUrl) || UPDATE_FALLBACK_URL;
    }
    function escapeHtml(value) {
        return String(value || '').replace(/[&<>"']/g, (char) => {
            if (char === '&') return '&amp;';
            if (char === '<') return '&lt;';
            if (char === '>') return '&gt;';
            if (char.charCodeAt(0) === 34) return '&quot;';
            return '&#39;';
        });
    }

    function showUpdateButton(label = '更新脚本') {
        const updateButton = document.getElementById('update-script-btn');
        const headerUpdateLink = document.getElementById('header-update-link');
        if (updateButton) {
            updateButton.innerText = label;
            updateButton.style.display = 'block';
        }
        if (headerUpdateLink) {
            headerUpdateLink.innerText = label;
            headerUpdateLink.style.display = 'block';
        }
    }
    function getErrorText(code) {
        if (code === 'banned') return '当前账号已被管理员封禁，互助与登录态已失效。';
        if (code === 'registration_required') return '当前账号尚未完成注册，请先完成开通流程。';
        if (code === 'helper_registration_required') return '当前是消费用户；开通 Helper 后才能帮助他人并赚取 credit 或 rcredit。';
        if (code === 'helper_required_for_wallet_action') return '只有有效 Helper 才能转换 credit 或提现 rcredit。';
        if (code === 'helper_required_for_wallet_binding') return '只有有效 Helper（限时或永久）才能绑定收款钱包。已绑定的钱包不会因 Helper 到期解绑。';
        if (code === 'helper_access_restricted') return '当前账号处于受限 Helper 状态，可以充值和接受互助，但暂不能帮助他人或赚取奖励。';
        if (code === 'invalid_or_expired_token') return '登录态已失效，请重新登录。';
        if (code === 'token_session_conflict') return '当前账号已在其他设备重新登录，当前页面登录态已失效。';
        if (code === 'tab_conflict') return '当前账号已经在另一个标签页运行，本页已停止服务。';
        if (code === 'client_upgrade_required') return '当前脚本版本过旧，请先更新到最新版本后再继续使用。';
        if (code === 'song_too_short') return '当前歌曲时长不足 30 秒，不能用于互助。';
        if (code === 'join_target_required') return '请先提交一首可用于互助的歌曲或专辑。';
        if (code === 'missing_played_ms') return '播放器没有返回有效播放时长，本次任务会稍后重试。';
        if (code === 'service_paused') return '北京时间每日 0:00-8:00 暂停互助，请 8:00 后再试。';
        if (code === 'service_d1_blocked') return 'D1 额度已触发保护阈值，服务已临时自动断流，请北京时间 8:00 后再试。';
        if (code === 'service_manual_blocked') return '服务已被管理员临时暂停，请稍后再试。';
        if (code === 'bounty_unavailable') return '当前没有可领取的应急悬赏，请稍后再试。';
        if (code === 'bounty_capacity_full') return '本轮应急悬赏名额已满，请稍后再试。';
        if (code === 'capacity_full') return '当前互助容量已满，系统正在保护数据库，请稍后重试。';
        if (code === 'user_rate_limited') return '请求过于频繁，请稍后重试。';
        if (code === 'global_rate_limited') return '当前接单请求过多，请稍后重试。';
        if (code === 'capacity_unavailable') return '容量协调服务暂时不可用，已暂停新任务派发。';
        if (code === 'bounty_account_too_new') return '账号注册满 7 天后才能参与应急悬赏。';
        if (code === 'bounty_access_denied') return '当前账号暂不能参与应急悬赏，请刷新账户状态后重试。';
        if (code === 'pool_empty') return '当前没有可用的互助目标。';
        if (code === 'targets_out_of_credit') return '当前互助池里的目标额度已经耗尽。';
        if (code === 'targets_busy') return '当前可用目标都已有进行中的互助任务。';
        if (code === 'targets_monthly_capped') return '当前可用目标都已达到本月被互助上限。';
        if (code === 'targets_temporarily_unavailable') return '当前没有可立即分配的互助任务。';
        if (code === 'credit_topup_disabled') return 'LDC 充值 credit 暂未开放。';
        if (code === 'ldc_topup_disabled') return 'LDC 钱包充值暂未开放。';
        if (code === 'insufficient_ldc_balance') return 'LDC 钱包余额不足，请先在钱包充值 LDC。';
        if (code === 'note_library_unavailable') return '图文库暂未开放。';
        if (code === 'note_library_empty') return '图文库暂时没有可用稿件。';
        if (code === 'note_library_helper_required') return '图文库仅对有效 Helper 开放。';
        if (code === 'note_contribution_limit') return '今日投稿已达上限。';
        if (code === 'note_image_too_large') return '图片超过 5 MB，未收录。';
        if (code === 'credit_spending_cooldown') return '充值余额开关切换过于频繁，请稍后再试。';
        if (code === 'credit_source_migration') return '余额系统正在升级，暂不处理互助、充值或兑换，请稍后重试。';
        if (code === 'topup_target_required') return '消费用户充值前请先保存一首可用于互助的歌曲或专辑。';
        if (code === 'invalid_topup_amount') return '请输入有效的 LDC 充值金额。';
        if (code === 'invalid_topup_amount_precision') return 'LDC 充值金额最多支持两位小数。';
        if (code === 'topup_amount_out_of_range') return '充值金额不在当前允许范围内。';
        if (code === 'rcredit_redemption_disabled') return 'rcredit 提现暂未开放。';
        if (code === 'invalid_credit_conversion_amount') return '请输入有效的 credit 转换数量。';
        if (code === 'invalid_idempotency_key') return '转换请求已失效，请刷新后重试。';
        if (code === 'credit_conversion_already_used') return '本月已经转换过 credit，每月只能转换一次。';
        if (code === 'credit_conversion_exceeds_half') return '转换数量不能超过当前可用 credit 的一半。';
        if (code === 'credit_conversion_unavailable') return '当前可用 credit 不足，或余额刚刚发生变化，请刷新后重试。';
        if (code === 'redemption_amount_too_small') return '兑换的 rcredit 数量低于最低要求。';
        if (code === 'redemption_net_amount_too_small') return '扣除手续费后的 LDC 金额低于最低要求。';
        if (code === 'redemption_already_pending') return '你已有一笔待处理的兑换申请。';
        if (code === 'insufficient_rcredits') return '可用 rcredit 不足。';
        if (code === 'merchant_credential_required') return '提现前需要先绑定 Linux.do 收款应用。';
        if (code === 'merchant_credential_immutable') return '收款应用已经绑定，不能自行修改；如需重置请联系管理员。';
        if (code === 'merchant_client_id_already_bound') return '这个 Client ID 已被其他 Helper 绑定。';
        if (code === 'invalid_merchant_client_id') return 'Client ID 格式不正确。';
        if (code === 'invalid_merchant_client_secret') return 'Client Secret 格式不正确。';
        if (code === 'invalid_merchant_credential') return '无法验证这组 Client ID / Client Secret，请检查后重试。';
        return code ? `发生错误：${code}` : '';
    }

    function isJoinBlockingError(code) {
        return [
            'join_target_required',
            'song_too_short',
            'song_not_found',
            'song_unplayable',
            'album_not_found',
            'album_no_playable_tracks',
        ].includes(String(code || ''));
    }

    function getParticipantNoticeText(participant) {
        if (!participant || typeof participant !== 'object') return '';
        const issue = participant.music_issue;
        const notice = participant.music_notice;
        if (issue && issue.message) return issue.message;
        if (notice && notice.message) return notice.message;
        return '';
    }

    function getShortTrackPenaltyNotice(musicMeta) {
        if (!musicMeta || typeof musicMeta !== 'object') return '';
        const trackPricing = economyState && economyState.trackPricing || {};
        const thresholdSeconds = Math.max(
            30,
            Number(trackPricing.shortTrackThresholdSeconds || SHORT_TRACK_PENALTY_FALLBACK_SECONDS),
        );
        const multiplier = Math.max(1, Number(trackPricing.shortTrackMultiplier || 2));
        if (multiplier <= 1) return '';
        const thresholdMs = thresholdSeconds * 1000;
        const durationMs = Number(musicMeta.durationMs || 0);
        if (durationMs > 0 && durationMs <= thresholdMs) {
            return `该歌曲时长不超过 ${thresholdSeconds} 秒，被互助时将按 ${multiplier} 倍消耗 credit；助力者仍按歌曲实际时长获得奖励。`;
        }
        const tracks = Array.isArray(musicMeta.tracks) ? musicMeta.tracks : [];
        const penalizedCount = tracks.filter((track) => {
            const trackDurationMs = Number(track && track.durationMs || 0);
            return trackDurationMs > 0 && trackDurationMs <= thresholdMs;
        }).length;
        if (penalizedCount > 0) {
            return `该专辑有 ${penalizedCount} 首歌曲不超过 ${thresholdSeconds} 秒；随机到这些歌曲时将按 ${multiplier} 倍消耗 credit。`;
        }
        return '';
    }

    function notifyShortTrackPenalty(musicMeta) {
        const notice = getShortTrackPenaltyNotice(musicMeta);
        if (notice) window.alert(`短歌曲消耗提示\n\n${notice}`);
    }

    function isDisabledPlayTitle(title) {
        const text = String(title || '').trim();
        if (!text) return false;
        return /暂时无法使用|版权保护|无法播放|不可播放|仅限|地区|VIP|会员|开通|购买|付费|试听/.test(text);
    }

    function detectTargetPageIssue(targetSongId = '') {
        try {
            const frame = document.getElementById('g_iframe');
            const doc = frame && frame.contentDocument;
            if (!doc) return null;

            const disabledPlay = doc.querySelector([
                '.u-btni-play-dis',
                '[data-res-action="play"][aria-disabled="true"]',
                '[data-res-action="play"].disabled',
                '.u-btni-play.disabled',
                '.u-btn2-2.disabled',
            ].join(', ')) || Array.from(doc.querySelectorAll('.u-btni-play, .u-btn2-2, [data-res-action="play"]'))
                .find((node) => isDisabledPlayTitle(
                    node.getAttribute('title')
                    || node.getAttribute('aria-label')
                    || node.textContent
                    || '',
                ));
            if (disabledPlay) {
                const disabledTitle = String(
                    disabledPlay.getAttribute('title')
                    || disabledPlay.getAttribute('aria-label')
                    || disabledPlay.textContent
                    || '播放按钮不可用',
                ).trim();
                return {
                    reason: 'page_unplayable',
                    title: disabledTitle,
                };
            }

            const bodyText = String(doc.body && doc.body.innerText || '').replace(/\s+/g, ' ').trim();
            if (bodyText) {
                const notFoundPatterns = [
                    /页面不存在/,
                    /网页找不到/,
                    /资源不存在/,
                    /歌曲不存在/,
                    /专辑不存在/,
                    /内容不存在/,
                    /404/,
                ];
                if (notFoundPatterns.some((pattern) => pattern.test(bodyText))) {
                    return {
                        reason: 'page_not_found',
                        title: bodyText.slice(0, 120),
                    };
                }
            }

        } catch (e) {}
        return null;
    }

    function getPayloadErrorText(payload, fallbackCode = '') {
        const errorCode = (payload && payload.error) || fallbackCode;
        return (payload && payload.message) || getErrorText(errorCode) || '访问受限';
    }

    function isApiErrorPayload(payload) {
        return !!(payload && typeof payload === 'object' && payload.error);
    }

    function isServicePauseError(code) {
        return code === 'service_paused' || code === 'service_d1_blocked' || code === 'service_manual_blocked';
    }

    function isCurrentUserHelper() {
        return !!(currentUserState && currentUserState.isRegistered && !currentUserState.isHelperRestricted && currentUserState.canHelp !== false);
    }

    function helperAccountType(user) {
        if (!user) return '消费用户';
        if (user.isHelperRestricted) return '受限 Helper';
        if (!user.isRegistered) return user.helperExpiresAt ? '限时资格已到期' : '消费用户';
        return user.helperExpiresAt ? '限时 Helper' : '永久 Helper';
    }

    function helperExpiryText(user) {
        if (!user || !user.helperExpiresAt) return '';
        const value = new Date(user.helperExpiresAt);
        if (Number.isNaN(value.getTime())) return '';
        return `有效至 ${value.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })}`;
    }

    function currentBeijingDateKey() {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Shanghai',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(new Date());
        const value = (type) => parts.find((part) => part.type === type)?.value || '';
        return `${value('year')}-${value('month')}-${value('day')}`;
    }

    function currentHelperUserId() {
        return String(currentUserState && currentUserState.userId || '').trim();
    }

    function readDailyOwnerHelpState(helperUserId = currentHelperUserId()) {
        const date = currentBeijingDateKey();
        const normalizedHelperUserId = String(helperUserId || '').trim();
        let stored = null;
        try {
            const raw = GM_getValue(DAILY_OWNER_HELP_COUNTS_KEY, '');
            stored = typeof raw === 'string' ? safeJSON(raw) : raw;
        } catch (error) {}
        if (!stored || stored.date !== date || stored.helperUserId !== normalizedHelperUserId) {
            return { date, helperUserId: normalizedHelperUserId, counts: {}, completedJobIds: [] };
        }
        return {
            date,
            helperUserId: normalizedHelperUserId,
            counts: stored.counts && typeof stored.counts === 'object' ? stored.counts : {},
            completedJobIds: Array.isArray(stored.completedJobIds) ? stored.completedJobIds : [],
        };
    }

    function writeDailyOwnerHelpState(state) {
        GM_setValue(DAILY_OWNER_HELP_COUNTS_KEY, JSON.stringify(state));
    }

    function completedOwnerExclusions() {
        const helperUserId = currentHelperUserId();
        if (!helperUserId) return [];
        const state = readDailyOwnerHelpState(helperUserId);
        return Object.entries(state.counts)
            .filter(([ownerUserId, count]) => ownerUserId && Number(count || 0) >= DAILY_OWNER_HELP_LIMIT)
            .map(([ownerUserId]) => ownerUserId)
            .slice(0, MAX_EXCLUDED_OWNER_IDS);
    }

    function recordCompletedOwnerHelp(jobId, ownerUserId) {
        const normalizedJobId = String(jobId || '').trim();
        const normalizedOwnerUserId = String(ownerUserId || '').trim();
        const helperUserId = currentHelperUserId();
        if (!normalizedJobId || !normalizedOwnerUserId || !helperUserId) return false;
        const state = readDailyOwnerHelpState(helperUserId);
        if (state.completedJobIds.includes(normalizedJobId)) return false;
        state.completedJobIds.push(normalizedJobId);
        if (state.completedJobIds.length > 1000) {
            state.completedJobIds = state.completedJobIds.slice(-1000);
        }
        state.counts[normalizedOwnerUserId] = Number(state.counts[normalizedOwnerUserId] || 0) + 1;
        writeDailyOwnerHelpState(state);
        return true;
    }

    function readPendingPlayJob() {
        try {
            const pending = safeJSON(sessionStorage.getItem(PENDING_PLAY_JOB_KEY) || '');
            if (!pending || !pending.jobId || !pending.cancelToken) return null;
            return pending;
        } catch (error) {
            return null;
        }
    }

    function storePendingPlayJob(job) {
        if (!job || !job.jobId || !job.cancelToken) return;
        cancelBeaconJobId = '';
        sessionStorage.setItem(PENDING_PLAY_JOB_KEY, JSON.stringify({
            jobId: String(job.jobId),
            ownerUserId: String(job.owner && job.owner.userId || ''),
            helperUserId: currentHelperUserId(),
            cancelToken: String(job.cancelToken),
            expiresAt: String(job.expiresAt || ''),
            storedAt: new Date().toISOString(),
        }));
    }

    function clearPendingPlayJob(jobId = '') {
        const pending = readPendingPlayJob();
        if (jobId && pending && pending.jobId !== String(jobId)) return;
        sessionStorage.removeItem(PENDING_PLAY_JOB_KEY);
        if (!jobId || cancelBeaconJobId === String(jobId)) cancelBeaconJobId = '';
    }

    async function cancelStoredPendingJob() {
        const pending = readPendingPlayJob();
        if (!pending) return false;
        const result = await requestAPI('POST', '/play/cancel', {
            jobId: pending.jobId,
            cancelToken: pending.cancelToken,
        }, '');
        if (result.status >= 200 && result.status < 300 && result.payload && result.payload.ok) {
            clearPendingPlayJob(pending.jobId);
            return true;
        }
        return false;
    }

    function sendPendingJobCancellationBeacon() {
        const pending = readPendingPlayJob();
        if (!pending || cancelBeaconJobId === pending.jobId) return false;
        cancelBeaconJobId = pending.jobId;
        const url = `${SERVICE_ORIGINS[0]}/api/play/cancel`;
        const payload = JSON.stringify({ jobId: pending.jobId, cancelToken: pending.cancelToken });
        try {
            const body = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
            if (navigator.sendBeacon(url, body)) return true;
        } catch (error) {}
        try {
            GM_xmlhttpRequest({
                method: 'POST',
                url,
                headers: { 'Content-Type': 'application/json' },
                data: payload,
            });
            return true;
        } catch (error) {
            cancelBeaconJobId = '';
            return false;
        }
    }

    function nextJobPath(volunteerMode, bountyMode = false) {
        const params = new URLSearchParams();
        if (volunteerMode) params.set('volunteer', '1');
        else if (bountyMode) params.set('bounty', '1');
        const exclusions = completedOwnerExclusions();
        if (exclusions.length > 0) params.set('excludeOwners', exclusions.join(','));
        const query = params.toString();
        return query ? `/next?${query}` : '/next';
    }

    function isCommunityHelpDayActive() {
        const activity = economyState && economyState.communityHelpDay;
        return !!(activity && activity.date && activity.date === currentBeijingDateKey());
    }

    function canCurrentUserParticipate() {
        if (!currentUserState || currentUserState.isBanned || currentUserState.isHelperRestricted) return false;
        return isVolunteerModeEnabled()
            || isBountyModeEnabled()
            || isCurrentUserHelper()
            || isCommunityHelpDayActive();
    }

    function isVolunteerModeEnabled() {
        return GM_getValue(VOLUNTEER_MODE_KEY, false) === true;
    }

    function isBountyModeEnabled() {
        return GM_getValue(BOUNTY_MODE_KEY, false) === true;
    }

    function helperWantsBountyNow() {
        return isCurrentUserHelper()
            && !!(capacityState && capacityState.bounty && capacityState.bounty.enabled === true);
    }

    function toggleHelpModes(source) {
        if (source === 'volunteer') GM_setValue(BOUNTY_MODE_KEY, false);
        if (source === 'bounty') GM_setValue(VOLUNTEER_MODE_KEY, false);
        updatePrimaryAction();
    }

    function updateVolunteerModeUI() {
        const enabled = isVolunteerModeEnabled();
        const checkbox = document.getElementById('volunteer-mode');
        const bountyCheckbox = document.getElementById('bounty-mode');
        const bountyOption = document.getElementById('bounty-mode-option');
        const bountyHint = document.getElementById('bounty-mode-hint');
        const targetRow = document.getElementById('helper-target-row');
        const targetHint = document.getElementById('helper-target-hint');
        if (checkbox) checkbox.checked = enabled;
        if (bountyCheckbox) bountyCheckbox.checked = isBountyModeEnabled();
        // Bounty is the paid path for accounts without Helper access; Helpers
        // switch automatically and never see the option. For everyone else the
        // row stays visible with a status hint, and the checkbox only exists
        // while the backend reports the pool actually open.
        const bountyVisible = !isCurrentUserHelper();
        if (bountyOption) bountyOption.hidden = !bountyVisible;
        const bountyOpen = !capacityState || capacityState.bounty?.enabled === true;
        if (bountyCheckbox) {
            bountyCheckbox.style.display = bountyOpen ? '' : 'none';
            bountyCheckbox.disabled = !bountyOpen;
        }
        if (isCurrentUserHelper() && isBountyModeEnabled()) {
            GM_setValue(BOUNTY_MODE_KEY, false);
            if (bountyCheckbox) bountyCheckbox.checked = false;
        }
        if (!bountyOpen && isBountyModeEnabled()) {
            GM_setValue(BOUNTY_MODE_KEY, false);
            if (bountyCheckbox) bountyCheckbox.checked = false;
        }
        if (targetRow) targetRow.hidden = enabled || isBountyModeEnabled();
        if (targetHint) targetHint.innerText = enabled || isBountyModeEnabled() ? '无需配置互助目标' : '歌曲或专辑 ID';
        if (bountyHint) {
            const bounty = capacityState && capacityState.bounty || {};
            bountyHint.innerText = !capacityState
                ? '等待互助的用户较多、系统有余量时开放；完成后获得可提现为 LDC 的悬赏 rcredit。'
                : bounty.enabled
                    ? '当前可接应急悬赏：悬赏部分按任务冻结发放 rcredit。'
                    : '当前没有应急悬赏：等待较少、供给充足或资金池未开放。';
        }
        updatePrimaryAction();
    }

    function canUseMusicianTasks() {
        if (upgradeRequired || !GM_getValue(TOKEN_KEY, '') || !isCurrentUserHelper() || currentUserState.isBanned) return false;
        const expiry = currentUserState.helperExpiresAt;
        return !expiry || Date.parse(expiry) > Date.now();
    }

    function resetMusicianTasks() {
        musicianTaskEpoch += 1;
        if (musicianTaskController) musicianTaskController.abort();
        stopMusicianNoteProgressCheck();
        musicianTaskSnapshot = null;
        for (const id of ['musician-note-title', 'musician-note-body', 'musician-note-image', 'musician-note-official-body']) {
            const element = document.getElementById(id);
            if (element) element.value = '';
        }
        const official = document.getElementById('musician-note-official');
        if (official) official.hidden = true;
        const summary = document.getElementById('musician-task-summary');
        const list = document.getElementById('musician-task-list');
        const meta = document.getElementById('musician-task-meta');
        const state = document.getElementById('musician-task-state');
        if (summary) summary.textContent = '请先登录网易云音乐';
        if (list) list.textContent = '';
        if (meta) meta.textContent = '';
        if (state) {
            state.textContent = '未读取';
            state.className = 'musician-state';
        }
        const receipt = document.getElementById('musician-note-receipt');
        if (receipt) {
            receipt.textContent = '';
            receipt.hidden = true;
        }
        const vipReceipt = document.getElementById('musician-vip-receipt');
        if (vipReceipt) {
            vipReceipt.textContent = '';
            vipReceipt.hidden = true;
        }
        setMusicianTaskStatus('');
    }

    function updateMusicianTaskAccess() {
        const allowed = canUseMusicianTasks();
        if (!allowed) musicianTaskAutoLoadedUserId = '';
        const scope = allowed ? `${currentHelperUserId()}:${GM_getValue(TOKEN_KEY, '')}` : '';
        if (scope !== musicianTaskScope) {
            musicianTaskScope = scope;
            resetMusicianTasks();
        }
        const tab = document.getElementById('musician-task-tab');
        const panel = document.getElementById('musician-task-panel');
        if (tab) tab.hidden = !allowed;
        if (panel) {
            panel.hidden = !allowed;
            if (!allowed && panel.classList.contains('active')) activateHelperTab('help');
        }
        const record = allowed && musicianTaskSnapshot
            ? GM_getValue(musicianNoteRecordKey({ helperId: currentHelperUserId() }, musicianTaskSnapshot.account.id), null)
            : null;
        const blockReason = musicianNoteBlockReason(record);
        const official = document.getElementById('musician-note-official');
        if (official) {
            const task = musicianNotebookProgress(musicianTaskSnapshot);
            const showOfficial = record?.state === 'security-blocked' && record?.noteVersion === CURRENT_VERSION
                && musicianTaskSnapshot?.info.isMusician === true
                && Boolean(task && !task.done);
            if (showOfficial && official.hidden) {
                const body = document.getElementById('musician-note-official-body');
                if (body) body.value = musicianOfficialNoteText(document.getElementById('musician-note-body')?.value);
            }
            official.hidden = !showOfficial;
        }
        const canManualDeleteTest = record?.state === 'published' && record.deleteState !== 'deleted'
            && /^[1-9]\d*$/.test(String(record.eventId || ''));
        const vipRecord = allowed && musicianTaskSnapshot
            ? GM_getValue(musicianVipClaimRecordKey({ helperId: currentHelperUserId() }, musicianTaskSnapshot.account.id), null)
            : null;
        const vipCycle = musicianTaskSnapshot ? musicianVipClaimCycle(musicianTaskSnapshot) : '';
        const vipBlockReason = musicianVipClaimBlockReason(vipRecord, vipCycle);
        const vipReceiptText = musicianVipClaimReceiptText(vipRecord, musicianTaskSnapshot);
        const canManualVipClaim = Boolean(allowed && musicianTaskSnapshot && musicianVipClaimEligible(musicianTaskSnapshot));
        const canResolveVip = Boolean(allowed && musicianTaskSnapshot && musicianVipClaimSameCycle(vipRecord, vipCycle)
            && ['pending', 'uncertain', 'account-abnormal', 'not-musician', 'not-satisfied', 'not-logged-in'].includes(vipRecord?.state));
        for (const id of ['musician-task-refresh', 'musician-vip-claim', 'musician-vip-resolve', 'musician-image-probe', 'musician-note-publish', 'musician-note-resolve', 'musician-note-delete-test', 'musician-note-official-copy', 'musician-note-official-refresh']) {
            const button = document.getElementById(id);
            const needsSnapshot = id === 'musician-vip-claim' || id === 'musician-vip-resolve'
                || id === 'musician-note-publish' || id === 'musician-note-resolve' || id === 'musician-note-delete-test';
            if (button) button.disabled = !allowed || musicianTaskBusy || (needsSnapshot && !musicianTaskSnapshot)
                || (id === 'musician-vip-claim' && (!canManualVipClaim || !!vipBlockReason))
                || (id === 'musician-vip-resolve' && !canResolveVip)
                || (id === 'musician-note-publish' && !!blockReason)
                || (id === 'musician-note-delete-test' && !canManualDeleteTest);
        }
        const autoClaim = document.getElementById('musician-vip-auto-claim');
        if (autoClaim) {
            autoClaim.disabled = !allowed;
            autoClaim.checked = musicianVipAutoClaimEnabled();
        }
        const claimButton = document.getElementById('musician-vip-claim');
        if (claimButton) claimButton.hidden = !canManualVipClaim;
        const vipResolveButton = document.getElementById('musician-vip-resolve');
        if (vipResolveButton) vipResolveButton.hidden = !canResolveVip;
        const vipReceipt = document.getElementById('musician-vip-receipt');
        if (vipReceipt) {
            vipReceipt.textContent = vipReceiptText;
            vipReceipt.hidden = !vipReceiptText;
        }
        const autoDelete = document.getElementById('musician-note-auto-delete');
        if (autoDelete) {
            autoDelete.disabled = !allowed;
            autoDelete.checked = musicianNoteAutoDeleteEnabled();
        }
        const libraryAuto = document.getElementById('musician-note-library-auto');
        const libraryConfig = economyState && economyState.noteLibrary;
        if (libraryAuto) {
            libraryAuto.disabled = !allowed || !(libraryConfig && libraryConfig.enabled);
            libraryAuto.checked = musicianNoteLibraryAutoEnabled();
        }
        const libraryHint = document.getElementById('musician-note-library-hint');
        if (libraryHint) {
            libraryHint.textContent = libraryConfig && libraryConfig.enabled
                ? `默认关闭。每天最多领取 1 篇，扣 ${libraryConfig.drawPriceLdc} LDC（钱包余额 ${(currentUserState && currentUserState.ldcBalance) || '0'} LDC）；同日重复领取不再扣费，发布失败或结果不明不会自动重发。`
                : '图文库暂未开放。';
        }
        const resolveButton = document.getElementById('musician-note-resolve');
        if (resolveButton) resolveButton.hidden = !['pending', 'uncertain'].includes(record?.state)
            && !(record?.state === 'security-blocked' && record?.noteVersion !== CURRENT_VERSION);
        const deleteTestButton = document.getElementById('musician-note-delete-test');
        if (deleteTestButton) deleteTestButton.hidden = !canManualDeleteTest;
        const receipt = document.getElementById('musician-note-receipt');
        if (receipt) {
            receipt.textContent = blockReason;
            receipt.hidden = !blockReason;
        }
        const tabs = document.querySelector('.helper-tabs');
        if (tabs) tabs.style.gridTemplateColumns = `repeat(${allowed ? 4 : 3}, minmax(0, 1fr))`;
        resumeMusicianNoteProgressCheck();
    }

    function refreshMusicianTasksOnLoad(verifiedUser) {
        if (verifiedUser !== currentUserState || !canUseMusicianTasks() || musicianTaskBusy) return;
        const userId = currentHelperUserId();
        if (!userId || musicianTaskAutoLoadedUserId === userId) return;
        musicianTaskAutoLoadedUserId = userId;
        return runMusicianTaskAction('refresh', verifiedUser);
    }

    function setMusicianTaskStatus(message) {
        const element = document.getElementById('musician-task-status');
        if (element) {
            element.textContent = message || '';
            element.hidden = !message;
        }
    }

    function musicianOfficialNoteText(body) {
        const text = String(body || '').trim();
        if (!text) return MUSICIAN_NOTE_TOPIC;
        return text.includes(MUSICIAN_NOTE_TOPIC) ? text : `${MUSICIAN_NOTE_TOPIC} ${text}`;
    }

    async function copyMusicianOfficialNote() {
        updateMusicianTaskAccess();
        const official = document.getElementById('musician-note-official');
        const draft = document.getElementById('musician-note-official-body');
        if (!official || official.hidden || !draft || musicianTaskBusy) return;
        const text = musicianOfficialNoteText(draft.value);
        if (text.length > 2000) {
            setMusicianTaskStatus('加上任务话题后超过 2000 字，请缩短正文。');
            return;
        }
        draft.value = text;
        const epoch = musicianTaskEpoch;
        let copied = false;
        try {
            await navigator.clipboard.writeText(text);
            copied = true;
        } catch {}
        if (epoch !== musicianTaskEpoch || official.hidden || !canUseMusicianTasks()) return;
        if (!copied) {
            draft.focus();
            draft.select();
        }
        setMusicianTaskStatus(copied ? '已复制正文。请在网易云官方编辑器粘贴、选图并发布。'
            : '浏览器未允许自动复制；已选中文本，可以手动复制。');
    }

    function assertMusicianTaskContext(context) {
        if (context.epoch !== musicianTaskEpoch || context.signal.aborted || !canUseMusicianTasks()
            || context.helperId !== currentHelperUserId() || context.token !== GM_getValue(TOKEN_KEY, '')) {
            throw new Error('Helper 登录或资格已变化，操作已停止，请重新读取任务。');
        }
    }

    async function verifyMusicianHelper(context) {
        assertMusicianTaskContext(context);
        const result = await callAPI('GET', '/me');
        assertMusicianTaskContext(context);
        if (!result || !result.user || String(result.user.userId) !== context.helperId) {
            throw new Error('无法确认当前 Helper 资格，未执行网易云操作。');
        }
        currentUserState = result.user;
        updatePrimaryAction();
        assertMusicianTaskContext(context);
    }

    function parseMusicianJson(text) {
        return JSON.parse(text.replace(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
            (literal) => /^-?\d{16,}$/.test(literal) ? JSON.stringify(literal) : literal));
    }

    function musicianCsrfToken() {
        const csrfMatch = String(document.cookie || '').match(/(?:^|;\s*)__csrf=([^;]*)/);
        return csrfMatch ? decodeURIComponent(csrfMatch[1]) : '';
    }

    async function musicianRequest(context, path, data = null) {
        assertMusicianTaskContext(context);
        const allowedPaths = new Set([
            '/api/nuser/account/get', '/api/nmusician/workbench/special/right/vip/info',
            '/upload/event/img/v1',
        ]);
        const url = new URL(path, window.location.origin);
        if (url.origin !== window.location.origin || !allowedPaths.has(url.pathname)) throw new Error('不允许的网易云接口');
        const controller = new AbortController();
        const abort = () => controller.abort();
        context.signal.addEventListener('abort', abort, { once: true });
        const timer = setTimeout(abort, 20000);
        try {
            const csrf = musicianCsrfToken();
            const body = data === null ? undefined : new URLSearchParams({ ...data, csrf_token: csrf }).toString();
            assertMusicianTaskContext(context);
            const response = await fetch(url.href, {
                method: data === null ? 'GET' : 'POST',
                credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal: controller.signal,
                headers: data === null ? { Accept: 'application/json' } : { Accept: 'application/json',
                    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
                },
                body,
            });
            const bytes = new Uint8Array(await response.arrayBuffer());
            assertMusicianTaskContext(context);
            if (!response.ok) {
                const error = new Error(`网易云接口 HTTP ${response.status}，未自动重试。`);
                error.httpStatus = response.status;
                throw error;
            }
            const text = new TextDecoder().decode(bytes);
            let payload;
            try { payload = parseMusicianJson(text); } catch {
                const error = new Error(`网易云接口返回${bytes.length ? '非 JSON 响应' : '空响应'}，未自动重试。`);
                error.httpStatus = response.status;
                error.responseFormat = bytes.length ? 'non-json' : 'empty';
                throw error;
            }
            const code = /^\d{3}$/.test(String(payload?.code)) ? Number(payload.code) : null;
            if (code !== 200) {
                const hasReceipt = !!(payload?.id || payload?.event || payload?.needPolling);
                const securityBlocked = code === 250 && !hasReceipt
                    && [payload?.message, payload?.msg].some((message) => typeof message === 'string' && message.trim() === '安全验证分享异常');
                const error = new Error(securityBlocked ? musicianNoteBlockReason({ state: 'security-blocked', noteVersion: CURRENT_VERSION })
                    : `网易云接口返回 ${code ?? '未知状态'}，请检查登录、任务资格或在 App 中完成验证。`);
                error.httpStatus = response.status;
                error.apiCode = code;
                error.code = code;
                error.hasReceipt = hasReceipt;
                throw error;
            }
            return payload;
        } finally {
            clearTimeout(timer);
            context.signal.removeEventListener('abort', abort);
        }
    }

    function musicianAesCbcEncryptBase64(plaintext, keyText) {
        const encoder = new TextEncoder();
        const keyBytes = encoder.encode(keyText);
        const iv = encoder.encode(MUSICIAN_WEAPI_IV);
        if (keyBytes.length !== 16 || iv.length !== 16) throw new Error('WEAPI 加密参数无效。');
        const bytes = encoder.encode(plaintext);
        const padding = 16 - (bytes.length % 16);
        const padded = new Uint8Array(bytes.length + padding);
        padded.set(bytes);
        padded.fill(padding, bytes.length);
        const roundKey = musicianAesExpandKey(keyBytes);
        const output = new Uint8Array(padded.length);
        let previous = iv;
        for (let offset = 0; offset < padded.length; offset += 16) {
            const block = padded.slice(offset, offset + 16);
            for (let index = 0; index < 16; index += 1) block[index] ^= previous[index];
            musicianAesEncryptBlock(block, roundKey);
            output.set(block, offset);
            previous = block;
        }
        return bytesToBase64(output);
    }

    function musicianWeapiSessionKey() {
        const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        const bytes = musicianRandomBytes(16);
        let output = '';
        for (let index = 0; index < 16; index += 1) output += alphabet[bytes[index] % alphabet.length];
        return output;
    }

    function musicianWeapiRsa(text, exponentHex = MUSICIAN_WEAPI_EXPONENT, modulusHex = MUSICIAN_WEAPI_MODULUS) {
        let plain = 0n;
        for (let index = 0; index < text.length; index += 1) {
            plain += BigInt(text.charCodeAt(index)) << BigInt(8 * index);
        }
        const modulus = BigInt(`0x${modulusHex}`);
        let base = plain % modulus;
        let exponent = BigInt(`0x${exponentHex}`);
        let result = 1n;
        while (exponent > 0n) {
            if (exponent & 1n) result = (result * base) % modulus;
            base = (base * base) % modulus;
            exponent >>= 1n;
        }
        const hex = result.toString(16);
        const pad = (4 - (hex.length % 4)) % 4;
        return '0'.repeat(pad) + hex;
    }

    function musicianWeapiEncode(payload) {
        const sessionKey = musicianWeapiSessionKey();
        const first = musicianAesCbcEncryptBase64(JSON.stringify(payload || {}), MUSICIAN_WEAPI_PRESET_KEY);
        const encText = musicianAesCbcEncryptBase64(first, sessionKey);
        const encSecKey = musicianWeapiRsa(sessionKey);
        return new URLSearchParams({ params: encText, encSecKey }).toString();
    }

    async function musicianWeapiRequest(context, path, data = {}) {
        assertMusicianTaskContext(context);
        const allowedPaths = new Set([MUSICIAN_VIP_GET_PATH]);
        const url = new URL(path, window.location.origin);
        if (url.origin !== window.location.origin || !allowedPaths.has(url.pathname)) throw new Error('不允许的网易云 WEAPI 接口');
        url.pathname = url.pathname.replace(/^\/api\//, '/weapi/');
        const csrf = musicianCsrfToken();
        const payload = { ...(data || {}) };
        if (csrf) {
            payload.csrf_token = csrf;
            url.search = new URLSearchParams({ csrf_token: csrf }).toString();
        } else {
            url.search = '';
        }
        const body = musicianWeapiEncode(payload);
        const controller = new AbortController();
        const abort = () => controller.abort();
        context.signal.addEventListener('abort', abort, { once: true });
        const timer = setTimeout(abort, 20000);
        try {
            assertMusicianTaskContext(context);
            const response = await fetch(url.href, {
                method: 'POST',
                credentials: 'same-origin',
                cache: 'no-store',
                redirect: 'error',
                signal: controller.signal,
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
                },
                body,
            });
            const bytes = new Uint8Array(await response.arrayBuffer());
            assertMusicianTaskContext(context);
            if (!response.ok) {
                const error = new Error(`网易云 WEAPI 接口 HTTP ${response.status}`);
                error.httpStatus = response.status;
                throw error;
            }
            const text = new TextDecoder().decode(bytes);
            let parsed;
            try {
                parsed = parseMusicianJson(text);
            } catch {
                const error = new Error(`网易云 WEAPI 接口返回${bytes.length ? '非 JSON 响应' : '空响应'}`);
                error.httpStatus = response.status;
                error.responseFormat = bytes.length ? 'non-json' : 'empty';
                throw error;
            }
            return { httpStatus: response.status, payload: parsed };
        } finally {
            clearTimeout(timer);
            context.signal.removeEventListener('abort', abort);
        }
    }

    function musicianVipAutoClaimEnabled() {
        return GM_getValue(MUSICIAN_VIP_AUTO_CLAIM_KEY, false) === true;
    }

    function musicianVipClaimRecordKey(context, accountId) {
        return `musicHelperMusicianVipClaim:v1:${context.helperId}:${accountId}`;
    }

    function musicianVipClaimCycle(snapshot) {
        const value = snapshot?.cycle ?? snapshot?.info?.furtherVipGetTime ?? snapshot?.info?.furtherTaskStartTime;
        if (value === null || value === undefined || value === '' || value === 0 || value === '0') return '';
        return String(value).trim();
    }

    function musicianVipClaimSameCycle(record, cycle) {
        return String(record?.cycle || '') === String(cycle || '');
    }

    function musicianVipClaimEligible(snapshot) {
        return Boolean(snapshot?.info?.isMusician === true && snapshot?.info?.canOpen === true);
    }

    function musicianVipClaimStatusText(record) {
        if (!record?.state || record.state === 'manually-cleared') return '';
        if (record.state === 'claimed') return '本期黑胶会员已由脚本申领成功。';
        if (record.state === 'already-received') return '本期黑胶会员已领取（code 1801），无需重复申领。';
        if (record.state === 'account-abnormal') return '网易云提示账号存在异常，暂不支持领取权益（code 1007），本周期已停止自动申领。';
        if (record.state === 'not-musician') return '当前账号未满足音乐人身份要求（code 1802），本周期不再自动申领。';
        if (record.state === 'not-satisfied') return '当前账号未达到本期黑胶会员领取条件（code 1803），本周期不再自动申领。';
        if (record.state === 'not-logged-in') return '上次申领时网易云登录态失效（code 301），未自动重试；请确认登录后手动申领或解除锁定。';
        if (record.state === 'pending') return '黑胶会员申领正在处理或上次结果未确认，不会自动重试。请先到音乐人「黑胶会员」页面核对。';
        const detail = record.apiCode !== undefined && record.apiCode !== null ? `网易云 code ${record.apiCode}`
            : record.responseFormat === 'missing-data' ? '接口返回 code 200 但缺少结果数据'
            : record.responseFormat === 'non-json' ? `HTTP ${record.httpStatus}，非 JSON 响应`
            : record.responseFormat === 'empty' ? `HTTP ${record.httpStatus}，空响应`
            : record.httpStatus ? `HTTP ${record.httpStatus}`
            : '网络请求异常';
        return `黑胶会员申领结果未确认（${detail}），已锁定本周期自动申领，不会自动重试。请先到音乐人「黑胶会员」页面核对。`;
    }

    function musicianVipClaimBlockReason(record, cycle) {
        if (!record?.state || record.state === 'manually-cleared') return '';
        if (!musicianVipClaimSameCycle(record, cycle)) return '';
        return musicianVipClaimStatusText(record);
    }

    function musicianVipClaimReceiptText(record, snapshot) {
        if (!record?.state || record.state === 'manually-cleared' || !snapshot) return '';
        const cycle = musicianVipClaimCycle(snapshot);
        if (musicianVipClaimSameCycle(record, cycle)) return musicianVipClaimStatusText(record);
        if ((record.state === 'claimed' || record.state === 'already-received') && snapshot?.info?.canOpen === false) {
            return musicianVipClaimStatusText(record);
        }
        return '';
    }

    function classifyMusicianVipClaimResult(payload, httpStatus) {
        const code = /^\d+$/.test(String(payload?.code)) ? Number(payload.code) : null;
        if (code === 200 && Boolean(payload?.data)) {
            return { state: 'claimed', httpStatus, apiCode: 200, shouldRefresh: true };
        }
        if (code === 200) {
            return { state: 'uncertain', httpStatus, apiCode: 200, responseFormat: 'missing-data' };
        }
        if (code === 1801) return { state: 'already-received', httpStatus, apiCode: 1801, shouldRefresh: true };
        if (code === 1802) return { state: 'not-musician', httpStatus, apiCode: 1802 };
        if (code === 1803) return { state: 'not-satisfied', httpStatus, apiCode: 1803 };
        if (code === 1007) return { state: 'account-abnormal', httpStatus, apiCode: 1007 };
        if (code === 301) return { state: 'not-logged-in', httpStatus, apiCode: 301 };
        return { state: 'uncertain', httpStatus, apiCode: code };
    }

    function classifyMusicianVipClaimError(error) {
        return {
            state: 'uncertain',
            httpStatus: Number.isInteger(error?.httpStatus) ? error.httpStatus : null,
            apiCode: Number.isInteger(error?.apiCode) ? error.apiCode : null,
            responseFormat: error?.responseFormat || (error?.httpStatus ? null : 'network'),
        };
    }

    async function executeMusicianVipClaim(context, snapshot, options = {}) {
        const manual = options.manual === true;
        assertMusicianTaskContext(context);
        await verifyMusicianHelper(context);
        const expectedId = snapshot.account.id;
        await readMusicianAccount(context, expectedId);
        if (!manual && !musicianVipAutoClaimEnabled()) return { handled: false };
        if (!musicianVipClaimEligible(snapshot)) {
            if (manual) throw new Error('当前尚未满足黑胶会员申领条件（需为音乐人且平台返回可领取）。');
            return { handled: false };
        }
        const recordKey = musicianVipClaimRecordKey(context, expectedId);
        const cycle = musicianVipClaimCycle(snapshot);
        const existing = GM_getValue(recordKey, null);
        const blocked = musicianVipClaimBlockReason(existing, cycle);
        if (blocked) {
            if (manual) throw new Error(blocked);
            return { handled: false };
        }
        const pendingRecord = {
            state: 'pending',
            cycle,
            accountId: expectedId,
            at: Date.now(),
            httpStatus: null,
            apiCode: null,
        };
        GM_setValue(recordKey, pendingRecord);
        updateMusicianTaskAccess();
        setMusicianTaskStatus('正在通过官方 WEAPI 申领黑胶会员，结果未明前不会重试…');
        let outcome;
        try {
            const response = await musicianWeapiRequest(context, MUSICIAN_VIP_GET_PATH, {});
            outcome = classifyMusicianVipClaimResult(response.payload, response.httpStatus);
        } catch (error) {
            if (context.epoch !== musicianTaskEpoch || context.signal.aborted || !canUseMusicianTasks()) throw error;
            outcome = classifyMusicianVipClaimError(error);
        }
        assertMusicianTaskContext(context);
        if (outcome.httpStatus !== null) await readMusicianAccount(context, expectedId);
        assertMusicianTaskContext(context);
        const nextRecord = {
            ...pendingRecord,
            state: outcome.state,
            httpStatus: outcome.httpStatus ?? null,
            apiCode: outcome.apiCode ?? null,
            responseFormat: outcome.responseFormat || null,
            updatedAt: Date.now(),
        };
        GM_setValue(recordKey, nextRecord);
        let refreshFailed = false;
        if (outcome.shouldRefresh) {
            try {
                await loadMusicianTasks(context, expectedId);
            } catch (error) {
                if (context.epoch !== musicianTaskEpoch || context.signal.aborted || !canUseMusicianTasks()) throw error;
                refreshFailed = true;
            }
        }
        updateMusicianTaskAccess();
        const baseMessage = musicianVipClaimStatusText(nextRecord);
        const suffix = refreshFailed ? '（刷新任务状态失败，请手动刷新核对。）'
            : outcome.shouldRefresh ? ' 已刷新最新任务状态。' : '';
        setMusicianTaskStatus(`${baseMessage}${suffix}`);
        return { handled: true, record: nextRecord };
    }

    async function maybeAutoClaimMusicianVip(context, snapshot) {
        if (!musicianVipAutoClaimEnabled() || !musicianVipClaimEligible(snapshot)) return { handled: false };
        if (!musicianVipClaimCycle(snapshot)) {
            setMusicianTaskStatus('平台未返回本期黑胶任务标识，已跳过自动申领；可手动点击“申领黑胶”。');
            return { handled: true };
        }
        const existing = GM_getValue(musicianVipClaimRecordKey(context, snapshot.account.id), null);
        if (musicianVipClaimBlockReason(existing, musicianVipClaimCycle(snapshot))) return { handled: false };
        if (!navigator.locks?.request) {
            setMusicianTaskStatus('当前浏览器缺少跨标签锁，已跳过自动申领黑胶会员。');
            return { handled: true };
        }
        return navigator.locks.request(MUSICIAN_VIP_CLAIM_LOCK, { ifAvailable: true }, async (lock) => {
            if (!lock) {
                setMusicianTaskStatus('其他标签页正在处理黑胶会员申领，本页已跳过自动申领。');
                return { handled: true };
            }
            return executeMusicianVipClaim(context, snapshot, { manual: false });
        });
    }

    async function resolveMusicianVipClaim(context) {
        if (!musicianTaskSnapshot) throw new Error('请先读取任务。');
        const account = await readMusicianAccount(context, musicianTaskSnapshot.account.id);
        const key = musicianVipClaimRecordKey(context, account.id);
        const record = GM_getValue(key, null);
        const cycle = musicianVipClaimCycle(musicianTaskSnapshot);
        if (!musicianVipClaimSameCycle(record, cycle)
            || !['pending', 'uncertain', 'account-abnormal', 'not-musician', 'not-satisfied', 'not-logged-in'].includes(record?.state)) {
            throw new Error('没有待核对或锁定的黑胶会员申领记录。');
        }
        if (!window.confirm(`请先到网易云音乐「音乐人黑胶会员」页面核对「${account.nickname}」的领取状态。\n确认未领取且需要解除本周期锁定吗？解除后不会自动重试；如需重试，请手动点击“申领黑胶”。`)) return;
        assertMusicianTaskContext(context);
        GM_setValue(key, { ...record, state: 'manually-cleared', clearedAt: Date.now() });
        setMusicianTaskStatus('已按你的核查解除黑胶申领锁定，没有自动重试。');
    }

    async function readMusicianAccount(context, expectedId = '') {
        const result = await musicianRequest(context, '/api/nuser/account/get');
        const accountId = String(result.account?.id || result.profile?.userId || '');
        if (!/^\d+$/.test(accountId)) {
            resetMusicianTasks();
            setMusicianTaskStatus('请先在当前网页登录网易云音乐。');
            throw new Error('请先在当前网页登录网易云音乐。');
        }
        if (expectedId && accountId !== expectedId) {
            resetMusicianTasks();
            setMusicianTaskStatus('网易云账号已切换，请重新读取任务并确认发布内容。');
            throw new Error('网易云账号已切换，请重新读取任务并确认发布内容。');
        }
        return { id: accountId, nickname: String(result.profile?.nickname || accountId) };
    }

    function normalizeMusicianTasks(info) {
        const result = [];
        const visit = (task, depth) => {
            if (!task || typeof task !== 'object' || depth > 5 || result.length >= 100) return;
            const children = Array.isArray(task.children) ? task.children : [];
            if (children.length) { children.forEach((child) => visit(child, depth + 1)); return; }
            if (!task.missionCode) return;
            const number = (value) => value !== null && value !== '' && value !== undefined && Number.isFinite(Number(value)) ? Number(value) : null;
            result.push({
                code: String(task.missionCode), name: String(task.name || task.missionCode),
                progress: number(task.progressRate), target: number(task.totalCompleteNum),
                text: String(task.taskProgressText || task.desc || ''),
                done: number(task.missionStatus) === 100,
            });
        };
        visit(info?.furtherTask, 0);
        return result;
    }

    async function loadMusicianTasks(context, expectedId = '') {
        const account = await readMusicianAccount(context, expectedId);
        if (musicianTaskSnapshot && musicianTaskSnapshot.account.id !== account.id) {
            resetMusicianTasks();
            setMusicianTaskStatus('网易云账号已切换，已清空旧账号内容，请再次读取。');
            throw new Error('网易云账号已切换，已清空旧账号内容，请再次读取。');
        }
        const response = await musicianRequest(context, '/api/nmusician/workbench/special/right/vip/info', { e_r: 'false' });
        const info = response.data;
        if (!info || typeof info.isMusician !== 'boolean') throw new Error('任务数据结构不符合预期，不能判断是否达标。');
        await readMusicianAccount(context, account.id);
        musicianTaskSnapshot = {
            account, info, tasks: normalizeMusicianTasks(info), refreshedAt: Date.now(),
            cycle: String(info.furtherVipGetTime || info.furtherTaskStartTime || ''),
        };
        renderMusicianTasks();
        return musicianTaskSnapshot;
    }

    function renderMusicianTasks() {
        if (!musicianTaskSnapshot) return;
        const { account, info, tasks, refreshedAt } = musicianTaskSnapshot;
        const date = (value) => {
            const timestamp = Number(value);
            if (!Number.isFinite(timestamp) || timestamp <= 0) return '未提供';
            const parsed = new Date(timestamp < 100000000000 ? timestamp * 1000 : timestamp);
            return Number.isNaN(parsed.getTime()) ? '未知' : parsed.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
        };
        const allDone = tasks.length > 0 && tasks.every((task) => task.done);
        const state = !info.isMusician ? { text: '非音乐人', className: 'warn' }
            : info.canOpen === true ? { text: '可领取', className: 'ok' }
            : allDone ? { text: '已达标', className: 'ok' }
            : { text: '进行中', className: '' };
        const stateElement = document.getElementById('musician-task-state');
        if (stateElement) {
            stateElement.textContent = state.text;
            stateElement.className = `musician-state ${state.className}`.trim();
        }
        const summary = document.getElementById('musician-task-summary');
        if (summary) summary.textContent = `${account.nickname} · UID ${account.id}`;
        const list = document.getElementById('musician-task-list');
        if (list) list.innerHTML = tasks.length ? tasks.map((task) => {
            const percentTask = /_v2$/i.test(task.code) && task.target === 100;
            const progressText = task.done ? '已完成' : task.progress == null ? '待确认'
                : percentTask ? `${task.progress}%`
                : task.target == null ? String(task.progress) : `${task.progress} / ${task.target}`;
            const percent = task.done ? 100
                : task.progress != null && task.target > 0 ? Math.min(100, Math.round(task.progress / task.target * 100)) : 0;
            return `<div class="musician-task-item ${task.done ? 'done' : ''}">
                <div class="musician-task-row"><span class="musician-task-name">${escapeHtml(task.name)}</span><span class="musician-task-value">${escapeHtml(progressText)}</span></div>
                <div class="musician-task-bar"><span style="width:${percent}%"></span></div>
                <div class="musician-task-note">${escapeHtml(task.done ? '平台已确认完成' : task.text || '平台未提供更详细的完成状态')}</div>
            </div>`;
        }).join('') : '<div class="musician-task-item"><div class="musician-task-note">平台没有返回进阶任务，不代表已经达标。</div></div>';
        const meta = document.getElementById('musician-task-meta');
        if (meta) meta.innerHTML = `
            <span><strong>领取开放：</strong>${escapeHtml(date(info.furtherVipGetTime))}</span>
            <span><strong>近 30 天历史播放：</strong>${escapeHtml(String(info.recentPlayCount30 ?? '未提供'))}（不等同本期有效播放）</span>
            <span><strong>更新于：</strong>${escapeHtml(date(refreshedAt))}</span>
        `;
    }

    function musicianNoteRecordKey(context, accountId) {
        return `musicHelperMusicianNote:v1:${context.helperId}:${accountId}`;
    }

    function validateMusicianNoteDraft(draft) {
        if (!draft.title || draft.title.length > 80 || !draft.body || draft.body.length > 2000) throw new Error('请填写标题（1–80 字）和正文（1–2000 字）。');
        if (!draft.file || !['image/jpeg', 'image/png', 'image/webp'].includes(draft.file.type)
            || draft.file.size <= 0 || draft.file.size > 5 * 1024 * 1024) throw new Error('请选择 JPG、PNG 或 WebP 图片，大小不超过 5 MB。');
    }

    function musicianNoteFailureState(error) {
        return error?.securityBlocked ? 'security-blocked' : error?.apiRejected ? 'rejected' : 'uncertain';
    }

    function musicianNoteAutoDeleteEnabled() {
        return GM_getValue(MUSICIAN_NOTE_AUTO_DELETE_KEY, false) === true;
    }

    function musicianNoteLibraryAutoEnabled() {
        return GM_getValue(MUSICIAN_NOTE_LIBRARY_AUTO_KEY, false) === true;
    }

    async function musicianFileToBase64(file) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = '';
        for (let index = 0; index < bytes.length; index += 0x8000) {
            binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
        }
        return btoa(binary);
    }

    async function contributeMusicianNote(draft, eventId) {
        try {
            if (!(economyState && economyState.noteLibrary && economyState.noteLibrary.enabled)) return '';
            const result = await callAPI('POST', '/notes/library', {
                title: draft.title, body: draft.body, imageMime: draft.file.type,
                imageBase64: await musicianFileToBase64(draft.file), neteaseEventId: eventId,
            });
            if (result && result.ok) return result.duplicate ? '该稿件已在图文库中。' : '已收录进图文库，感谢投稿。';
            return `图文库收录失败：${getPayloadErrorText(result, 'note_library_unavailable')}`;
        } catch {
            return '图文库收录失败，不影响本次发布。';
        }
    }

    async function maybeAutoPublishFromLibrary(context, snapshot) {
        if (!musicianNoteLibraryAutoEnabled() || !(economyState && economyState.noteLibrary && economyState.noteLibrary.enabled)) return false;
        const task = musicianNotebookProgress(snapshot);
        if (!snapshot?.info?.isMusician || !task || task.done) return false;
        const record = GM_getValue(musicianNoteRecordKey(context, snapshot.account.id), null);
        if (musicianNoteBlockReason(record) || !navigator.locks?.request) return false;
        let handled = false;
        await navigator.locks.request('music-helper-musician-note', { ifAvailable: true }, async (lock) => {
            if (!lock) return;
            handled = true;
            setMusicianTaskStatus('正在从图文库领取今日稿件…');
            const result = await callAPI('POST', '/notes/library/draw', {});
            assertMusicianTaskContext(context);
            if (!result || isApiErrorPayload(result) || !result.note) {
                throw new Error(`图文库取稿失败：${getPayloadErrorText(result, 'note_library_unavailable')}`);
            }
            if (result.ldcBalance !== undefined) {
                currentUserState = { ...(currentUserState || {}), ldcBalance: String(result.ldcBalance) };
                if (typeof currentParticipantState !== 'undefined' && currentParticipantState) {
                    currentParticipantState = { ...currentParticipantState, ldcBalance: String(result.ldcBalance) };
                }
            }
            const note = result.note;
            const binary = atob(String(note.imageBase64 || ''));
            const bytes = new Uint8Array(binary.length);
            for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
            const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[note.imageMime] || 'jpg';
            const file = new File([bytes], `library.${extension}`, { type: note.imageMime });
            const body = String(note.body || '').trim();
            const title = String(note.title || '').trim() || body.slice(0, 20);
            await publishMusicianNote(context, { title, body, file }, { source: 'library', chargedLdc: result.chargedLdc });
        });
        return handled;
    }

    function musicianNotebookProgress(snapshot, code = 'mission_code_musician_notebook_publish') {
        return snapshot?.tasks?.find((task) => task.code === code) || null;
    }

    function stopMusicianNoteProgressCheck() {
        if (musicianNoteProgressTimer !== null) {
            clearTimeout(musicianNoteProgressTimer);
            musicianNoteProgressTimer = null;
        }
        musicianNoteProgressBusy = false;
    }

    function scheduleMusicianNoteProgressCheck(delay = MUSICIAN_NOTE_PROGRESS_DELAY_MS) {
        stopMusicianNoteProgressCheck();
        musicianNoteProgressTimer = setTimeout(() => {
            musicianNoteProgressTimer = null;
            void runMusicianNoteProgressCheck();
        }, delay);
    }

    function rearmLegacyMusicianNoteDelete(key, record) {
        if (record?.state !== 'published' || record.autoDelete !== true
            || !['delete-failed', 'delete-uncertain'].includes(record.deleteState)
            || ['xeapi', 'xeapi-retry'].includes(record.deletePath)
            || !/^[1-9]\d*$/.test(String(record.eventId || ''))) return record;
        const next = { ...record, deleteState: undefined, deleteCode: undefined,
            deleteHttpStatus: undefined, deletePath: 'xeapi-retry',
            deleteVersion: CURRENT_VERSION, nextAt: Date.now() };
        GM_setValue(key, next);
        return next;
    }

    function resumeMusicianNoteProgressCheck() {
        if (musicianNoteProgressTimer !== null || musicianNoteProgressBusy) return;
        if (!canUseMusicianTasks() || !musicianNoteAutoDeleteEnabled()) return;
        const helperId = currentHelperUserId();
        if (!helperId) return;
        let nextAt = null;
        for (const key of GM_listValues?.() || []) {
            if (!key.startsWith(`musicHelperMusicianNote:v1:${helperId}:`)) continue;
            const record = rearmLegacyMusicianNoteDelete(key, GM_getValue(key, null));
            if (record?.state !== 'published' || record.autoDelete !== true || record.deleteState) continue;
            const due = Number(record.nextAt);
            if (!Number.isFinite(due) || due <= 0) continue;
            if (nextAt === null || due < nextAt) nextAt = due;
        }
        if (nextAt === null) return;
        scheduleMusicianNoteProgressCheck(Math.max(0, nextAt - Date.now()));
    }

    function musicianNoteProgressDue(record) {
        if (!/^\d+$/.test(String(record?.nextAt || ''))) return false;
        return Date.now() >= Number(record.nextAt);
    }

    function musicianNoteProgressStatus(record) {
        if (record?.state !== 'published') return '';
        if (!musicianNoteAutoDeleteEnabled()) return '已开启不删除；不会回查或删除这篇笔记。';
        const detail = record.deleteCode ? `（code ${record.deleteCode}）`
            : record.deleteHttpStatus ? `（HTTP ${record.deleteHttpStatus}）` : '';
        const stage = record.deleteStage ? `（阶段：${({
            cookie: '读取登录凭证', key: '构建 XEAPI 请求',
            request: '发送 XEAPI 请求', decode: '解析 XEAPI 响应',
        })[record.deleteStage] || record.deleteStage}）` : '';
        if (record.deleteState === 'deleted') return '任务进度已增加，这篇笔记已自动删除。';
        if (record.deleteState === 'delete-failed') return `任务进度已增加，但删除被网易云拒绝${detail}；未自动重试，请手动核查。`;
        if (record.deleteState === 'delete-uncertain') return `任务进度已增加，但删除结果无法确认${detail}${stage}；未自动重试，请手动核查。`;
        if (record.deleteState === 'progress-unchanged') return '已回查 5 次，仍未确认图文任务天数增加；没有删除这篇笔记。';
        if (record.deleteState === 'progress-uncertain') return '回查任务进度失败或结果不明；没有删除这篇笔记，也未继续重试。';
        if (record.deleteState === 'cycle-changed') return '任务周期已变化，没有删除上一周期发布的笔记。';
        if (record.deleteState === 'delete-pending') return '上次删除请求未收到明确响应；未自动重试，可在「调试与异常处理」中测试删除本篇记录笔记或手动核查。';
        if (!musicianNoteProgressDue(record)) return '发布成功；5 分钟后回查任务进度，只有计数增加才删除这篇笔记。';
        return '任务进度尚未增加，稍后继续回查。';
    }

    function musicianNoteBlockReason(record) {
        if (record?.state === 'security-blocked' && record?.noteVersion === CURRENT_VERSION) return '网易云拒绝本次发布：安全验证分享异常（code 250）。脚本不会重试，也不能通过「已核查未发布」解除。仍需发布时，请使用网易云官方编辑器并完成页面要求的验证。';
        if (record?.state === 'pending' || record?.state === 'uncertain') return '上次发布结果待核对。请先在网易云动态页确认，不能直接重发。';
        if (record?.state === 'published' && record.day === currentBeijingDateKey()) {
            const deleteNote = musicianNoteProgressStatus(record);
            return `今天已发布一篇，本脚本不在同一天重复发布。${deleteNote ? `\n${deleteNote}` : ''}`;
        }
        return '';
    }

    function deferMusicianNoteProgressRecord(key, record, terminalState) {
        const attempts = Number(record?.progressAttempts || 0) + 1;
        if (attempts >= MUSICIAN_NOTE_PROGRESS_MAX_ATTEMPTS) {
            GM_setValue(key, { ...record, progressAttempts: attempts, deleteState: terminalState });
            return;
        }
        GM_setValue(key, { ...record, progressAttempts: attempts,
            nextAt: Date.now() + MUSICIAN_NOTE_PROGRESS_INTERVAL_MS });
    }

    async function runMusicianNoteProgressCheck() {
        if (musicianNoteProgressBusy) return;
        const helperId = currentHelperUserId();
        if (!canUseMusicianTasks() || !helperId) return;
        if (!musicianNoteAutoDeleteEnabled()) return;
        const scopedRecords = [];
        for (const key of GM_listValues?.() || []) {
            if (!key.startsWith('musicHelperMusicianNote:v1:')) continue;
            const value = rearmLegacyMusicianNoteDelete(key, GM_getValue(key, null));
            if (value?.state !== 'published' || value.autoDelete !== true || value.deleteState) continue;
            if (key.startsWith(`musicHelperMusicianNote:v1:${helperId}:`)) scopedRecords.push({ key, value });
        }
        if (!scopedRecords.length) return;
        musicianNoteProgressBusy = true;
        const context = { epoch: musicianTaskEpoch, token: GM_getValue(TOKEN_KEY, ''),
            helperId, signal: new AbortController().signal };
        try {
            await verifyMusicianHelper(context);
            for (const { key, value } of scopedRecords) {
                let enteredDelete = false;
                let progressAfter = null;
                try {
                    assertMusicianTaskContext(context);
                    if (!musicianNoteAutoDeleteEnabled()) break;
                    if (!musicianNoteProgressDue(value)) continue;
                    const snapshot = await loadMusicianTasks(context, value.accountId);
                    if (String(snapshot.cycle || '') !== String(value.cycle || '')) {
                        GM_setValue(key, { ...value, deleteState: 'cycle-changed' });
                        continue;
                    }
                    const task = musicianNotebookProgress(snapshot);
                    const before = Number(value.progress);
                    const after = Number(task?.progress);
                    if (!Number.isFinite(before) || !Number.isFinite(after) || after <= before) {
                        deferMusicianNoteProgressRecord(key, value, 'progress-unchanged');
                        continue;
                    }
                    enteredDelete = true;
                    progressAfter = after;
                    GM_setValue(key, { ...value, deleteState: 'delete-pending', deletePath: 'xeapi',
                        deleteVersion: CURRENT_VERSION, progressAfter: after });
                    const outcome = await deleteMusicianNote(context, value.eventId);
                    GM_setValue(key, { ...value, progressAfter: after,
                        deletePath: 'xeapi',
                        deleteVersion: CURRENT_VERSION,
                        deleteState: outcome.status === 'success' ? 'deleted'
                            : outcome.status === 'failed' ? 'delete-failed' : 'delete-uncertain',
                        deleteCode: outcome.code, deleteHttpStatus: outcome.httpStatus,
                        deleteStage: outcome.stage || null });
                } catch (error) {
                    if (context.epoch !== musicianTaskEpoch || context.signal.aborted) return;
                    if (enteredDelete) {
                        GM_setValue(key, { ...value, progressAfter, deletePath: 'xeapi',
                            deleteVersion: CURRENT_VERSION, deleteState: 'delete-uncertain',
                            deleteCode: null, deleteHttpStatus: null, deleteStage: 'request' });
                        continue;
                    }
                    deferMusicianNoteProgressRecord(key, GM_getValue(key, value), 'progress-uncertain');
                }
            }
        } catch (error) {
            if (context.epoch === musicianTaskEpoch && !context.signal.aborted && canUseMusicianTasks()) {
                for (const { key, value } of scopedRecords) {
                    deferMusicianNoteProgressRecord(key, GM_getValue(key, value), 'progress-uncertain');
                }
            }
        } finally {
            musicianNoteProgressBusy = false;
            updateMusicianTaskAccess();
        }
    }

    function musicianMd5(bytes) {
        const shifts = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
        const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
        padded.set(bytes);
        padded[bytes.length] = 128;
        const view = new DataView(padded.buffer);
        view.setUint32(padded.length - 8, bytes.length * 8 >>> 0, true);
        view.setUint32(padded.length - 4, Math.floor(bytes.length * 8 / 4294967296), true);
        const state = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
        for (let offset = 0; offset < padded.length; offset += 64) {
            let [first, second, third, fourth] = state;
            for (let step = 0; step < 64; step += 1) {
                const round = Math.floor(step / 16);
                const mixed = round === 0 ? (second & third) | (~second & fourth)
                    : round === 1 ? (fourth & second) | (~fourth & third)
                    : round === 2 ? second ^ third ^ fourth : third ^ (second | ~fourth);
                const wordIndex = round === 0 ? step : round === 1 ? (5 * step + 1) % 16 : round === 2 ? (3 * step + 5) % 16 : 7 * step % 16;
                const constant = Math.floor(Math.abs(Math.sin(step + 1)) * 4294967296);
                const sum = (first + mixed + constant + view.getUint32(offset + wordIndex * 4, true)) >>> 0;
                const shift = shifts[round * 4 + step % 4];
                [first, second, third, fourth] = [fourth, (second + ((sum << shift) | (sum >>> (32 - shift)))) >>> 0, second, third];
            }
            [first, second, third, fourth].forEach((value, index) => { state[index] = (state[index] + value) >>> 0; });
        }
        return state.map((value) => Array.from({ length: 4 }, (_, index) => ((value >>> (index * 8)) & 255).toString(16).padStart(2, '0')).join('')).join('');
    }

    function musicianAesTables() {
        if (musicianAesTables.cache) return musicianAesTables.cache;
        const multiply = (a, b) => {
            let result = 0;
            for (let i = 0; i < 8; i += 1) {
                if (b & 1) result ^= a;
                const high = a & 128;
                a = (a << 1) & 255;
                if (high) a ^= 27;
                b >>= 1;
            }
            return result;
        };
        const power = (value, exponent) => {
            let result = 1;
            while (exponent) {
                if (exponent & 1) result = multiply(result, value);
                value = multiply(value, value);
                exponent >>= 1;
            }
            return result;
        };
        const sbox = new Uint8Array(256);
        const inverse = new Uint8Array(256);
        for (let value = 0; value < 256; value += 1) {
            const inverseValue = value ? power(value, 254) : 0;
            const transformed = inverseValue ^ (inverseValue << 1 | inverseValue >>> 7)
                ^ (inverseValue << 2 | inverseValue >>> 6) ^ (inverseValue << 3 | inverseValue >>> 5)
                ^ (inverseValue << 4 | inverseValue >>> 4) ^ 0x63;
            sbox[value] = transformed & 255;
            inverse[sbox[value]] = value;
        }
        musicianAesTables.cache = { sbox, inverse, multiply };
        return musicianAesTables.cache;
    }

    function musicianAesExpandKey(key) {
        const { sbox } = musicianAesTables();
        const words = key.length / 4;
        if (![4, 6, 8].includes(words)) throw new Error('AES 密钥长度无效。');
        const rounds = words + 6;
        const expanded = new Uint8Array(16 * (rounds + 1));
        expanded.set(key);
        let rcon = 1;
        for (let offset = key.length; offset < expanded.length; offset += 4) {
            const previous = expanded.subarray(offset - 4, offset);
            if (offset % key.length === 0) {
                const rotated = new Uint8Array([previous[1], previous[2], previous[3], previous[0]])
                    .map((value) => sbox[value]);
                rotated[0] ^= rcon;
                rcon = musicianAesTables().multiply(rcon, 2);
                expanded.set(rotated, offset);
            } else if (words > 6 && offset % key.length === 16) {
                expanded.set(previous.map((value) => sbox[value]), offset);
            } else {
                expanded.set(previous, offset);
            }
            for (let index = 0; index < 4; index += 1) {
                expanded[offset + index] ^= expanded[offset - key.length + index];
            }
        }
        return expanded;
    }

    function musicianAesAddRoundKey(state, roundKey, offset) {
        for (let index = 0; index < 16; index += 1) state[index] ^= roundKey[offset + index];
    }

    function musicianAesSubBytes(state, inverse = false) {
        const table = musicianAesTables()[inverse ? 'inverse' : 'sbox'];
        for (let index = 0; index < 16; index += 1) state[index] = table[state[index]];
    }

    function musicianAesShiftRows(state, inverse = false) {
        const copy = state.slice();
        for (let row = 0; row < 4; row += 1) {
            for (let column = 0; column < 4; column += 1) {
                const from = (column + (inverse ? -row : row) + 4) % 4;
                state[row + (column * 4)] = copy[row + (from * 4)];
            }
        }
    }

    function musicianAesMixColumns(state, inverse = false) {
        const { multiply } = musicianAesTables();
        for (let column = 0; column < 4; column += 1) {
            const offset = column * 4;
            const a = state.slice(offset, offset + 4);
            if (inverse) {
                state[offset] = multiply(a[0], 14) ^ multiply(a[1], 11) ^ multiply(a[2], 13) ^ multiply(a[3], 9);
                state[offset + 1] = multiply(a[0], 9) ^ multiply(a[1], 14) ^ multiply(a[2], 11) ^ multiply(a[3], 13);
                state[offset + 2] = multiply(a[0], 13) ^ multiply(a[1], 9) ^ multiply(a[2], 14) ^ multiply(a[3], 11);
                state[offset + 3] = multiply(a[0], 11) ^ multiply(a[1], 13) ^ multiply(a[2], 9) ^ multiply(a[3], 14);
            } else {
                state[offset] = multiply(a[0], 2) ^ multiply(a[1], 3) ^ a[2] ^ a[3];
                state[offset + 1] = a[0] ^ multiply(a[1], 2) ^ multiply(a[2], 3) ^ a[3];
                state[offset + 2] = a[0] ^ a[1] ^ multiply(a[2], 2) ^ multiply(a[3], 3);
                state[offset + 3] = multiply(a[0], 3) ^ a[1] ^ a[2] ^ multiply(a[3], 2);
            }
        }
    }

    function musicianAesEncryptBlock(state, roundKey) {
        const rounds = roundKey.length / 16 - 1;
        musicianAesAddRoundKey(state, roundKey, 0);
        for (let round = 1; round <= rounds; round += 1) {
            musicianAesSubBytes(state);
            musicianAesShiftRows(state);
            if (round < rounds) musicianAesMixColumns(state);
            musicianAesAddRoundKey(state, roundKey, round * 16);
        }
        return state;
    }

    function musicianAesDecryptBlock(state, roundKey) {
        const rounds = roundKey.length / 16 - 1;
        musicianAesAddRoundKey(state, roundKey, rounds * 16);
        for (let round = rounds - 1; round >= 0; round -= 1) {
            musicianAesShiftRows(state, true);
            musicianAesSubBytes(state, true);
            musicianAesAddRoundKey(state, roundKey, round * 16);
            if (round > 0) musicianAesMixColumns(state, true);
        }
        return state;
    }

    function musicianAesKey() {
        const bytes = new TextEncoder().encode(MUSICIAN_EAPI_KEY);
        if (bytes.length !== 16) throw new Error('删除接口所需的加密参数不可用。');
        return musicianAesExpandKey(bytes);
    }

    function musicianAesEcbEncrypt(text) {
        const bytes = new TextEncoder().encode(text);
        const padding = 16 - (bytes.length % 16);
        const padded = new Uint8Array(bytes.length + padding);
        padded.set(bytes);
        padded.fill(padding, bytes.length);
        const roundKey = musicianAesKey();
        const output = new Uint8Array(padded.length);
        for (let offset = 0; offset < padded.length; offset += 16) {
            output.set(musicianAesEncryptBlock(padded.slice(offset, offset + 16), roundKey), offset);
        }
        return Array.from(output, (value) => value.toString(16).padStart(2, '0')).join('').toUpperCase();
    }

    function musicianAesEcbDecryptBytes(hex) {
        if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 32 !== 0) throw new Error('删除接口返回了无法识别的加密数据。');
        const bytes = new Uint8Array(hex.length / 2);
        for (let index = 0; index < bytes.length; index += 1) {
            bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
        }
        const roundKey = musicianAesKey();
        const output = new Uint8Array(bytes.length);
        for (let offset = 0; offset < bytes.length; offset += 16) {
            output.set(musicianAesDecryptBlock(bytes.slice(offset, offset + 16), roundKey), offset);
        }
        const padding = output[output.length - 1];
        if (padding < 1 || padding > 16 || output.slice(output.length - padding).some((value) => value !== padding)) {
            throw new Error('删除接口返回的加密数据无效。');
        }
        return output.slice(0, output.length - padding);
    }

    function musicianAesEcbDecrypt(hex) {
        return new TextDecoder().decode(musicianAesEcbDecryptBytes(hex));
    }

    function ungzipEapiBytes(bytes) {
        if (bytes[0] !== 0x1f || bytes[1] !== 0x8b || bytes[2] !== 0x08) return bytes;
        const flags = bytes[3];
        let offset = 10;
        if (flags & 4) {
            const length = bytes[offset] | (bytes[offset + 1] << 8);
            offset += 2 + length;
        }
        if (flags & 8) { while (bytes[offset]) offset += 1; offset += 1; }
        if (flags & 16) offset += 2;
        if (flags & 2) offset += 2;
        const bitReader = () => {
            let position = offset;
            let buffer = 0;
            let bits = 0;
            return (count) => {
                while (bits < count) {
                    buffer |= bytes[position++] << bits;
                    bits += 8;
                }
                const value = buffer & ((1 << count) - 1);
                buffer >>>= count;
                bits -= count;
                return value;
            };
        };
        const read = bitReader();
        const fixedLengths = [];
        for (let index = 0; index < 288; index += 1) {
            fixedLengths.push(index <= 143 ? 8 : index <= 255 ? 9 : index <= 279 ? 7 : 8);
        }
        const distanceLengths = new Array(32).fill(5);
        const buildTable = (lengths) => {
            const counts = new Array(16).fill(0);
            for (const length of lengths) if (length) counts[length] += 1;
            const offsets = new Array(16).fill(0);
            for (let index = 1; index < 16; index += 1) {
                offsets[index] = offsets[index - 1] + counts[index - 1];
            }
            const symbols = [];
            for (let index = 0; index < lengths.length; index += 1) {
                if (lengths[index]) symbols[offsets[lengths[index]]++] = index;
            }
            return { counts, offsets, symbols };
        };
        const fixedTree = buildTable(fixedLengths);
        const distanceTree = buildTable(distanceLengths);
        const decodeSymbol = (readBits, table) => {
            let code = 0;
            let first = 0;
            let index = 0;
            for (let length = 1; length <= 15; length += 1) {
                code |= readBits(1);
                const count = table.counts[length];
                if (code - first < count) return table.symbols[index + code - first];
                index += count;
                first = (first + count) << 1;
                code <<= 1;
            }
            throw new Error('删除接口返回的压缩数据无效。');
        };
        const lengthBase = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
        const lengthExtra = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
        const distanceBase = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
        const distanceExtra = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
        const output = [];
        while (true) {
            const finalBlock = read(1);
            const type = read(2);
            if (type === 0) {
                read(32 - (offset % 8));
                const length = bytes[offset++] | (bytes[offset++] << 8);
                bytes[offset++] ; bytes[offset++] ;
                for (let index = 0; index < length; index += 1) output.push(bytes[offset++]);
            } else if (type === 1) {
                while (true) {
                    const symbol = decodeSymbol(read, fixedTree);
                    if (symbol < 256) { output.push(symbol); continue; }
                    if (symbol === 256) break;
                    const lengthIndex = symbol - 257;
                    const length = lengthBase[lengthIndex] + read(lengthExtra[lengthIndex]);
                    const distanceSymbol = decodeSymbol(read, distanceTree);
                    const distance = distanceBase[distanceSymbol] + read(distanceExtra[distanceSymbol]);
                    for (let index = 0; index < length; index += 1) {
                        output.push(output[output.length - distance]);
                    }
                }
            } else {
                throw new Error('删除接口返回的压缩格式不受支持。');
            }
            if (finalBlock) break;
        }
        return new Uint8Array(output);
    }

    function base64ToBytes(text) {
        const normalized = String(text || '').replace(/[^A-Za-z0-9+/=_-]/g, '').replace(/-/g, '+').replace(/_/g, '/');
        const clean = normalized.slice(0, normalized.indexOf('=') < 0 ? undefined : normalized.indexOf('='));
        const output = new Uint8Array(Math.floor(clean.length * 3 / 4));
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        let position = 0;
        let buffer = 0;
        let bits = 0;
        for (const character of clean) {
            const value = alphabet.indexOf(character);
            if (value < 0) continue;
            buffer = (buffer << 6) | value;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                output[position++] = (buffer >>> bits) & 255;
            }
        }
        return output.subarray(0, position);
    }

    function bytesToBase64(bytes) {
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        let output = '';
        for (let index = 0; index < bytes.length; index += 3) {
            const first = bytes[index];
            const second = bytes[index + 1];
            const third = bytes[index + 2];
            output += alphabet[first >>> 2];
            output += alphabet[((first & 3) << 4) | ((second ?? 0) >>> 4)];
            output += second === undefined ? '=' : alphabet[((second & 15) << 2) | ((third ?? 0) >>> 6)];
            output += third === undefined ? '=' : alphabet[third & 63];
        }
        return output;
    }

    function bytesToBase64Url(bytes) {
        return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function musicalBytesConcat(...parts) {
        const length = parts.reduce((total, part) => total + part.length, 0);
        const output = new Uint8Array(length);
        let offset = 0;
        for (const part of parts) {
            for (let index = 0; index < part.length; index += 1) {
                output[offset + index] = part[index];
            }
            offset += part.length;
        }
        return output;
    }

    function musicianAesEcbEncryptWithKey(keyBytes, plaintext) {
        const blockSize = 16;
        const bytes = typeof plaintext === 'string' ? new TextEncoder().encode(plaintext) : plaintext;
        const padding = blockSize - (bytes.length % blockSize);
        const padded = new Uint8Array(bytes.length + padding);
        padded.set(bytes);
        padded.fill(padding, bytes.length);
        const roundKey = musicianAesExpandKey(keyBytes);
        const output = new Uint8Array(padded.length);
        for (let offset = 0; offset < padded.length; offset += blockSize) {
            output.set(musicianAesEncryptBlock(padded.slice(offset, offset + blockSize), roundKey), offset);
        }
        return output;
    }

    function musicianAesEcbDecryptWithKey(keyBytes, ciphertext) {
        if (!ciphertext?.length || ciphertext.length % 16 !== 0) throw new Error('AES 密文长度无效。');
        const roundKey = musicianAesExpandKey(keyBytes);
        const output = new Uint8Array(ciphertext.length);
        for (let offset = 0; offset < ciphertext.length; offset += 16) {
            output.set(musicianAesDecryptBlock(ciphertext.slice(offset, offset + 16), roundKey), offset);
        }
        const padding = output[output.length - 1];
        if (padding < 1 || padding > 16 || output.slice(output.length - padding).some((value) => value !== padding)) {
            throw new Error('AES 填充无效。');
        }
        return output.slice(0, output.length - padding);
    }

    function musicianAesEcbDecryptBase64(text) {
        const bytes = base64ToBytes(text);
        return musicianAesEcbDecryptWithKey(new TextEncoder().encode(MUSICIAN_EAPI_KEY), bytes);
    }

    function musicianDecodeEapiResponse(bytes) {
        if (!bytes || !bytes.length) throw new Error('删除接口返回了空响应。');
        const text = new TextDecoder().decode(bytes).trim();
        if (text.startsWith('{')) return JSON.parse(text);
        if (!/^[0-9a-f]+$/i.test(text) && !/^[A-Za-z0-9+/]+={0,2}$/.test(text)) {
            throw new Error('删除接口返回了无法识别的响应。');
        }
        if (/^[0-9a-f]+$/i.test(text)) {
            const cipherText = text.length % 2 ? `0${text}` : text;
            const hex = Array.from(musicianAesEcbDecryptBytes(cipherText),
                (value) => value.toString(16).padStart(2, '0')).join('');
            return JSON.parse(musicianAesEcbDecrypt(hex));
        }
        const plain = musicianAesEcbDecryptBase64(text);
        return JSON.parse(new TextDecoder().decode(ungzipEapiBytes(plain)));
    }

    function musicianHexToBytes(value) {
        const hex = String(value || '');
        if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error('密钥格式无效。');
        const output = new Uint8Array(hex.length / 2);
        for (let index = 0; index < output.length; index += 1) {
            output[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
        }
        return output;
    }

    function musicianRandomBytes(length) {
        const output = new Uint8Array(length);
        crypto.getRandomValues(output);
        return output;
    }

    function musicianXeapiDevice() {
        if (!musicianXeapiDeviceId) {
            let stored = '';
            try { stored = String(GM_getValue(MUSICIAN_XEAPI_DEVICE_KEY, '') || ''); } catch {}
            if (!/^[0-9a-f]{32}$/i.test(stored)) {
                stored = Array.from(musicianRandomBytes(16),
                    (value) => value.toString(16).padStart(2, '0')).join('');
                try { GM_setValue(MUSICIAN_XEAPI_DEVICE_KEY, stored); } catch {}
            }
            musicianXeapiDeviceId = stored.toLowerCase();
        }
        return musicianXeapiDeviceId;
    }

    async function musicianHmacSha256(keyBytes, dataBytes) {
        const key = await crypto.subtle.importKey('raw', keyBytes,
            { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        return new Uint8Array(await crypto.subtle.sign('HMAC', key, dataBytes));
    }

    function musicianGmRequest(options) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest !== 'function') {
                reject(new Error('当前脚本缺少跨域请求能力。'));
                return;
            }
            const expectedOrigin = new URL(options.url).origin;
            const deadlineMs = options.timeout || 20000;
            let settled = false;
            let handle = null;
            let timer = null;
            const finish = (error, value) => {
                if (settled) return;
                settled = true;
                if (timer) clearTimeout(timer);
                options.signal?.removeEventListener?.('abort', abort);
                if (error) reject(error); else resolve(value);
            };
            const abort = () => {
                try { handle?.abort(); } catch {}
                finish(new Error('网络请求已取消。'));
            };
            const timeout = () => {
                try { handle?.abort(); } catch {}
                finish(new Error('网络请求超时。'));
            };
            if (options.signal?.aborted) {
                finish(new Error('网络请求已取消。'));
                return;
            }
            options.signal?.addEventListener?.('abort', abort, { once: true });
            timer = setTimeout(timeout, deadlineMs);
            try {
                const { signal: _signal, redirect: _redirect, ...requestOptions } = options;
                handle = GM_xmlhttpRequest({
                    ...requestOptions,
                    timeout: deadlineMs,
                    onload: (response) => {
                        try {
                            if (response?.finalUrl && new URL(response.finalUrl).origin !== expectedOrigin) {
                                finish(new Error('网络请求被重定向。'));
                                return;
                            }
                            finish(null, response);
                        } catch {
                            finish(new Error('网络响应地址无效。'));
                        }
                    },
                    onerror: () => finish(new Error('网络请求失败。')),
                    ontimeout: timeout,
                    onabort: () => finish(new Error('网络请求已取消。')),
                });
            } catch {
                finish(new Error('网络请求未能发起。'));
            }
        });
    }

    function musicianXeapiIdentityHeaders(musicU, deviceId, buildver) {
        return {
            'Accept': '*/*',
            'Accept-language': 'zh-CN,zh-Hans;q=0.9',
            'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
            'User-Agent': MUSICIAN_XEAPI_USER_AGENT,
            'X-Client-Enc-State': 'ENCRYPTED',
            'x-aeapi': 'true',
            'X-MAM-CustomMark': 'cronet',
            'x-os': MUSICIAN_XEAPI_OS,
            'x-osver': MUSICIAN_XEAPI_OS_VERSION,
            'x-appver': MUSICIAN_XEAPI_APP_VERSION,
            'x-buildver': buildver,
            'x-deviceid': deviceId,
            'x-sdeviceid': deviceId,
            'x-machineid': MUSICIAN_XEAPI_MODEL,
            'Referer': 'https://music.163.com',
        };
    }

    function musicianXeapiIdentityCookie(musicU, deviceId, buildver) {
        const cookies = [
            `os=${MUSICIAN_XEAPI_OS}`, `osver=${MUSICIAN_XEAPI_OS_VERSION}`,
            `appver=${MUSICIAN_XEAPI_APP_VERSION}`, `buildver=${buildver}`,
            `deviceId=${deviceId}`, `sDeviceId=${deviceId}`,
            `mobilename=${MUSICIAN_XEAPI_MODEL}`, `versioncode=${MUSICIAN_XEAPI_VERSION_CODE}`,
            '__remember_me=true',
        ];
        if (musicU) {
            cookies.unshift(`MUSIC_U=${encodeURIComponent(musicU)}`);
            cookies.push(`MUSIC_R_U=${encodeURIComponent(musicU)}`);
        }
        return cookies.join('; ');
    }

    function musicianCookieValue(name) {
        const pattern = new RegExp(`(?:^|;\\s*)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=([^;]*)`);
        const direct = document.cookie.match(pattern);
        if (direct) return Promise.resolve(decodeURIComponent(direct[1]));
        if (typeof GM_cookie === 'undefined' || typeof GM_cookie.list !== 'function') return Promise.resolve('');
        const queryOnce = (details) => new Promise((resolve) => {
            let settled = false;
            let timer = null;
            const finish = (cookies) => {
                if (settled) return;
                settled = true;
                if (timer) clearTimeout(timer);
                const cookie = Array.isArray(cookies) ? cookies.find((item) => item?.name === name) : null;
                resolve(cookie ? String(cookie.value || '') : '');
            };
            timer = setTimeout(() => finish(null), 2000);
            try {
                const result = GM_cookie.list(details, (cookies) => finish(cookies));
                if (result?.then) result.then(finish).catch(() => finish(null));
            } catch {
                finish(null);
            }
        });
        return queryOnce({ url: 'https://music.163.com/', name })
            .then((value) => value || queryOnce({ name }));
    }

    async function musicianXeapiPublicKey(signal) {
        if (musicianXeapiKeyCache && musicianXeapiKeyCache.nextUpdateTime > Date.now()) {
            return musicianXeapiKeyCache;
        }
        const signKey = new TextEncoder().encode(MUSICIAN_XEAPI_SIGN_KEY);
        const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)),
            (value) => String(value % 10)).join('');
        const timestamp = String(Date.now());
        const signature = bytesToBase64(await musicianHmacSha256(signKey,
            new TextEncoder().encode(`${timestamp}${nonce}`)));
        const deviceId = musicianXeapiDevice();
        const body = new URLSearchParams({
            appVersion: MUSICIAN_XEAPI_APP_VERSION,
            currentKeyVersion: musicianXeapiKeyCache?.version || '', deviceId, nonce,
            os: MUSICIAN_XEAPI_OS, requestType: 'active', signature,
            t1: '', t2: '', timestamp, uid: '',
        }).toString();
        const buildver = String(Date.now()).slice(0, 10);
        const response = await musicianGmRequest({
            method: 'POST', url: MUSICIAN_XEAPI_KEY_URL, data: body, anonymous: true,
            responseType: 'text', timeout: 12000, signal,
            headers: {
                ...musicianXeapiIdentityHeaders('', deviceId, buildver),
                Accept: 'application/json',
                Cookie: musicianXeapiIdentityCookie('', deviceId, buildver),
            },
        });
        if (response.status !== 200) throw new Error('XEAPI 密钥请求失败。');
        let reply;
        try { reply = JSON.parse(response.responseText); } catch {
            throw new Error('XEAPI 密钥响应无效。');
        }
        const data = reply?.data;
        if (Number(reply?.code) !== 200 || Number(data?.code ?? 200) !== 200 || !data.encryptedData) {
            throw new Error('XEAPI 密钥服务未返回可用密钥。');
        }
        const responseTimestamp = String(data.timestamp || '');
        const expected = bytesToBase64(await musicianHmacSha256(signKey,
            new TextEncoder().encode(`${responseTimestamp}${nonce}`)));
        if (!responseTimestamp || expected !== data.signature) throw new Error('XEAPI 密钥签名校验失败。');
        const encrypted = base64ToBytes(data.encryptedData);
        let state;
        try {
            state = JSON.parse(new TextDecoder().decode(
                musicianAesEcbDecryptWithKey(musicianHexToBytes(MUSICIAN_XEAPI_STATIC_KEY), encrypted)));
        } catch {
            throw new Error('XEAPI 密钥解密失败。');
        }
        const peer = base64ToBytes(state?.publicKey || '');
        if (peer.length !== 32 || !state?.sk || !state?.version) throw new Error('XEAPI 公钥内容不完整。');
        musicianXeapiKeyCache = { ...state, nextUpdateTime: Number(state.nextUpdateTime) || 0 };
        return musicianXeapiKeyCache;
    }

    async function musicianXeapiS(publicKey, dynamicKey, state = musicianXeapiKeyCache) {
        if (!state?.sk) throw new Error('XEAPI 会话信息不完整。');
        const peer = await crypto.subtle.importKey('raw', base64ToBytes(publicKey),
            { name: 'X25519' }, false, []);
        const ephemeral = await crypto.subtle.generateKey({ name: 'X25519' }, true, ['deriveBits']);
        const ephemeralRaw = new Uint8Array(await crypto.subtle.exportKey('raw', ephemeral.publicKey));
        const shared = new Uint8Array(await crypto.subtle.deriveBits(
            { name: 'X25519', public: peer }, ephemeral.privateKey, 256));
        const prk = await musicianHmacSha256(new Uint8Array(32), shared);
        const keyMaterial = await musicianHmacSha256(prk, musicalBytesConcat(ephemeralRaw, Uint8Array.of(1)));
        const aesKey = await crypto.subtle.importKey('raw', keyMaterial.slice(0, 16),
            { name: 'AES-GCM' }, false, ['encrypt']);
        const iv = musicianRandomBytes(12);
        const plaintext = new TextEncoder().encode(
            `${bytesToBase64(dynamicKey)}|${MUSICIAN_XEAPI_OS}|${state.sk}`);
        const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plaintext));
        return musicalBytesConcat(ephemeralRaw, iv, encrypted);
    }

    function musicianXeapiFormValue(value) {
        if (value === undefined || value === null) return null;
        if (typeof value === 'boolean') return value ? 'true' : 'false';
        if (typeof value === 'number' || typeof value === 'string') return String(value);
        return JSON.stringify(value);
    }

    async function musicianXeapiBody(path, payload, options = {}) {
        const state = await musicianXeapiPublicKey(options.signal);
        const staticKey = musicianHexToBytes(MUSICIAN_XEAPI_STATIC_KEY);
        const dynamicKey = musicianRandomBytes(16);
        const entries = Object.entries(payload || {})
            .map(([key, value]) => [key, musicianXeapiFormValue(value)])
            .filter((entry) => entry[1] !== null && entry[0] !== 'e_r')
            .sort(([first], [second]) => first.localeCompare(second));
        const formBody = new URLSearchParams(entries).toString();
        const existingQuery = String(path).includes('?') ? String(path).split('?').slice(1).join('?') : '';
        const query = existingQuery ? `${existingQuery}&e_r=true` : 'e_r=true';
        const envelope = { queryString: query };
        if (formBody) envelope.content = formBody;
        const inner = musicianAesEcbEncryptWithKey(staticKey,
            new TextEncoder().encode(JSON.stringify(envelope)));
        const random = musicianRandomBytes(16);
        const masked = new Uint8Array(inner.length);
        for (let index = 0; index < inner.length; index += 1) masked[index] = inner[index] ^ random[index & 15];
        const rotation = masked.length ? (random[0] & 15) % masked.length : 0;
        const middleBytes = musicalBytesConcat(masked.slice(rotation), masked.slice(0, rotation));
        const middle = musicalBytesConcat(random, middleBytes);
        const c = musicianAesEcbEncryptWithKey(dynamicKey, middle);
        const s = await musicianXeapiS(state.publicKey, dynamicKey, state);
        const r = musicianAesEcbEncryptWithKey(staticKey,
            new TextEncoder().encode(`${state.version}|`));
        return new URLSearchParams({
            C: bytesToBase64Url(c), S: bytesToBase64(s), R: bytesToBase64(r),
        }).toString();
    }

    async function musicianXeapiRequest(context, path, payload, options = {}) {
        assertMusicianTaskContext(context);
        const controller = new AbortController();
        const abort = () => controller.abort();
        context.signal.addEventListener('abort', abort, { once: true });
        const timer = setTimeout(abort, options.timeout || 20000);
        let stage = 'cookie';
        let authMode = 'none';
        try {
            const musicU = await musicianCookieValue('MUSIC_U');
            authMode = musicU ? 'gm-cookie' : 'browser-cookie';
            const deviceId = musicianXeapiDevice();
            stage = 'key';
            const body = await musicianXeapiBody(path, payload, { ...options, signal: controller.signal });
            assertMusicianTaskContext(context);
            const buildver = String(Date.now()).slice(0, 10);
            const headers = musicianXeapiIdentityHeaders(musicU, deviceId, buildver);
            if (musicU) headers['x-music-u'] = musicU;
            if (options.antiCheatToken) headers['X-antiCheatToken'] = options.antiCheatToken;
            if (options.headers) Object.assign(headers, options.headers);
            if (musicU || options.login === false) {
                headers.Cookie = musicianXeapiIdentityCookie(musicU, deviceId, buildver);
            }
            stage = 'request';
            const endpointPath = String(path).split('?')[0].replace(/^\/(?:xeapi|api)\//, '/').replace(/^(?!\/)/, '/');
            const endpointBase = (musicU || options.login === false)
                ? MUSICIAN_XEAPI_ENDPOINT : MUSICIAN_XEAPI_SAME_ORIGIN_ENDPOINT;
            const response = await musicianGmRequest({
                method: 'POST', url: `${endpointBase}${endpointPath}`, data: body,
                anonymous: false, responseType: 'arraybuffer', timeout: options.timeout || 20000,
                signal: controller.signal, headers,
            });
            assertMusicianTaskContext(context);
            if (response.status !== 200) {
                return { ok: false, status: response.status, stage, authMode,
                    failed: response.status >= 300 && response.status < 500 };
            }
            stage = 'decode';
            const decoded = await musicianXeapiDecode(new Uint8Array(response.response));
            return { ok: true, status: response.status, authMode, payload: decoded };
        } catch {
            return { ok: false, status: null, stage, authMode, failed: false,
                beforeRequest: stage === 'cookie' || stage === 'key' };
        } finally {
            clearTimeout(timer);
            context.signal.removeEventListener('abort', abort);
        }
    }

    async function musicianGunzip(bytes) {
        if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
        if (typeof DecompressionStream !== 'function') return null;
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Uint8Array(await new Response(stream).arrayBuffer());
    }

    async function musicianXeapiDecode(bytes) {
        const text = new TextDecoder().decode(bytes).trim();
        if (text.startsWith('{')) return parseMusicianJson(text);
        try {
            const plain = musicianAesEcbDecryptWithKey(new TextEncoder().encode(MUSICIAN_EAPI_KEY), bytes);
            const unzipped = await musicianGunzip(plain);
            const decoded = new TextDecoder().decode(unzipped || plain).trim();
            if (decoded.startsWith('{')) return parseMusicianJson(decoded);
        } catch {}
        if (/^[0-9a-f]+$/i.test(text) && text.length % 32 === 0) {
            const cipher = new Uint8Array(text.length / 2);
            for (let index = 0; index < cipher.length; index += 1) {
                cipher[index] = parseInt(text.slice(index * 2, index * 2 + 2), 16);
            }
            const plain = musicianAesEcbDecryptWithKey(new TextEncoder().encode(MUSICIAN_EAPI_KEY), cipher);
            const unzipped = await musicianGunzip(plain);
            return parseMusicianJson(new TextDecoder().decode(unzipped || plain).trim());
        }
        if (/^[A-Za-z0-9+/]+={0,2}$/.test(text)) {
            const plain = musicianAesEcbDecryptWithKey(new TextEncoder().encode(MUSICIAN_EAPI_KEY), base64ToBytes(text));
            const unzipped = await musicianGunzip(plain);
            return parseMusicianJson(new TextDecoder().decode(unzipped || plain).trim());
        }
        throw new Error('无法解析 XEAPI 响应。');
    }

    function musicianDeleteOutcome(payload, httpStatus = null) {
        const code = /^\d{3}$/.test(String(payload?.code)) ? Number(payload.code) : null;
        if (code === 200) return { status: 'success', httpStatus, code };
        if (code !== null && code >= 300 && code < 500) {
            return { status: 'failed', httpStatus, code,
                message: String(payload?.message || payload?.msg || '') };
        }
        return { status: 'uncertain', httpStatus, code };
    }

    async function deleteMusicianNote(context, eventId) {
        assertMusicianTaskContext(context);
        if (!/^[1-9]\d*$/.test(String(eventId || ''))) {
            return { status: 'uncertain', httpStatus: null, code: null };
        }
        const response = await musicianXeapiRequest(context, MUSICIAN_XEAPI_DELETE_PATH, { id: eventId });
        if (!response.ok) {
            return { status: response.failed ? 'failed' : 'uncertain',
                httpStatus: response.status, code: null, stage: response.stage, authMode: response.authMode };
        }
        return { ...musicianDeleteOutcome(response.payload, response.status), authMode: response.authMode };
    }

    function musicianNotePayload(draft, image) {
        const msg = `${MUSICIAN_NOTE_TOPIC} ${String(draft.body || '').trim()}`;
        if (msg.length > 2000) throw new Error('正文加上任务话题后超过 2000 字，请缩短正文。');
        return { title: draft.title, msg, type: 'noresource', pics: JSON.stringify([image]),
            uuid: crypto.randomUUID().replace(/-/g, ''), addComment: false,
            privacySetting: '0', socialSpaceVisible: 1 };
    }

    function musicianRequestError(status, code, message) {
        const error = new Error(message);
        error.httpStatus = status;
        error.apiCode = Number.isInteger(code) ? code : null;
        return error;
    }

    function musicianPublishResponse(response) {
        const code = /^\d{3}$/.test(String(response?.code)) ? Number(response.code) : null;
        if (code === 200) return { code, error: null };
        const hasReceipt = !!(response?.id || response?.event || response?.needPolling);
        const securityBlocked = code === 250 && !hasReceipt
            && [response?.message, response?.msg].some((message) => typeof message === 'string' && message.trim() === '安全验证分享异常');
        const error = musicianRequestError(null, code, securityBlocked
            ? musicianNoteBlockReason({ state: 'security-blocked', noteVersion: CURRENT_VERSION })
            : `网易云接口返回 ${code ?? '未知状态'}，请检查登录、任务资格或先完成官方验证。`);
        error.securityBlocked = securityBlocked;
        error.apiRejected = !hasReceipt && code !== null && code >= 300 && code < 500;
        return { code, error };
    }

    async function publishMusicianNoteWithXeapi(context, draft, image) {
        assertMusicianTaskContext(context);
        const payload = musicianNotePayload(draft, image);
        const response = await musicianXeapiRequest(context, MUSICIAN_XEAPI_SHARE_PATH, payload,
            { timeout: 30000 });
        if (!response.ok) {
            const failure = musicianRequestError(response.status, null, response.failed
                ? `网易云发布请求被拒绝（HTTP ${response.status}），结果待核对；不会自动重发。`
                : response.beforeRequest
                ? `网易云发布准备失败，尚未提交动态；未自动重试。（阶段：${response.stage}）`
                : `网易云发布请求失败，结果待核对；不会自动重发。（阶段：${response.stage}）`);
            failure.apiRejected = response.failed;
            failure.beforeSubmit = response.beforeRequest === true;
            throw failure;
        }
        const parsed = musicianPublishResponse(response.payload);
        if (parsed.error) throw parsed.error;
        return response.payload;
    }

    function musicianUploadUrl(node, allocation) {
        const url = new URL(node);
        if (!/^nosup-[a-z0-9-]+\.127\.net$/.test(url.hostname) || !['http:', 'https:'].includes(url.protocol)
            || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash) throw new Error('图片上传节点不在允许范围内。');
        if (!/^[a-zA-Z0-9_-]+$/.test(allocation.bucket || '') || !allocation.objectKey || !allocation.token) throw new Error('图片上传凭证不完整。');
        const segments = String(allocation.objectKey).split('/');
        if (segments.some((segment) => !segment || segment === '.' || segment === '..')) throw new Error('图片上传路径无效。');
        return `https://${url.hostname}/${allocation.bucket}/${segments.map(encodeURIComponent).join('/')}?version=1.0&offset=0&complete=true`;
    }

    function musicianUploadRequest(context, options, stage = '图片传输') {
        assertMusicianTaskContext(context);
        const url = new URL(options.url);
        const isDiscovery = options.method === 'GET' && url.hostname === 'wanproxy.127.net' && url.pathname === '/lbs';
        const isUpload = options.method === 'POST' && /^nosup-[a-z0-9-]+\.127\.net$/.test(url.hostname);
        if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash || (!isDiscovery && !isUpload)) {
            throw new Error('图片请求目标不在允许范围内。');
        }
        return new Promise((resolve, reject) => {
            let handle;
            let settled = false;
            let timer = null;
            const failure = (reason, response) => {
                const status = Number(response?.status);
                return new Error(`${stage}失败（${url.hostname}${status > 0 ? `，HTTP ${status}` : ''}）：${reason} 本次尚未提交动态，未自动重试。`);
            };
            const finish = (error, result) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                context.signal.removeEventListener('abort', abort);
                if (error) reject(error); else resolve(result);
            };
            const cancelRequest = () => { try { handle?.abort(); } catch {} };
            const abort = () => { finish(new Error(`${stage}已取消，本次尚未提交动态。`)); cancelRequest(); };
            const timeout = () => { finish(failure('请求超时，请检查代理或网络。')); cancelRequest(); };
            context.signal.addEventListener('abort', abort, { once: true });
            timer = setTimeout(timeout, 60000);
            try {
                handle = GM_xmlhttpRequest({
                    ...options, anonymous: true, redirect: 'error', timeout: 60000,
                    onload: (response) => {
                        try {
                            assertMusicianTaskContext(context);
                            if (response.finalUrl && new URL(response.finalUrl).origin !== url.origin) throw failure('请求被重定向，已停止。');
                            if (response.status < 200 || response.status >= 300) throw failure('图片服务未接受请求。', response);
                            finish(null, response);
                        } catch (error) { finish(error); }
                    },
                    onerror: (response) => finish(failure('请确认已覆盖安装最新版，并允许脚本访问 127.net 及其子域；再检查代理或网络。', response)),
                    ontimeout: timeout,
                    onabort: () => finish(new Error(`${stage}已取消，本次尚未提交动态。`)),
                });
            } catch {
                finish(failure('请求未能发起，请确认 Tampermonkey 跨域权限及版本。'));
            }
        });
    }

    async function musicianUploadNodes(context, bucket) {
        if (!/^[a-zA-Z0-9_-]+$/.test(bucket || '')) throw new Error('图片存储桶信息不完整。');
        const location = await musicianUploadRequest(context, {
            method: 'GET', url: `https://wanproxy.127.net/lbs?${new URLSearchParams({ version: '1.0', bucketname: bucket })}`,
        }, '查询上传节点');
        let nodes;
        try { nodes = parseMusicianJson(location.responseText)?.upload; } catch {}
        if (!Array.isArray(nodes) || !nodes.length || nodes.some((node) => typeof node !== 'string')) {
            throw new Error('查询上传节点失败：未返回有效节点列表。本次尚未提交动态。');
        }
        return nodes;
    }

    async function probeMusicianImageConnection(context) {
        setMusicianTaskStatus('正在测试图片节点查询连接，不上传图片，也不发布动态…');
        const nodes = await musicianUploadNodes(context, 'cloudmusic');
        const node = new URL(musicianUploadUrl(nodes[0], { bucket: 'cloudmusic', objectKey: 'connection-check', token: 'unused' })).hostname;
        setMusicianTaskStatus(`上传节点查询成功：${node}。此测试仅验证查询连接，不代表图片已能上传；没有上传图片或发布动态。`);
    }

    function musicianPictureInfo(info) {
        const readId = (name, fallback = '') => {
            const value = info[`${name}Str`] ?? info[name] ?? fallback;
            if (typeof value === 'number' && !Number.isSafeInteger(value)) throw new Error('图片 ID 精度不可靠，已停止。');
            const text = String(value);
            if (!/^\d+$/.test(text) || /^0+$/.test(text)) throw new Error('图片元数据不完整。');
            return text;
        };
        const originId = readId('originId');
        const squareId = readId('squareId');
        const rectangleId = readId('rectangleId');
        const width = Number(info.width);
        const height = Number(info.height);
        if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) throw new Error('图片尺寸无效。');
        return { originId, squareId, rectangleId, pcSquareId: readId('pcSquareId', squareId),
            pcRectangleId: readId('pcRectangleId', rectangleId), originJpgId: readId('originJpgId', originId), width, height, index: 0 };
    }

    async function uploadMusicianNoteImage(context, file) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        assertMusicianTaskContext(context);
        const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
        setMusicianTaskStatus('图片 1/4：通过 App 协议申请上传凭证，尚未提交动态…');
        const tokenResponse = await musicianXeapiRequest(context, MUSICIAN_XEAPI_NOS_TOKEN_PATH, {
            local: 'false', nos_product: 0, type: 'image',
            filename: `note.${extension}`, fileSize: bytes.length, md5: musicianMd5(bytes), ext: extension,
        });
        if (!tokenResponse.ok) throw new Error(`图片上传凭证请求失败（阶段：${tokenResponse.stage}），尚未提交动态，未自动重试。`);
        const allocation = tokenResponse.payload?.result;
        if (!allocation || !/^\d+$/.test(String(allocation.docId || ''))) throw new Error('图片上传凭证无效。');
        setMusicianTaskStatus('图片 2/4：查询上传节点，尚未提交动态…');
        const nodes = await musicianUploadNodes(context, allocation.bucket);
        const url = musicianUploadUrl(nodes[0], allocation);
        setMusicianTaskStatus('图片 3/4：传输图片，尚未提交动态…');
        await musicianUploadRequest(context, { method: 'POST', url, data: new Blob([bytes], { type: file.type }), headers: {
            'X-Nos-Token': allocation.token, 'Content-Type': file.type,
        } }, '上传图片');
        setMusicianTaskStatus('图片 4/4：确认图片信息，尚未提交动态…');
        const imageResponse = await musicianXeapiRequest(context,
            `${MUSICIAN_XEAPI_IMG_INFO_PATH}?${new URLSearchParams({ imgid: allocation.docId, format: extension })}`, {});
        if (!imageResponse.ok) throw new Error(`确认图片信息失败（阶段：${imageResponse.stage}），尚未提交动态，未自动重试。`);
        const image = imageResponse.payload;
        if (Number(image?.code) !== 200) throw new Error(`确认图片信息失败（code ${image?.code ?? '未知'}），尚未提交动态，未自动重试。`);
        return musicianPictureInfo(image.picInfo || {});
    }

    async function publishMusicianNote(context, draft, options = {}) {
        const fromLibrary = options.source === 'library';
        if (!musicianTaskSnapshot) throw new Error('请先读取任务并确认网易云账号。');
        const expectedId = musicianTaskSnapshot.account.id;
        const snapshot = await loadMusicianTasks(context, expectedId);
        const noteTask = snapshot.tasks.find((task) => task.code === 'mission_code_musician_notebook_publish');
        if (!snapshot.info.isMusician || !noteTask || noteTask.done) throw new Error('当前没有待完成的图文笔记任务，不发布。');
        const recordKey = musicianNoteRecordKey(context, expectedId);
        const previousRecord = GM_getValue(recordKey, null);
        const blocked = musicianNoteBlockReason(previousRecord);
        if (blocked) throw new Error(blocked);
        validateMusicianNoteDraft(draft);
        assertMusicianTaskContext(context);
        setMusicianTaskStatus('正在准备 App 发布；尚未上传图片或发布笔记…');
        const deleteHint = musicianNoteAutoDeleteEnabled()
            ? '发布后 5 分钟回查：只有图文任务天数增加，才自动删除这篇。'
            : '发布后不自动删除。';
        const libraryHint = economyState && economyState.noteLibrary && economyState.noteLibrary.enabled
            ? '\n发布成功后，这篇图文（含图片）会收录进图文库，供其他 Helper 取稿。' : '';
        if (!fromLibrary && !window.confirm(`将公开发布到「${snapshot.account.nickname}」（UID ${expectedId}）：\n\n${draft.title}\n${draft.body}\n\n图片：${draft.file.name}\n${deleteHint}${libraryHint}\n确认内容及图片授权后继续？`)) return;
        assertMusicianTaskContext(context);
        setMusicianTaskStatus('正在上传图片；尚未发布笔记…');
        const picture = await uploadMusicianNoteImage(context, draft.file);
        await verifyMusicianHelper(context);
        await readMusicianAccount(context, expectedId);
        const autoDelete = musicianNoteAutoDeleteEnabled();
        const record = { state: 'pending', day: currentBeijingDateKey(), cycle: snapshot.cycle,
            uuid: crypto.randomUUID().replace(/-/g, ''), at: Date.now(), noteVersion: CURRENT_VERSION,
            accountId: expectedId, autoDelete, progress: noteTask.progress,
            nextAt: Date.now() + MUSICIAN_NOTE_PROGRESS_DELAY_MS };
        GM_setValue(recordKey, record);
        setMusicianTaskStatus('正在提交笔记。若结果不明，不会自动重发。');
        let response;
        try {
            response = await publishMusicianNoteWithXeapi(context, draft, picture);
        } catch (error) {
            if (error?.beforeSubmit === true) {
                if (previousRecord === null && typeof GM_deleteValue === 'function') GM_deleteValue(recordKey);
                else GM_setValue(recordKey, previousRecord);
                throw error;
            }
            GM_setValue(recordKey, { ...record,
                state: musicianNoteFailureState(error),
                httpStatus: Number.isInteger(error.httpStatus) ? error.httpStatus : null,
                apiCode: Number.isInteger(error.apiCode) ? error.apiCode : null,
            });
            if (error.securityBlocked || error.apiRejected) throw error;
            const detail = error.apiCode !== undefined && error.apiCode !== null ? `网易云 code ${error.apiCode}`
                : error.responseFormat === 'non-json' ? `HTTP ${error.httpStatus}，非 JSON 响应，无法确认动态 ID`
                : error.responseFormat === 'empty' ? `HTTP ${error.httpStatus}，空响应，无法确认动态 ID`
                : error.httpStatus ? `HTTP ${error.httpStatus}`
                : '网络请求异常';
            throw new Error(`发布结果不明，已锁定重发。请先到网易云动态页核对。（${detail}）`);
        }
        const eventId = String(response.id || response.event?.id || '');
        if (!/^[1-9]\d*$/.test(eventId)) {
            GM_setValue(recordKey, { ...record, state: 'uncertain' });
            throw new Error('接口未返回有效动态 ID，结果待核对；不会自动重发。');
        }
        GM_setValue(recordKey, { ...record, state: 'published', eventId });
        if (autoDelete) scheduleMusicianNoteProgressCheck();
        const sourceText = fromLibrary ? `图文库稿件已发布（本次扣 ${options.chargedLdc || '0'} LDC），` : '笔记已发布，';
        setMusicianTaskStatus(`${sourceText}动态 ID ${eventId}。${musicianNoteProgressStatus(GM_getValue(recordKey, null))}`);
        if (!fromLibrary) {
            const contribution = await contributeMusicianNote(draft, eventId);
            if (contribution && context.epoch === musicianTaskEpoch) {
                setMusicianTaskStatus(`笔记已发布，动态 ID ${eventId}。${contribution}${musicianNoteProgressStatus(GM_getValue(recordKey, null))}`);
            }
        }
    }

    async function resolveMusicianNote(context) {
        if (!musicianTaskSnapshot) throw new Error('请先读取任务。');
        const account = await readMusicianAccount(context, musicianTaskSnapshot.account.id);
        const key = musicianNoteRecordKey(context, account.id);
        const record = GM_getValue(key, null);
        if (record?.state === 'security-blocked' && record?.noteVersion === CURRENT_VERSION) throw new Error(musicianNoteBlockReason(record));
        if (!['pending', 'uncertain', 'security-blocked'].includes(record?.state)) throw new Error('没有待核对的发布记录。');
        if (!window.confirm(`请先打开「${account.nickname}」的网易云动态页检查。\n只有确认上次没有发布成功，才可解除锁定；已发布请取消，避免重复发帖。\n你确认上次没有发布成功吗？`)) return;
        assertMusicianTaskContext(context);
        GM_setValue(key, { ...record, state: 'manually-cleared' });
        setMusicianTaskStatus('已按你的核查解除待确认记录，没有自动重发。');
    }

    async function manualTestDeleteMusicianNote(context) {
        if (!musicianTaskSnapshot) throw new Error('请先读取任务。');
        const account = await readMusicianAccount(context, musicianTaskSnapshot.account.id);
        const key = musicianNoteRecordKey(context, account.id);
        const record = GM_getValue(key, null);
        const eventId = String(record?.eventId || '');
        if (record?.state !== 'published' || record.deleteState === 'deleted' || !/^[1-9]\d*$/.test(eventId)) {
            throw new Error('当前没有可测试删除的本脚本已发布笔记记录。');
        }
        if (!window.confirm(`将向网易云发起一次 XEAPI 删除测试：\n账号：${account.nickname}（UID ${account.id}）\n动态 ID：${eventId}\n\n不会发布新笔记，也不会自动重试。确认继续吗？`)) return;
        assertMusicianTaskContext(context);
        setMusicianTaskStatus(`正在通过 XEAPI 测试删除动态 ID ${eventId}…`);
        const outcome = await deleteMusicianNote(context, eventId);
        assertMusicianTaskContext(context);
        const nextState = outcome.status === 'success' ? 'deleted'
            : outcome.status === 'failed' ? 'delete-failed' : 'delete-uncertain';
        GM_setValue(key, {
            ...record, deletePath: 'xeapi', deleteVersion: CURRENT_VERSION,
            deleteState: nextState, deleteCode: outcome.code,
            deleteHttpStatus: outcome.httpStatus, deleteStage: outcome.stage || null,
        });
        const modeLabel = outcome.authMode === 'gm-cookie' ? 'GM_cookie 凭证'
            : outcome.authMode === 'browser-cookie' ? '浏览器同源凭证' : '未获取凭证';
        const stageLabel = outcome.stage ? `，阶段：${({
            cookie: '读取登录凭证', key: '公钥握手/加密', request: '发送删除请求', decode: '解析响应',
        })[outcome.stage] || outcome.stage}` : '';
        const codeLabel = [
            outcome.httpStatus ? `HTTP ${outcome.httpStatus}` : '',
            outcome.code ? `code ${outcome.code}` : '',
        ].filter(Boolean).join('，');
        if (outcome.status === 'success') {
            setMusicianTaskStatus(`测试删除成功：动态 ID ${eventId} 已删除（${modeLabel}${codeLabel ? `，${codeLabel}` : ''}）。请刷新个人动态页核对。`);
        } else if (outcome.status === 'failed') {
            setMusicianTaskStatus(`测试删除被网易云拒绝：动态 ID ${eventId}（${modeLabel}${codeLabel ? `，${codeLabel}` : ''}${stageLabel}）；未自动重试。`);
        } else {
            setMusicianTaskStatus(`测试删除结果未确认：动态 ID ${eventId}（${modeLabel}${codeLabel ? `，${codeLabel}` : ''}${stageLabel}）；未自动重试。`);
        }
    }

    async function runMusicianTaskAction(action, verifiedUser = null) {
        if (musicianTaskBusy) return;
        updateMusicianTaskAccess();
        if (!canUseMusicianTasks()) { setMusicianTaskStatus('仅有效且未受限的 Helper 可使用。'); return; }
        const draft = action === 'publish' ? {
            title: document.getElementById('musician-note-title').value.trim(),
            body: document.getElementById('musician-note-body').value.trim(),
            file: document.getElementById('musician-note-image').files?.[0],
        } : null;
        musicianTaskBusy = true;
        musicianTaskController = new AbortController();
        const context = { epoch: musicianTaskEpoch, token: GM_getValue(TOKEN_KEY, ''),
            helperId: currentHelperUserId(), signal: musicianTaskController.signal };
        updateMusicianTaskAccess();
        const alreadyVerified = action === 'refresh' && verifiedUser === currentUserState;
        setMusicianTaskStatus(alreadyVerified ? '正在读取网易云任务…' : '正在核验 Helper 资格…');
        try {
            if (!alreadyVerified) await verifyMusicianHelper(context);
            if (action === 'refresh') {
                const snapshot = await loadMusicianTasks(context);
                const claimed = await maybeAutoClaimMusicianVip(context, snapshot);
                const autoPublished = await maybeAutoPublishFromLibrary(context, snapshot);
                if (!claimed?.handled && !autoPublished) setMusicianTaskStatus(alreadyVerified ? '' : '任务已刷新。');
            } else if (action === 'claim') {
                const snapshot = await loadMusicianTasks(context);
                if (!musicianVipClaimEligible(snapshot)) throw new Error('当前尚未满足黑胶会员申领条件（需为音乐人且平台返回可领取）。');
                if (!navigator.locks?.request) throw new Error('当前浏览器缺少跨标签锁，请使用新版 Chrome / Edge 的 HTTPS 页面。');
                await navigator.locks.request(MUSICIAN_VIP_CLAIM_LOCK, { ifAvailable: true }, async (lock) => {
                    if (!lock) throw new Error('其他标签页正在处理黑胶会员申领，请稍后再试。');
                    await executeMusicianVipClaim(context, snapshot, { manual: true });
                });
            } else if (action === 'vip-resolve') {
                if (!navigator.locks?.request) throw new Error('当前浏览器缺少跨标签锁，请使用新版 Chrome / Edge 的 HTTPS 页面。');
                await navigator.locks.request(MUSICIAN_VIP_CLAIM_LOCK, { ifAvailable: true }, async (lock) => {
                    if (!lock) throw new Error('其他标签页正在处理黑胶会员申领，请稍后再试。');
                    await resolveMusicianVipClaim(context);
                });
            } else if (action === 'probe') {
                await probeMusicianImageConnection(context);
            } else if (action === 'publish' || action === 'resolve' || action === 'delete-test') {
                if (!navigator.locks?.request) throw new Error('当前浏览器缺少跨标签锁，请使用新版 Chrome / Edge 的 HTTPS 页面。');
                await navigator.locks.request('music-helper-musician-note', { ifAvailable: true }, async (lock) => {
                    if (!lock) throw new Error('其他标签页正在处理笔记，请稍后再试。');
                    if (action === 'publish') await publishMusicianNote(context, draft);
                    else if (action === 'delete-test') await manualTestDeleteMusicianNote(context);
                    else await resolveMusicianNote(context);
                });
            }
        } catch (error) {
            if (context.epoch === musicianTaskEpoch) setMusicianTaskStatus(error.message || '操作失败，未自动重试。');
        } finally {
            musicianTaskBusy = false;
            musicianTaskController = null;
            updateMusicianTaskAccess();
        }
    }

    function activateHelperTab(tabName, persist = true) {
        const requestedTab = tabName === 'musician' && !canUseMusicianTasks() ? 'help' : tabName;
        const nextTab = ['help', 'wallet', 'account', 'musician'].includes(requestedTab) ? requestedTab : 'help';
        document.querySelectorAll('[data-helper-tab]').forEach((button) => {
            const active = button.dataset.helperTab === nextTab;
            button.classList.toggle('active', active);
            button.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        document.querySelectorAll('[data-helper-panel]').forEach((panel) => {
            panel.classList.toggle('active', panel.dataset.helperPanel === nextTab);
        });
        if (persist) GM_setValue('musicHelperActiveTab', nextTab);
    }

    function isRedPacketAvailable(campaign) {
        return isRedPacketVisible(campaign) && redPacketAvailability(campaign) === 'active'
            && !campaign.registration
            && (!campaign.claim || campaign.claim.status === 'failed');
    }

    function isRedPacketVisible(campaign) {
        const displayUntil = campaign.displayUntil ? Date.parse(campaign.displayUntil)
            : campaign.expiresAt ? Date.parse(campaign.expiresAt) + 3 * 86400000 : Infinity;
        return (!campaign.startsAt || Date.parse(campaign.startsAt) <= Date.now()) && displayUntil >= Date.now();
    }

    function redPacketCursor(campaign) {
        return campaign.displayCursor || `${campaign.startsAt || campaign.createdAt || ''}|${campaign.id}`;
    }

    function redPacketAvailability(campaign) {
        if (campaign.mode === 'timed') {
            if (['allocated', 'empty', 'closed'].includes(campaign.availability)) return campaign.availability;
            return campaign.expiresAt && Date.parse(campaign.expiresAt) <= Date.now() ? 'drawing' : campaign.availability;
        }
        if (campaign.availability === 'completed' || campaign.status === 'completed') return 'completed';
        if (campaign.status === 'closed') return 'closed';
        if (campaign.availability === 'expired' || (campaign.expiresAt && Date.parse(campaign.expiresAt) <= Date.now())) return 'expired';
        return campaign.availability || campaign.status;
    }

    function redPacketAudienceLabel(campaign) {
        const labels = { registered_wallet: '注册用户（有钱包）', temporary_helper: '限时 Helper', permanent_helper: '永久 Helper' };
        const groups = Array.isArray(campaign.audienceGroups) ? campaign.audienceGroups : campaign.audience === 'helper'
            ? ['temporary_helper', 'permanent_helper'] : ['registered_wallet', 'temporary_helper', 'permanent_helper'];
        return groups.map((group) => labels[group]).filter(Boolean).join(' / ') || '指定人群';
    }

    function closeRedPacketPopup() {
        redPacketRequestId += 1;
        redPacketForegroundRequestId = 0;
        redPacketBackgroundRefreshPending = false;
        redPacketReminderDismissed = true;
        const popup = document.getElementById('red-packets-popup');
        if (popup) popup.hidden = true;
        redPacketPages = [];
        redPacketPageIndex = 0;
        redPacketPageUser = '';
    }

    function bindRedPacketPopupControls() {
        document.getElementById('red-packets-open').onclick = () => void refreshRedPackets({ manual: true });
        document.getElementById('red-packets-refresh').onclick = () => void refreshRedPackets({ manual: true });
        document.getElementById('red-packets-close').onclick = () => {
            closeRedPacketPopup();
            document.getElementById('red-packets-open').focus();
        };
        document.getElementById('red-packets-previous').onclick = () => void changeRedPacketPage(-1);
        document.getElementById('red-packets-next').onclick = () => void changeRedPacketPage(1);
        document.getElementById('red-packets-popup').addEventListener('keydown', (event) => {
            if (event.key === 'Tab') {
                const controls = [...document.getElementById('red-packets-popup').querySelectorAll('button:not([disabled])')];
                const first = controls[0];
                const last = controls[controls.length - 1];
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }
        });
    }

    function unseenRedPackets(campaigns, remember = false) {
        const userId = redPacketNotificationUserId || redPacketCheckedUserId;
        if (!userId) return campaigns;
        const key = `musicHelperRedPacketCursor:v2:${userId}`;
        let cursor = String(GM_getValue(key, '') || '');
        try { cursor = [cursor, localStorage.getItem(key) || ''].sort().pop(); } catch {}
        const legacyKey = `musicHelperRedPacketSeen:v1:${userId}`;
        const stored = GM_getValue(legacyKey, []);
        let legacy = [];
        try { legacy = JSON.parse(localStorage.getItem(legacyKey) || '[]'); } catch {}
        const ids = new Set([...(Array.isArray(stored) ? stored : []), ...(Array.isArray(legacy) ? legacy : [])]);
        for (const campaign of campaigns) {
            if (campaign.seen || ids.has(campaign.id) || remember) cursor = [cursor, redPacketCursor(campaign)].sort().pop();
        }
        const unseen = campaigns.filter((campaign) => !campaign.seen && redPacketCursor(campaign) > cursor);
        if (cursor) {
            try { localStorage.setItem(key, cursor); } catch {}
            GM_setValue(key, cursor);
        }
        try { localStorage.removeItem(legacyKey); } catch {}
        GM_deleteValue(legacyKey);
        return unseen;
    }

    async function acknowledgeRedPackets(campaigns, userId, token) {
        if (!campaigns.length || userId !== (redPacketNotificationUserId || redPacketCheckedUserId) || token !== GM_getValue(TOKEN_KEY, '')) return false;
        try {
            const latest = campaigns.reduce((previous, campaign) => redPacketCursor(campaign) > redPacketCursor(previous) ? campaign : previous);
            const result = await callAPI('POST', '/red-packets/seen', { campaignId: latest.id });
            return result?.ok === true;
        } catch { return false; }
    }

    async function changeRedPacketPage(offset) {
        if (redPacketPageUser !== (redPacketNotificationUserId || redPacketCheckedUserId)) return;
        const next = redPacketPageIndex + offset;
        if (next < 0 || next >= redPacketPages.length) return;
        redPacketPageIndex = next;
        await renderRedPacketPage();
    }

    async function renderRedPacketPage() {
        const container = document.getElementById('red-packets-list');
        const popup = document.getElementById('red-packets-popup');
        if (!container || popup.hidden || redPacketPageUser !== (redPacketNotificationUserId || redPacketCheckedUserId)) return;
        const currentId = redPacketPages[redPacketPageIndex]?.id;
        redPacketPages = redPacketPages.filter(isRedPacketVisible);
        redPacketPageIndex = Math.max(0, redPacketPages.findIndex((campaign) => campaign.id === currentId));
        const campaign = redPacketPages[redPacketPageIndex];
        const pager = document.getElementById('red-packets-pagination');
        pager.hidden = redPacketPages.length < 2;
        document.getElementById('red-packets-page-label').textContent = `${redPacketPageIndex + 1} / ${redPacketPages.length}`;
        document.getElementById('red-packets-previous').disabled = redPacketPageIndex === 0;
        document.getElementById('red-packets-next').disabled = redPacketPageIndex >= redPacketPages.length - 1;
        if (!campaign) {
            container.textContent = '当前没有可展示的红包；结束超过 3 天的红包已隐藏。你可以刷新状态或点击右上角关闭。';
            return;
        }
        const claim = campaign.claim;
        const availability = redPacketAvailability(campaign);
        const timed = campaign.mode === 'timed';
        const stateLabel = ({ completed: '已领完', closed: '已关闭', expired: '已结束', registration_full: '报名已满',
            drawing: '报名已截止，正在分配', allocated: '分配已完成', empty: '无人报名' })[availability];
        const status = timed && claim?.status === 'failed' ? '本次发放未成功，该份额已退回。'
            : claim && claim.status !== 'failed' ? redPacketClaimMessage(claim)
            : campaign.registration && ['active', 'registration_full'].includes(availability) ? (campaign.participationOnly ? '已报名，截止后分配并扣减红包额度；仅参与，不发放。' : '已报名，截止后按报名顺序分配金额。')
            : stateLabel || (campaign.canClaim === false ? '此红包有领取条件，点击时将核验身份与钱包。'
                : campaign.participationOnly ? '仅参与，不发放；分配金额后仍扣减红包额度和份数。'
                : timed ? '报名时不分金额，截止后统一分配，等待管理员付款。' : '好运待拆，领取后即可查看你的红包金额。');
        const expiry = campaign.expiresAt ? `截止 ${new Date(campaign.expiresAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}（北京时间）` : '';
        const canClaim = isRedPacketAvailable(campaign);
        const assigned = claim && claim.status !== 'failed' && claim.amountLdc != null;
        const caption = claim?.payoutRequired === false ? '仅参与，不发放 · 已扣减额度'
            : claim?.status === 'succeeded' ? '你的红包 · 已到账' : '你的红包 · 已锁定，尚未到账';
        container.innerHTML = `<article class="helper-red-packet"><span class="helper-red-packet-badge">${timed ? '限时报名 · ' : '领取范围 · '}${escapeHtml(redPacketAudienceLabel(campaign))}</span><strong>${escapeHtml(campaign.title)}</strong><div class="helper-red-packet-value">${assigned ? `${escapeHtml(claim.amountLdc)}<small> LDC</small>` : '🧧'}</div><div class="helper-red-packet-caption">${assigned ? caption : escapeHtml(stateLabel || (timed ? '报名截止后分配' : '一份心意，等你开启'))}</div><div class="helper-red-packet-state">${escapeHtml(status)}</div>${canClaim ? `<button class="helper-btn helper-btn-danger" type="button" data-red-packet-claim="${escapeHtml(campaign.id)}" data-red-packet-mode="${timed ? 'timed' : 'instant'}" data-red-packet-participation-only="${campaign.participationOnly === true}">${timed ? '报名领红包' : claim ? '重新领取' : '拆开好运红包'}</button>` : ''}<p>${escapeHtml(expiry)}</p></article>`;
        container.scrollTop = 0;
        container.querySelectorAll('[data-red-packet-claim]').forEach((button) => {
            button.addEventListener('click', () => claimRedPacketFromPanel(button));
        });
        if (document.visibilityState !== 'hidden') {
            unseenRedPackets([campaign], true);
            if (!campaign.seen) {
                const userId = redPacketPageUser;
                const acknowledged = await acknowledgeRedPackets([campaign], userId, GM_getValue(TOKEN_KEY, ''));
                if (acknowledged && redPacketPageUser === userId) campaign.seen = true;
            }
        }
    }

    function stopRedPacketNotifications() {
        redPacketConnectionGeneration++;
        redPacketConnecting = false;
        clearTimeout(redPacketReconnectTimer);
        clearTimeout(redPacketConnectTimer);
        clearInterval(redPacketHeartbeatTimer);
        redPacketReconnectTimer = redPacketConnectTimer = redPacketHeartbeatTimer = null;
        const socket = redPacketSocket;
        redPacketSocket = null;
        if (socket) {
            socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
            socket.close();
        }
    }

    function scheduleRedPacketReconnect() {
        clearTimeout(redPacketReconnectTimer);
        if (!GM_getValue(TOKEN_KEY, '') || !redPacketNotificationUserId || navigator.onLine === false) return;
        const delay = Math.min(60000, 2000 * 2 ** Math.min(redPacketReconnectAttempt++, 5)) + Math.floor(Math.random() * 1000);
        redPacketReconnectTimer = setTimeout(() => {
            redPacketReconnectTimer = null;
            void connectRedPacketNotifications();
        }, delay);
    }

    async function connectRedPacketNotifications() {
        if (redPacketSocket || redPacketConnecting || !redPacketNotificationUserId
            || !GM_getValue(TOKEN_KEY, '') || navigator.onLine === false || typeof WebSocket !== 'function') return;
        const generation = redPacketConnectionGeneration;
        redPacketConnecting = true;
        try {
            const data = await callAPI('POST', '/red-packets/notification-ticket', {});
            if (generation !== redPacketConnectionGeneration || !GM_getValue(TOKEN_KEY, '')) return;
            if (!data?.ticket || String(data.userId) !== redPacketNotificationUserId) throw new Error('notification_ticket_unavailable');
            const target = new URL(data.streamUrl);
            if (target.protocol !== 'wss:' || !SERVICE_ORIGINS.includes(`https://${target.host}`)
                || target.pathname !== '/api/red-packets/stream' || target.username || target.password || target.search || target.hash) {
                throw new Error('notification_url_invalid');
            }
            target.searchParams.set('ticket', data.ticket);
            const socket = new WebSocket(target.href);
            redPacketSocket = socket;
            const reconnect = () => {
                if (generation !== redPacketConnectionGeneration || redPacketSocket !== socket) return;
                stopRedPacketNotifications();
                scheduleRedPacketReconnect();
            };
            redPacketConnectTimer = setTimeout(reconnect, 15000);
            socket.onopen = () => {
                if (generation !== redPacketConnectionGeneration) return;
                clearTimeout(redPacketConnectTimer);
                redPacketReconnectAttempt = 0;
                redPacketLastPong = Date.now();
                redPacketHeartbeatTimer = setInterval(() => {
                    if (Date.now() - redPacketLastPong > 90000) return reconnect();
                    try { socket.send('ping'); } catch { reconnect(); }
                }, 30000);
                void refreshRedPackets({ openIfAvailable: true, revealPanel: true });
                void refreshPaymentNotifications();
            };
            socket.onmessage = (event) => {
                if (generation !== redPacketConnectionGeneration || redPacketSocket !== socket) return;
                if (event.data === 'pong') { redPacketLastPong = Date.now(); return; }
                if (typeof event.data !== 'string' || event.data.length > 1024) return;
                const message = safeJSON(event.data);
                if (message?.type === 'red_packet_available' && /^rpk_[A-Za-z0-9_-]{1,100}$/.test(message.campaignId || '')) {
                    void refreshRedPackets({ openIfAvailable: true, revealPanel: true });
                }
                if (message?.type === 'payment_received') void refreshPaymentNotifications();
            };
            socket.onerror = reconnect;
            socket.onclose = reconnect;
        } catch {
            if (generation === redPacketConnectionGeneration) scheduleRedPacketReconnect();
        } finally {
            if (generation === redPacketConnectionGeneration) redPacketConnecting = false;
        }
    }

    function startRedPacketNotifications(userId) {
        if (redPacketNotificationUserId !== String(userId)) {
            stopRedPacketNotifications();
            redPacketNotificationUserId = String(userId);
            redPacketReconnectAttempt = 0;
            const receipts = document.getElementById('helper-payment-notifications');
            if (receipts) receipts.hidden = true;
        }
        void connectRedPacketNotifications();
        void refreshPaymentNotifications();
    }

    function resumeRedPacketNotifications() {
        if (!GM_getValue(TOKEN_KEY, '') || !redPacketNotificationUserId) return;
        if (redPacketSocket && Date.now() - redPacketLastPong > 90000) stopRedPacketNotifications();
        void connectRedPacketNotifications();
        void refreshRedPackets({ openIfAvailable: true, revealPanel: true });
        void refreshPaymentNotifications();
    }

    async function refreshPaymentNotifications() {
        const userId = redPacketNotificationUserId;
        const token = GM_getValue(TOKEN_KEY, '');
        const container = document.getElementById('helper-payment-notifications');
        if (!userId || !token || !container || document.visibilityState === 'hidden' || paymentNotificationRequest === userId) return;
        paymentNotificationRequest = userId;
        try {
            const data = await callAPI('GET', '/notifications/payments');
            if (userId !== redPacketNotificationUserId || token !== GM_getValue(TOKEN_KEY, '') || document.visibilityState === 'hidden') return;
            if (!Array.isArray(data?.notifications)) return;
            const notices = data.notifications.filter((notice) => ['red_packet_paid', 'redemption_paid'].includes(notice.kind));
            container.hidden = !notices.length;
            container.innerHTML = '<strong>到账通知</strong>' + notices.map((notice) => `<div class="helper-payment-receipt"><span>${notice.kind === 'red_packet_paid' ? '红包' : 'rcredit 兑换'}已到账</span><b>+ ${escapeHtml(notice.amountLdc)} LDC</b><small>${escapeHtml(new Date(notice.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }))}</small></div>`).join('') + '<button type="button" class="helper-btn helper-btn-ghost">我知道了</button>';
            container.querySelector('button').onclick = async (event) => {
                if (userId !== redPacketNotificationUserId || token !== GM_getValue(TOKEN_KEY, '')) return;
                event.target.disabled = true;
                try {
                    const result = await callAPI('POST', '/notifications/payments', { ids: notices.map((notice) => notice.id) });
                    if (result?.ok && userId === redPacketNotificationUserId) {
                        container.hidden = true;
                        void refreshPaymentNotifications();
                        void refreshRedPackets();
                    } else event.target.disabled = false;
                } catch { event.target.disabled = false; }
            };
        } catch {
        } finally {
            if (paymentNotificationRequest === userId) paymentNotificationRequest = null;
        }
    }

    function redPacketClaimMessage(claim) {
        const amount = claim.amountLdc == null ? '金额待确认' : `${claim.amountLdc} LDC`;
        if (claim.payoutRequired === false || claim.status === 'participated') return `已参与 ${amount}，已扣减红包额度；仅参与，不发放，无需等待付款。`;
        if (claim.status === 'succeeded') {
            return `已到账 ${amount}${claim.providerTradeNo ? ` · 流水 ${claim.providerTradeNo}` : ''}`;
        }
        if (claim.status === 'failed') return '本次发放未成功，份额已退回；红包仍开放时可重新领取。';
        if (claim.status === 'uncertain') return `已锁定 ${amount}，付款结果待确认。请勿重复操作；尚未确认到账。`;
        if (claim.status === 'requesting' || claim.status === 'pending') return `你领到了 ${amount}，等待管理员付款（尚未到账）。`;
        return `领取状态：${claim.status}`;
    }

    async function refreshRedPackets({ openIfAvailable = false, revealPanel = false, manual = false } = {}) {
        const container = document.getElementById('red-packets-list');
        const popup = document.getElementById('red-packets-popup');
        const panel = document.getElementById('music-helper-panel');
        const authToken = GM_getValue(TOKEN_KEY, '');
        if (!container || !authToken || (!revealPanel && panel.style.display === 'none')
            || (openIfAvailable && document.visibilityState === 'hidden')
            || (!openIfAvailable && !manual && popup.hidden)) return;
        if (revealPanel && redPacketForegroundRequestId) {
            redPacketBackgroundRefreshPending = true;
            return;
        }
        const userId = redPacketNotificationUserId || redPacketCheckedUserId;
        const requestId = ++redPacketRequestId;
        if (!revealPanel) redPacketForegroundRequestId = requestId;
        const currentId = !popup.hidden && redPacketPageUser === userId ? redPacketPages[redPacketPageIndex]?.id : '';
        if (manual && popup.hidden) {
            popup.hidden = false;
            container.textContent = '正在读取红包…';
            document.getElementById('red-packets-pagination').hidden = true;
            document.getElementById('red-packets-close').focus();
        }
        let data;
        try {
            data = await callAPI('GET', `/red-packets${currentId ? `?current=${encodeURIComponent(currentId)}` : ''}`);
        } catch {
            if (requestId === redPacketRequestId && !popup.hidden) container.textContent = '红包暂时无法读取，请点击刷新重试。';
            return;
        } finally {
            if (redPacketForegroundRequestId === requestId) {
                redPacketForegroundRequestId = 0;
                if (redPacketBackgroundRefreshPending) {
                    redPacketBackgroundRefreshPending = false;
                    queueMicrotask(() => {
                        if (requestId === redPacketRequestId) void refreshRedPackets({ openIfAvailable: true, revealPanel: true });
                    });
                }
            }
        }
        if (requestId !== redPacketRequestId || userId !== (redPacketNotificationUserId || redPacketCheckedUserId)
            || (openIfAvailable && document.visibilityState === 'hidden') || (!revealPanel && panel.style.display === 'none')) return;
        if (authToken !== GM_getValue(TOKEN_KEY, '')) {
            if (!popup.hidden) container.textContent = '登录状态已更新，请点击刷新红包。';
            return;
        }
        if (!data || isApiErrorPayload(data)) {
            if (!popup.hidden) container.textContent = getPayloadErrorText(data, '红包暂时无法读取，请点击刷新重试。');
            return;
        }
        const allCampaigns = (Array.isArray(data.campaigns) ? data.campaigns : []).filter(isRedPacketVisible).map((campaign) => ({ ...campaign }))
            .sort((left, right) => redPacketCursor(left) < redPacketCursor(right) ? -1 : redPacketCursor(left) > redPacketCursor(right) ? 1 : 0);
        const unseen = new Set(unseenRedPackets(allCampaigns));
        const canRemind = (campaign) => campaign.canClaim === true && isRedPacketAvailable(campaign);
        const remindClaimable = !revealPanel || !redPacketReminderDismissed;
        const available = allCampaigns.filter((campaign) => unseen.has(campaign)
            || (remindClaimable && canRemind(campaign)));
        const locallySeen = allCampaigns.filter((campaign) => !campaign.seen && !unseen.has(campaign));
        if (openIfAvailable && !available.length && popup.hidden) {
            const acknowledged = await acknowledgeRedPackets(locallySeen, userId, authToken);
            if (acknowledged && allCampaigns.length === 50 && requestId === redPacketRequestId) {
                void refreshRedPackets({ openIfAvailable, revealPanel });
            }
            return;
        }
        const campaigns = popup.hidden ? available : allCampaigns;
        if (openIfAvailable && available.length && revealPanel) {
            panel.style.display = 'block';
            document.getElementById('helper-toggle-btn').style.display = 'none';
        }
        if (openIfAvailable && available.length && popup.hidden) {
            popup.hidden = false;
            document.getElementById('red-packets-close').focus();
        }
        redPacketPageUser = userId;
        redPacketPages = campaigns;
        const preservedIndex = campaigns.findIndex((campaign) => campaign.id === currentId);
        redPacketPageIndex = preservedIndex >= 0 ? preservedIndex : manual ? Math.max(0, campaigns.findIndex(canRemind)) : 0;
        await renderRedPacketPage();
    }

    async function claimRedPacketFromPanel(button) {
        const campaignId = button && button.dataset.redPacketClaim;
        if (!campaignId || button.disabled) return;
        const timed = button.dataset.redPacketMode === 'timed';
        const participationOnly = button.dataset.redPacketParticipationOnly === 'true';
        if (!window.confirm(participationOnly ? (timed ? '确认报名？截止后分配并扣减红包额度，你的份额仅参与、不发放。' : '确认参与？正常分配并扣减红包额度和份数，但不会向你发款。') : timed ? '确认报名？截止后才分配金额，由管理员付款到已绑定的收款钱包。' : '现在领取会锁定一份红包，并由管理员通过易支付订单付款到当前绑定的收款应用。每个账号每个红包只能领取一次，确定继续吗？')) return;
        button.disabled = true;
        button.textContent = timed ? '正在报名…' : '正在领取…';
        try {
            const result = await callAPI('POST', `/red-packets/${encodeURIComponent(campaignId)}/claim`, {});
            if (!result || isApiErrorPayload(result)) {
                alert(getPayloadErrorText(result, '红包领取失败，请刷新后重试。'));
            } else if (result.registration) {
                alert(result.participationOnly ? '报名成功。截止后分配并扣减额度；仅参与，不发放。' : '报名成功。金额在报名截止后统一分配。');
            } else if (result.claim) {
                alert(redPacketClaimMessage(result.claim));
            }
        } catch {
            alert(timed ? '报名结果暂时无法确认，请刷新状态。' : '领取结果暂时无法确认。为避免重复发款，请刷新状态并联系管理员核对。');
        }
        await refreshRedPackets().catch(() => {});
    }

    function updatePrimaryAction() {
        const toggleButton = document.getElementById('toggle-helper');
        const registerButton = document.getElementById('helper-register-btn');
        if (toggleButton && !isHelperRunning) {
            const hasTarget = !!(currentParticipantState && currentParticipantState.music_id);
            const volunteerMode = isVolunteerModeEnabled();
            const bountyMode = isBountyModeEnabled();
            toggleButton.innerText = canCurrentUserParticipate()
                ? (volunteerMode
                    ? '启动公益互助'
                    : bountyMode
                        ? '启动应急悬赏'
                        : (isCurrentUserHelper() ? '启动助力并保存目标' : '全民互助日：启动助力'))
                : (hasTarget ? '更新互助目标' : '保存互助目标');
            toggleButton.style.background = '';
        }
        if (registerButton) {
            registerButton.style.display = currentUserState ? 'block' : 'none';
            registerButton.innerText = currentUserState && currentUserState.isRegistered ? '续购 / 查看 Helper 商品' : '购买 Helper';
        }
        updateAccountSummary();
        updateMusicianTaskAccess();
    }

    function updateAccountSummary() {
        const summary = document.getElementById('account-summary');
        if (!summary) return;
        if (!currentUserState) {
            summary.innerText = '尚未读取到账户信息。';
            return;
        }
        const restricted = !!currentUserState.isHelperRestricted;
        const accountType = helperAccountType(currentUserState);
        const permission = isVolunteerModeEnabled() && !restricted
            ? '可以参与公益互助：只帮助他人，不要求 Helper 身份，也不获得 credit / rcredit。'
            : isCurrentUserHelper()
            ? '可以提交目标、接取助力任务并赚取 credit / rcredit。'
            : isCommunityHelpDayActive() && !restricted
                ? '今天是全民互助日，可以临时接取助力任务并赚取奖励。'
            : restricted
                ? '可以提交目标、充值 credit 和接受互助；当前暂不能接取任务或赚取奖励。'
                : '可以提交目标和充值 credit；开通 Helper 后可接取助力任务。';
        summary.innerHTML = `
            <div class="helper-account-head"><strong>${escapeHtml(currentUserState.displayName)}</strong><span>${accountType}</span></div>
            <p>${permission}${helperExpiryText(currentUserState) ? `<br>${escapeHtml(helperExpiryText(currentUserState))}` : ''}</p>
        `;
    }

    function handleHelperRegistrationRequired(payload = null) {
        stopHelper();
        if (currentUserState) currentUserState = { ...currentUserState, isRegistered: false };
        updatePrimaryAction();
        const infoEl = document.getElementById('helper-info');
        if (infoEl) {
            infoEl.style.display = 'block';
            infoEl.innerText = getPayloadErrorText(payload, 'helper_registration_required');
        }
        activateHelperTab('help');
    }

    function handleHelperAccessRestricted(payload = null) {
        stopHelper();
        if (currentUserState) currentUserState = { ...currentUserState, isHelperRestricted: true, canHelp: false };
        updatePrimaryAction();
        const infoEl = document.getElementById('helper-info');
        if (infoEl) {
            infoEl.style.display = 'block';
            infoEl.innerText = getPayloadErrorText(payload, 'helper_access_restricted');
        }
        activateHelperTab('wallet');
    }

    function handleAccessError(code, messageOverride = '') {
        const text = messageOverride || getErrorText(code);
        stopHelper();
        clearStoredToken(code || 'unknown');
        const loginStatus = document.getElementById('login-status');
        const helperInfo = document.getElementById('helper-info');
        const authSection = document.getElementById('auth-section');
        const helperForm = document.getElementById('helper-form');
        const logoutLink = document.getElementById('logout-link');
        if (loginStatus) loginStatus.innerText = text || '访问受限';
        if (helperInfo) {
            helperInfo.style.display = 'block';
            helperInfo.innerText = text || '访问受限';
        }
        if (authSection) authSection.style.display = 'grid';
        if (helperForm) helperForm.style.display = 'none';
        if (logoutLink) logoutLink.style.display = 'none';
        activateHelperTab('help');
    }

    function handleTabConflict() {
        stopHelper();
        GM_setValue(ERROR_KEY, 'tab_conflict');
        const text = getErrorText('tab_conflict');
        const token = GM_getValue(TOKEN_KEY, '');
        const loginStatus = document.getElementById('login-status');
        const helperInfo = document.getElementById('helper-info');
        const authSection = document.getElementById('auth-section');
        const helperForm = document.getElementById('helper-form');
        const logoutLink = document.getElementById('logout-link');
        if (loginStatus) loginStatus.innerText = token ? `已登录，${text}` : text;
        if (helperInfo) {
            helperInfo.style.display = 'block';
            helperInfo.innerText = text;
        }
        if (authSection) authSection.style.display = token ? 'none' : 'grid';
        if (helperForm) helperForm.style.display = token ? 'block' : 'none';
        if (logoutLink) logoutLink.style.display = token ? 'block' : 'none';
        activateHelperTab('help');
    }

    function handleServicePaused(payload = null) {
        const errorCode = (payload && payload.error) || 'service_paused';
        const text = (payload && payload.message) || getErrorText(errorCode);
        stopHelper();
        GM_setValue(ERROR_KEY, errorCode);
        const token = GM_getValue(TOKEN_KEY, '');
        const loginStatus = document.getElementById('login-status');
        const helperInfo = document.getElementById('helper-info');
        const authSection = document.getElementById('auth-section');
        const helperForm = document.getElementById('helper-form');
        const logoutLink = document.getElementById('logout-link');
        if (loginStatus) loginStatus.innerText = token ? `已登录，${text}` : text;
        if (helperInfo) {
            helperInfo.style.display = 'block';
            helperInfo.innerText = text;
        }
        if (authSection) authSection.style.display = token ? 'none' : 'grid';
        if (helperForm) helperForm.style.display = token ? 'block' : 'none';
        if (logoutLink) logoutLink.style.display = token ? 'block' : 'none';
        activateHelperTab('help');
    }

    function handleClaimFailure(result) {
        const payload = result && result.payload ? result.payload : null;
        const status = Number(result && result.status || 0);
        if (payload && (
            payload.error === 'service_paused'
            || payload.error === 'service_d1_blocked'
            || payload.error === 'service_manual_blocked'
        )) {
            handleServicePaused(payload);
            return;
        }
        if (payload && payload.error) {
            handleAccessError(payload.error, payload.message || '');
            return;
        }
        const message = status === 0 ? '服务器连接失败，请稍后重试。' : '登录失败，请稍后重试。';
        GM_setValue(ERROR_KEY, '');
        stopHelper();
        const loginStatus = document.getElementById('login-status');
        const helperInfo = document.getElementById('helper-info');
        if (loginStatus) loginStatus.innerText = message;
        if (helperInfo) {
            helperInfo.style.display = 'block';
            helperInfo.innerText = message;
        }
    }

    function showUpgradeRequired(requiredVersion, latestVersion) {
        upgradeRequired = true;
        stopHelper();
        const loginStatus = document.getElementById('login-status');
        const helperInfo = document.getElementById('helper-info');
        const authSection = document.getElementById('auth-section');
        const helperForm = document.getElementById('helper-form');
        const loginButton = document.getElementById('login-linuxdo');
        const updateButton = document.getElementById('update-script-btn');
        const requiredText = normalizeVersion(requiredVersion) || (authConfig && authConfig.minSupportedVersion) || '';
        const latestText = normalizeVersion(latestVersion) || (authConfig && authConfig.latestVersion) || '';
        const title = requiredText
            ? `脚本版本过旧，最低支持版本为 v${requiredText}`
            : '脚本版本过旧，请先更新';
        const detail = latestText && latestText !== requiredText
            ? `当前最新版本：v${latestText}`
            : '';
        if (loginStatus) loginStatus.innerText = title;
        if (helperInfo) {
            helperInfo.style.display = 'block';
            helperInfo.innerText = `${title}${detail ? `\n${detail}` : ''}\n点击下方按钮安装最新版脚本。`;
        }
        if (authSection) authSection.style.display = 'grid';
        if (helperForm) helperForm.style.display = 'none';
        if (loginButton) loginButton.style.display = 'none';
        if (updateButton) {
            updateButton.innerText = '立即更新脚本';
            updateButton.style.display = 'block';
        }
    }

    function isUnpaidRestrictedSong(song, privilege) {
        if (privilege && privilege.pl != null && privilege.pl !== '') {
            const playableBitrate = Number(privilege.pl);
            if (Number.isFinite(playableBitrate)) return playableBitrate <= 0;
        }

        const feeValue = privilege && privilege.fee != null ? privilege.fee : (song && song.fee);
        const fee = Number(feeValue || 0);
        const payed = Number(privilege && privilege.payed || 0);
        return Number.isFinite(fee) && fee > 0 && payed <= 0;
    }

    async function fetchSongDuration(songId) {
        try {
            const res = await fetch(`/api/v3/song/detail?c=${encodeURIComponent(JSON.stringify([{ id: Number(songId) }]))}`, { credentials: 'omit' });
            const data = safeJSON(await res.text());
            const songs = Array.isArray(data && data.songs) ? data.songs : [];
            const privileges = Array.isArray(data && data.privileges) ? data.privileges : [];
            const song = songs.find(item => String(item && item.id ? item.id : '') === String(songId));
            const privilege = privileges.find(item => String(item && item.id ? item.id : '') === String(songId));
            if (!song) return { durationMs: 0, issue: { code: 'song_not_found' } };
            const durationMs = Number(song && (song.dt || song.duration || 0));
            if (!Number.isFinite(durationMs) || durationMs <= 0) return { durationMs: 0, issue: { code: 'song_not_found' } };
            if (durationMs < MIN_HELP_TRACK_DURATION_MS) return { durationMs: 0, issue: { code: 'song_too_short' } };
            const blocked = !!(song.noCopyrightRcmd
                || (typeof song.resourceState === 'boolean' && song.resourceState === false)
                || (Number(song.st) < 0)
                || (privilege && Number(privilege.st) < 0)
                || isUnpaidRestrictedSong(song, privilege)
                || (privilege && privilege.freeTrialPrivilege && Number(privilege.freeTrialPrivilege.cannotListenReason) > 0)
                || (privilege && privilege.message));
            if (blocked) {
                return { durationMs: 0, issue: { code: 'song_unplayable' } };
            }
            return { durationMs: Math.floor(durationMs) };
        } catch (e) {}
        return { durationMs: 0 };
    }

    async function fetchAlbumTracks(albumId) {
        try {
            const res = await fetch(`/api/v1/album/${albumId}`, { credentials: 'omit' });
            const data = safeJSON(await res.text());
            const songs = Array.isArray(data && data.songs) ? data.songs : [];
            if ((data && data.resourceState === false) || Number(data && data.code) === 404 || songs.length === 0) {
                return { tracks: [], issue: { code: 'album_not_found' } };
            }
            const tracks = songs
                .map(song => {
                    const id = String(song && song.id ? song.id : '').trim();
                    const durationMs = Number(song && (song.dt || song.duration || 0));
                    const privilege = song && song.privilege;
                    const blocked = !!(song && song.noCopyrightRcmd)
                        || (typeof (song && song.resourceState) === 'boolean' && song.resourceState === false)
                        || Number(song && song.st) < 0
                        || Number(privilege && privilege.st) < 0
                        || isUnpaidRestrictedSong(song, privilege)
                        || Number(privilege && privilege.freeTrialPrivilege && privilege.freeTrialPrivilege.cannotListenReason) > 0
                        || !!(privilege && privilege.message);
                    if (!/^\d+$/.test(id) || !Number.isFinite(durationMs) || durationMs < MIN_HELP_TRACK_DURATION_MS || blocked) {
                        return null;
                    }
                    return { id, durationMs: Math.floor(durationMs) };
                })
                .filter(Boolean);
            return tracks.length > 0 ? { tracks } : { tracks: [], issue: { code: 'album_no_playable_tracks' } };
        } catch (e) {
            return { tracks: [] };
        }
    }

    async function fetchAlbumSongIds(albumId) {
        const tracks = await fetchAlbumTracks(albumId);
        return Array.isArray(tracks && tracks.tracks) ? tracks.tracks.map(track => track.id) : [];
    }

    function extractSongId(value) {
        const text = String(value || '');
        const match = text.match(/(?:song\?id=|\/song\?id=|id=)(\d+)/);
        return match ? match[1] : '';
    }

    function getAlbumSongIds() {
        const ids = new Set();
        try {
            const frame = document.getElementById('g_iframe');
            if (!frame || !frame.contentDocument) return [];
            const doc = frame.contentDocument;
            const selectors = [
                '.m-table a[href*="song?id="]',
                '.n-songtb a[href*="song?id="]',
                'a[href*="song?id="]',
                '[data-res-id][data-res-type="18"]'
            ];
            selectors.forEach(selector => {
                doc.querySelectorAll(selector).forEach(el => {
                    const fromHref = extractSongId(el.getAttribute('href'));
                    const fromData = /^\d+$/.test(String(el.getAttribute('data-res-id') || ''))
                        ? String(el.getAttribute('data-res-id'))
                        : '';
                    const songId = fromHref || fromData;
                    if (songId) ids.add(songId);
                });
            });
        } catch (e) {}
        return Array.from(ids);
    }

    async function resolveAlbumSongId(albumId) {
        const apiSongIds = await fetchAlbumSongIds(albumId);
        if (apiSongIds.length > 0) {
            return apiSongIds[Math.floor(Math.random() * apiSongIds.length)];
        }

        window.location.hash = `#/album?id=${albumId}`;
        const deadline = Date.now() + 15000;
        while (Date.now() < deadline) {
            const songIds = getAlbumSongIds();
            if (songIds.length > 0) {
                return songIds[Math.floor(Math.random() * songIds.length)];
            }
            await wait(500);
        }
        return '';
    }

    async function resolveMusicMeta(musicId, musicType) {
        if (musicType === 'song') {
            const result = await fetchSongDuration(musicId);
            if (result && result.durationMs > 0) return { durationMs: result.durationMs };
            return result && result.issue ? { issue: result.issue } : null;
        }

        const result = await fetchAlbumTracks(musicId);
        if (result && Array.isArray(result.tracks) && result.tracks.length > 0) return { tracks: result.tracks };
        return result && result.issue ? { issue: result.issue } : null;
    }

    function initUI() {
        const token = GM_getValue(TOKEN_KEY, '');
        const params = new URLSearchParams(window.location.search);
        const hasPendingAuthRedirect = params.has('music_helper_ticket') || params.has('music_helper_error') || params.has('music_helper_topup_order') || params.has('music_helper_purchase_order') || params.has('music_helper_shop');
        const savedType = GM_getValue('myMusicType', 'song');
        const savedTab = GM_getValue('musicHelperActiveTab', 'help');
        const container = document.createElement('div');
        container.id = 'music-helper-container';
        container.innerHTML = `
            <div id="helper-toggle-btn" title="打开互助面板">♪</div>
            <div id="music-helper-panel">
                <div id="helper-header">
                    <div class="helper-brand">
                        <span class="helper-brand-mark">♪</span>
                        <span><strong>网易云互助</strong><small>v${CURRENT_VERSION}</small></span>
                    </div>
                    <div class="helper-header-actions">
                        <button id="red-packets-open" class="helper-icon-btn" type="button" aria-haspopup="dialog" aria-controls="red-packets-popup" hidden>红包</button>
                        <a id="header-update-link" class="helper-update-link" style="display:none;">更新</a>
                        <button id="min-btn" class="helper-icon-btn" type="button" aria-label="最小化">—</button>
                    </div>
                </div>
                <div id="helper-body">
                    <div id="login-status" class="helper-session-status">${token ? '正在读取账户...' : '登录后即可提交互助目标'}</div>
                    <section id="helper-announcement" class="helper-announcement" hidden>
                        <div class="helper-announcement-head">
                            <strong id="helper-announcement-title">系统公告</strong>
                            <span id="helper-announcement-id"></span>
                        </div>
                        <div id="helper-announcement-content" class="helper-announcement-content"></div>
                        <button id="helper-announcement-close-btn" class="helper-btn helper-btn-notice" type="button">关闭</button>
                    </section>
                    <div id="auth-section" class="helper-auth-card" style="${token ? 'display:none' : 'display:grid'}">
                        <div class="helper-auth-icon">LD</div>
                        <div><strong>使用 Linux.do 账户</strong><p>登录后可提交目标、充值额度并查看钱包。</p></div>
                        <button id="login-linuxdo" class="helper-btn helper-btn-dark" type="button">登录 Linux.do</button>
                        <button id="update-script-btn" class="helper-btn helper-btn-danger" type="button" style="display:none;">更新脚本</button>
                    </div>
                    <div id="helper-form" style="${token ? 'display:block' : 'display:none'}">
                        <div class="helper-tabs" role="tablist" aria-label="互助面板功能">
                            <button type="button" data-helper-tab="help" role="tab"><span>▶</span>互助</button>
                            <button type="button" data-helper-tab="wallet" role="tab"><span>◈</span>钱包</button>
                            <button type="button" data-helper-tab="account" role="tab"><span>●</span>账户</button>
                            <button id="musician-task-tab" type="button" data-helper-tab="musician" role="tab" hidden><span>♫</span>黑胶</button>
                        </div>

                        <section class="helper-tab-panel" data-helper-panel="help" role="tabpanel">
                            <div class="helper-section-heading"><strong>互助目标</strong><span id="helper-target-hint">歌曲或专辑 ID</span></div>
                            <label class="helper-volunteer-option">
                                <input id="volunteer-mode" type="checkbox" ${GM_getValue(VOLUNTEER_MODE_KEY, false) === true ? 'checked' : ''}>
                                <span><strong>公益互助</strong><small>只助力他人，不获得 credit 或 rcredit；无需设置目标，也不会删除已保存目标。</small></span>
                            </label>
                            <label id="bounty-mode-option" class="helper-volunteer-option helper-bounty-option">
                                <input id="bounty-mode" type="checkbox" ${GM_getValue(BOUNTY_MODE_KEY, false) === true ? 'checked' : ''}>
                                <span><strong>应急悬赏</strong><small id="bounty-mode-hint">等待互助的用户较多、系统有余量时开放；完成后获得可提现为 LDC 的悬赏 rcredit。</small></span>
                            </label>
                            <div id="helper-target-row" class="helper-target-row">
                                <select id="my-music-type" aria-label="目标类型">
                                    <option value="song" ${savedType === 'song' ? 'selected' : ''}>单曲</option>
                                    <option value="album" ${savedType === 'album' ? 'selected' : ''}>专辑</option>
                                </select>
                                <input type="text" id="my-music-id" placeholder="输入网易云 ID" value="${escapeHtml(GM_getValue('myMusicId', ''))}">
                            </div>
                            <button id="toggle-helper" class="helper-btn helper-btn-primary" type="button">保存目标 / 启动助力</button>
                            <div id="helper-info" class="helper-status-card" style="display:none;">就绪...</div>
                            <button id="manual-btn" class="helper-btn helper-btn-danger helper-manual-btn" type="button" style="display:none;">点我激活播放</button>
                        </section>

                        <section id="musician-task-panel" class="helper-tab-panel" data-helper-panel="musician" role="tabpanel" hidden>
                            <div class="musician-overview">
                                <div class="musician-overview-head">
                                    <div>
                                        <small>音乐人 · 黑胶会员</small>
                                        <strong>本期前置任务</strong>
                                    </div>
                                    <span id="musician-task-state" class="musician-state">未读取</span>
                                </div>
                                <div id="musician-task-summary" class="musician-account">请先登录网易云音乐</div>
                                <div id="musician-task-list" class="musician-task-list"></div>
                                <div id="musician-task-meta" class="musician-meta"></div>
                                <div class="musician-overview-actions">
                                    <button id="musician-task-refresh" class="helper-btn helper-btn-ghost" type="button">刷新任务</button>
                                    <button id="musician-vip-claim" class="helper-btn helper-btn-ghost" type="button" hidden disabled>申领黑胶</button>
                                    <span>进度以网易云返回为准</span>
                                </div>
                            </div>
                            <label class="helper-volunteer-option">
                                <input id="musician-vip-auto-claim" type="checkbox">
                                <span><strong>可领取时自动申领黑胶会员</strong><small>默认关闭。开启后立即检查；检测到可领取时调用官方 WEAPI 每期申领一次并刷新状态，异常或结果不明不会自动重试。</small></span>
                            </label>
                            <p id="musician-vip-receipt" class="helper-status-card" role="status" aria-live="polite" hidden></p>
                            <div class="musician-automation">
                                <div class="musician-automation-head">
                                    <div><strong>手动发布图文</strong><small>自动带任务话题</small></div>
                                </div>
                                <div class="musician-debug-fields">
                                    <label for="musician-note-title">标题</label>
                                    <input id="musician-note-title" type="text" maxlength="80" placeholder="图文标题">
                                    <label for="musician-note-body">正文</label>
                                    <textarea id="musician-note-body" rows="3" maxlength="2000" placeholder="准备发布的正文"></textarea>
                                    <label for="musician-note-image">图片（JPG / PNG / WebP，最大 5 MB）</label>
                                    <input id="musician-note-image" type="file" accept="image/jpeg,image/png,image/webp">
                                    <button id="musician-note-publish" class="helper-btn helper-btn-ghost" type="button" disabled>发布一篇</button>
                                </div>
                                <p>发布成功后，这篇图文（含图片）会收录进图文库，供其他 Helper 取稿。请只发布你有权分享的内容。</p>
                            </div>
                            <div class="musician-automation">
                                <div class="musician-automation-head">
                                    <div><strong>图文库自动发布</strong><small>每日 1 篇 · LDC 付费</small></div>
                                    <span class="helper-lock-badge">付费</span>
                                </div>
                                <p>刷新任务时，如果今天的图文任务还没完成，就从图文库领 1 篇并自动发布。从钱包的 LDC 余额扣费。</p>
                            </div>
                            <label class="helper-volunteer-option">
                                <input id="musician-note-library-auto" type="checkbox">
                                <span><strong>每日从图文库自动发布</strong><small id="musician-note-library-hint">图文库暂未开放。</small></span>
                            </label>
                            <label class="helper-volunteer-option">
                                <input id="musician-note-auto-delete" type="checkbox">
                                <span><strong>任务计数增加后自动删除笔记</strong><small>仅处理脚本有发布回执的笔记。发布 5 分钟后回查；同一周期内图文天数增加才删除一次。</small></span>
                            </label>
                            <p id="musician-note-receipt" class="helper-status-card" role="status" aria-live="polite" hidden></p>
                            <div id="musician-note-official" class="musician-automation" hidden>
                                <div class="musician-automation-head"><div><strong>在网易云官方发布图文</strong></div></div>
                                <p>用上方显示的网易云账号，在官方编辑器粘贴正文、选图并发布。网页不能发笔记时，请从 App 的音乐人黑胶任务页进入发布。</p>
                                <div class="musician-debug-fields">
                                    <label for="musician-note-official-body">带任务话题的正文</label>
                                    <textarea id="musician-note-official-body" rows="3" maxlength="2000"></textarea>
                                </div>
                                <div class="musician-overview-actions musician-official-actions">
                                    <button id="musician-note-official-copy" class="helper-btn helper-btn-ghost" type="button">复制正文</button>
                                    <a class="helper-btn helper-btn-ghost" href="https://music.163.com/#/friend" target="_blank" rel="noopener noreferrer">打开官方动态页</a>
                                    <button id="musician-note-official-refresh" class="helper-btn helper-btn-ghost" type="button">发布后刷新任务</button>
                                </div>
                                <p>刷新只按网易云返回更新任务；官方手动发布的笔记不会被脚本自动删除。</p>
                            </div>
                            <details class="musician-advanced">
                                <summary>调试与异常处理</summary>
                                <div class="musician-debug-fields">
                                    <button id="musician-image-probe" class="helper-btn helper-btn-ghost" type="button">测试图片查询连接（不上传）</button>
                                    <button id="musician-note-delete-test" class="helper-btn helper-btn-ghost" type="button" hidden disabled>测试删除本篇记录笔记</button>
                                    <button id="musician-note-resolve" class="helper-btn helper-btn-ghost" type="button" hidden disabled>已核查未发布，解除待确认记录</button>
                                    <button id="musician-vip-resolve" class="helper-btn helper-btn-ghost" type="button" hidden disabled>已核对未领取，解除申领锁定</button>
                                </div>
                            </details>
                            <p id="musician-task-status" class="helper-status-card" role="status" aria-live="polite" hidden></p>
                        </section>

                        <section class="helper-tab-panel" data-helper-panel="wallet" role="tabpanel">
                            <div class="helper-section-heading"><strong>我的钱包</strong><span>LDC 与互助额度</span></div>
                            <div id="wallet-actions" style="display:none;">
                                <div id="wallet-summary" class="helper-balance-grid"></div>
                                <div id="wallet-credit-controls" class="helper-credit-controls" hidden>
                                    <button id="credit-spending-toggle" class="helper-btn helper-btn-ghost" type="button" aria-pressed="false">暂停使用充值余额</button>
                                    <p id="credit-spending-hint" class="helper-card-copy" role="status" aria-live="polite"></p>
                                </div>
                                <div class="helper-action-grid">
                                    <button id="credit-topup-btn" class="helper-btn helper-btn-blue" type="button" style="display:none;">充值 credit</button>
                                    <button id="ldc-topup-btn" class="helper-btn helper-btn-blue" type="button" style="display:none;">充值 LDC 钱包</button>
                                    <button id="credit-convert-btn" class="helper-btn helper-btn-teal" type="button" style="display:none;">credit 转 rcredit</button>
                                    <button id="rcredit-redeem-btn" class="helper-btn helper-btn-purple" type="button" style="display:none;">提现 rcredit</button>
                                </div>
                                <p id="credit-conversion-hint" class="helper-card-copy" aria-live="polite"></p>
                            </div>
                            <div id="merchant-credential-section" class="helper-merchant-card" style="display:none;">
                                <div class="helper-card-title">
                                    <span class="helper-card-title-label">Linux.do 收款应用<button id="merchant-help-btn" class="helper-help-btn" type="button" aria-label="查看创建应用说明" aria-expanded="false">i</button></span>
                                    <span class="helper-lock-badge">一次绑定</span>
                                </div>
                                <div id="merchant-help-popover" class="helper-help-popover" hidden>
                                    <strong>创建应用时这样填写</strong>
                                    <div class="helper-help-row"><span>应用默认通知 URL（必填）</span><code>http://localhost:3000/</code></div>
                                    <div class="helper-help-row"><span>应用默认回调 URL</span><span>可以留空；如果页面要求填写，也填：</span><code>http://localhost:3000/</code></div>
                                    <p>这里填写的是创建应用时的默认占位地址，不是真实订单回调。管理员生成兑换付款单时，系统会为该订单覆盖成 Helper 线上真实的通知 URL 和返回 URL，你不需要部署 localhost 服务。</p>
                                </div>
                                <div id="merchant-credential-summary" class="helper-card-copy"></div>
                                <div id="merchant-credential-form" class="helper-credential-form" style="display:none;">
                                    <input id="merchant-client-id-input" type="text" autocomplete="off" placeholder="Client ID">
                                    <input id="merchant-client-secret-input" type="password" autocomplete="new-password" placeholder="Client Secret">
                                    <button id="merchant-bind-btn" class="helper-btn helper-btn-teal" type="button">绑定收款应用</button>
                                </div>
                            </div>
                        </section>

                        <section class="helper-tab-panel" data-helper-panel="account" role="tabpanel">
                            <div class="helper-section-heading"><strong>账户</strong><span>身份与权限</span></div>
                            <div id="account-summary" class="helper-account-card">正在读取账户信息...</div>
                            <button id="helper-register-btn" class="helper-btn helper-btn-teal" type="button" style="display:none;">开通 Helper</button>
                            <div id="helper-shop" hidden>
                                <div class="helper-section-heading"><strong>Helper 直购</strong><button id="helper-shop-refresh" type="button">刷新</button></div>
                                <p id="helper-shop-message" class="helper-card-copy" role="status"></p>
                                <div id="helper-permanent-pricing" class="helper-account-card" hidden>
                                    <strong>永久资格：沿用原动态定价</strong>
                                    <p id="helper-permanent-pricing-note" class="helper-card-copy"></p>
                                    <button id="helper-permanent-sync" class="helper-btn helper-btn-ghost" type="button">同步 Linux.do 活跃度 / 永久售价</button>
                                </div>
                                <div id="helper-installment" class="helper-account-card" hidden>
                                    <strong>永久 Helper 分期付款</strong>
                                    <p id="helper-installment-note" class="helper-card-copy"></p>
                                    <label class="helper-card-copy" for="helper-installment-amount">首期支付金额（LDC，可输入 0.01 至售价）</label>
                                    <input id="helper-installment-amount" type="number" min="0.01" step="0.01" inputmode="decimal">
                                    <button id="helper-installment-buy" class="helper-btn helper-btn-teal" type="button">创建分期并支付首期</button>
                                </div>
                                <div id="helper-shop-plans"></div>
                                <details class="helper-account-card"><summary>异常播放风险提示与使用承诺</summary>
                                    <p>互助或自动化播放可能被网易云识别为异常行为，导致播放无效、数据清除、限流、警告、账号封禁或音乐人权益受到影响。本项目为非官方、非商业性质，仅限本人及亲友间学习交流，不得用于刷量、榜单操纵、有偿服务或商业推广。</p>
                                    <p>如收到平台风险提示请立即停止。第三方平台规则及处置结果由用户自行评估并依法承担责任。在法律允许范围内，维护者不对平台处置、间接损失或违规使用后果承担责任；依法不能免除的责任除外。</p>
                                </details>
                                <label class="helper-card-copy"><input id="helper-shop-consent" type="checkbox">我已阅读并理解风险，承诺仅限本人及亲友间学习交流，不用于刷量、商业推广或其他违规用途。</label>
                                <div id="helper-shop-orders"></div>
                                <div id="helper-installment-orders"></div>
                                <a id="helper-cdk-link" target="_blank" rel="noopener noreferrer">已有 CDK？继续兑换</a>
                            </div>
                            <button id="logout-link" class="helper-btn helper-btn-ghost" type="button" style="display:${token ? 'block' : 'none'}">退出当前账户</button>
                        </section>
                    </div>
                </div>
            </div>
            <div id="red-packets-popup" class="helper-red-packet-overlay" hidden>
                <section class="helper-red-packet-dialog" role="dialog" aria-modal="true" aria-labelledby="red-packets-title">
                    <div class="helper-section-heading"><strong id="red-packets-title">🧧 有新的福利红包</strong><button id="red-packets-close" class="helper-icon-btn" type="button" aria-label="关闭红包弹窗">×</button></div>
                    <p class="helper-card-copy">拆开后锁定一份红包，管理员通过易支付付款到你绑定的收款应用。每个账号每个红包限领一次。</p>
                    <div id="red-packets-list" class="helper-red-packets-list" aria-live="polite"></div>
                    <nav id="red-packets-pagination" class="helper-red-packet-pagination" aria-label="切换红包" hidden><button id="red-packets-previous" class="helper-btn helper-btn-ghost" type="button">上一个</button><span id="red-packets-page-label" aria-live="polite"></span><button id="red-packets-next" class="helper-btn helper-btn-ghost" type="button">下一个</button></nav>
                    <button id="red-packets-refresh" class="helper-btn helper-btn-ghost" type="button">刷新领取状态</button>
                </section>
            </div>
            <aside id="helper-payment-notifications" role="status" aria-live="polite" hidden></aside>
        `;
        document.body.appendChild(container);
        GM_addStyle(`
            #music-helper-container {
                --mh-red: #e5484d;
                --mh-red-dark: #c9363e;
                --mh-ink: #202124;
                --mh-muted: #777b82;
                --mh-line: #e9e9ec;
                --mh-soft: #f6f6f8;
                position: fixed;
                top: 92px;
                right: 20px;
                z-index: 1000000;
                color: var(--mh-ink);
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
                font-size: 13px;
                user-select: none;
            }
            #music-helper-container * { box-sizing: border-box; }
            #music-helper-panel {
                width: 310px;
                overflow: hidden;
                border: 1px solid rgba(25, 25, 28, 0.1);
                border-radius: 16px;
                background: rgba(255, 255, 255, 0.98);
                box-shadow: 0 18px 55px rgba(22, 24, 29, 0.22), 0 2px 8px rgba(22, 24, 29, 0.08);
                backdrop-filter: blur(18px);
            }
            #helper-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 13px 14px;
                color: #fff;
                background: linear-gradient(135deg, #d9363e 0%, #e95a55 58%, #ee765f 100%);
                cursor: move;
            }
            .helper-brand { display: flex; align-items: center; gap: 9px; min-width: 0; }
            .helper-brand-mark {
                display: grid;
                width: 30px;
                height: 30px;
                place-items: center;
                border: 1px solid rgba(255,255,255,.34);
                border-radius: 10px;
                background: rgba(255,255,255,.15);
                font-size: 17px;
                font-weight: 800;
            }
            .helper-brand strong { display: block; font-size: 14px; line-height: 1.2; letter-spacing: .02em; }
            .helper-brand small { display: block; margin-top: 2px; color: rgba(255,255,255,.72); font-size: 10px; font-weight: 500; }
            .helper-header-actions { display: flex; align-items: center; gap: 7px; }
            .helper-update-link { color: #fff; font-size: 11px; cursor: pointer; text-decoration: none; }
            #red-packets-open { width: auto; padding: 0 8px; color: #fff3d1; font-size: 11px; white-space: nowrap; }
            #red-packets-open[hidden] { display: none; }
            .helper-icon-btn {
                display: grid;
                width: 28px;
                height: 28px;
                padding: 0;
                place-items: center;
                border: 1px solid rgba(255,255,255,.28);
                border-radius: 9px;
                color: #fff;
                background: rgba(255,255,255,.12);
                cursor: pointer;
            }
            #helper-body { max-height: min(620px, calc(100vh - 130px)); overflow-y: auto; padding: 12px; }
            .helper-session-status {
                margin-bottom: 10px;
                overflow: hidden;
                color: var(--mh-muted);
                font-size: 11px;
                line-height: 1.4;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .helper-announcement {
                display: grid;
                gap: 9px;
                margin-bottom: 11px;
                padding: 12px;
                border: 1px solid #f0c36a;
                border-radius: 12px;
                background: #fff9e9;
                box-shadow: 0 6px 16px rgba(126, 85, 10, .08);
            }
            .helper-announcement[hidden] { display: none; }
            .helper-announcement-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
            .helper-announcement-head strong { min-width: 0; color: #6f4b08; font-size: 13px; overflow-wrap: anywhere; }
            .helper-announcement-head span { flex: none; color: #9a6b16; font-size: 9px; }
            .helper-announcement-content { color: #5f5135; font-size: 11px; line-height: 1.65; overflow-wrap: anywhere; user-select: text; }
            .helper-announcement-content > :first-child { margin-top: 0; }
            .helper-announcement-content > :last-child { margin-bottom: 0; }
            .helper-announcement-content p { margin: 0 0 8px; }
            .helper-announcement-content h1, .helper-announcement-content h2, .helper-announcement-content h3, .helper-announcement-content h4 { margin: 9px 0 6px; color: #6f4b08; font-size: 12px; line-height: 1.45; }
            .helper-announcement-content ul, .helper-announcement-content ol { margin: 0 0 8px; padding-left: 20px; }
            .helper-announcement-content li + li { margin-top: 3px; }
            .helper-announcement-content blockquote { margin: 7px 0; padding: 7px 9px; border-left: 3px solid #e0ad4f; background: rgba(255,255,255,.6); }
            .helper-announcement-content code { padding: 1px 4px; border-radius: 4px; background: #f2e7c9; font: 10px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; }
            .helper-announcement-content pre { margin: 7px 0; padding: 8px; overflow-x: auto; border-radius: 7px; background: #f2e7c9; white-space: pre-wrap; }
            .helper-announcement-content pre code { padding: 0; background: transparent; }
            .helper-announcement-content a { color: #8a5600; font-weight: 700; text-decoration: underline; }
            .helper-announcement-content hr { border: 0; border-top: 1px solid #e6c889; margin: 9px 0; }
            .helper-auth-card { gap: 10px; padding: 16px; border: 1px solid var(--mh-line); border-radius: 13px; background: linear-gradient(145deg, #fff, #fafafd); }
            .helper-auth-card > div:nth-child(2) { min-width: 0; }
            .helper-auth-card strong { font-size: 14px; }
            .helper-auth-card p { margin: 4px 0 0; color: var(--mh-muted); font-size: 11px; line-height: 1.5; }
            .helper-auth-icon { display: grid; width: 38px; height: 38px; place-items: center; border-radius: 12px; color: #fff; background: #1e1f22; font-size: 12px; font-weight: 800; }
            .helper-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; margin-bottom: 12px; padding: 4px; border-radius: 12px; background: var(--mh-soft); }
            #musician-task-tab[hidden], #musician-task-panel[hidden] { display: none; }
            .musician-overview { display:grid; gap:10px; padding:13px; border:1px solid #ecdcdd; border-radius:14px; background:linear-gradient(150deg,#fff 0%,#fff8f8 100%); }
            .musician-overview-head { display:flex; align-items:flex-start; justify-content:space-between; gap:9px; }
            .musician-overview-head > div { display:grid; gap:2px; min-width:0; }
            .musician-overview-head small { color:#9a7779; font-size:9px; font-weight:700; letter-spacing:.08em; }
            .musician-overview-head strong { color:var(--mh-ink); font-size:15px; }
            .musician-state { flex:none; padding:4px 7px; border-radius:999px; color:#8b5c22; background:#fff0d6; font-size:9px; font-weight:700; }
            .musician-state.ok { color:#23643c; background:#e7f6ed; }
            .musician-state.warn { color:#a33a40; background:#feecee; }
            .musician-account { padding-bottom:9px; border-bottom:1px solid #f2e7e8; color:#6c5d5e; font-size:11px; line-height:1.55; overflow-wrap:anywhere; }
            .musician-task-list { display:grid; gap:7px; }
            .musician-task-item { display:grid; gap:5px; padding:9px 10px; border:1px solid var(--mh-line); border-radius:10px; background:#fff; }
            .musician-task-item.done { border-color:#cfe9d8; background:#f7fcf9; }
            .musician-task-row { display:flex; align-items:baseline; justify-content:space-between; gap:8px; }
            .musician-task-name { min-width:0; color:#3e3a3a; font-size:11px; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
            .musician-task-value { flex:none; color:#8f5e61; font-size:11px; font-variant-numeric:tabular-nums; font-weight:700; }
            .musician-task-item.done .musician-task-value { color:#2e7d4d; }
            .musician-task-bar { height:4px; overflow:hidden; border-radius:999px; background:#f0eaeb; }
            .musician-task-bar > span { display:block; height:100%; border-radius:inherit; background:linear-gradient(90deg,#e97876,#d64147); }
            .musician-task-item.done .musician-task-bar > span { background:#5aaa76; }
            .musician-task-note { color:#8a7d7e; font-size:10px; line-height:1.45; overflow-wrap:anywhere; }
            .musician-meta { display:grid; gap:3px; padding:8px 9px; border-radius:9px; color:#7d6b6c; background:#f8f3f3; font-size:10px; line-height:1.55; }
            .musician-meta strong { color:#5e494b; font-weight:700; }
            .musician-overview-actions { display:flex; align-items:center; gap:8px; }
            .musician-overview-actions button { flex:none; width:auto; padding:7px 10px; }
            .musician-overview-actions span { color:#a09293; font-size:9px; }
            .musician-automation { display:grid; gap:6px; padding:11px 12px; border:1px dashed #ded7d0; border-radius:12px; background:#fbfaf8; }
            .musician-automation-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
            .musician-automation-head > div { display:grid; gap:1px; }
            .musician-automation-head strong { color:#50494a; font-size:11px; }
            .musician-automation-head small { color:#a09596; font-size:9px; }
            .musician-automation p { margin:0; color:#8e8384; font-size:10px; line-height:1.5; }
            #musician-note-official[hidden] { display:none; }
            .musician-official-actions { flex-wrap:wrap; }
            .musician-official-actions a.helper-btn { width:auto; padding:7px 10px; text-decoration:none; }
            .musician-advanced { border-top:1px solid var(--mh-line); padding-top:9px; }
            .musician-advanced summary { color:#777072; font-size:10px; font-weight:700; cursor:pointer; }
            .musician-debug-fields { display:grid; grid-template-columns:minmax(0,1fr); gap:6px; padding-top:8px; }
            .musician-debug-fields label { font-size:11px; color:var(--mh-muted); }
            #musician-task-panel .musician-debug-fields :is(input, textarea) { display:block; width:100%; min-width:0; height:auto; min-height:32px; margin:0; padding:7px 8px; border:1px solid var(--mh-line); border-radius:8px; color:var(--mh-ink); background:#fff; font:inherit; font-size:11px; }
            #musician-task-panel #musician-note-title { height:32px; }
            .musician-debug-fields textarea { resize:vertical; }
            .musician-debug-fields .helper-card-copy { margin:0; }
            #musician-note-resolve[hidden], #musician-note-delete-test[hidden], #musician-vip-claim[hidden], #musician-vip-resolve[hidden] { display:none; }
            #musician-task-status, #musician-note-receipt, #musician-vip-receipt { white-space:pre-wrap; }
            #musician-task-status[hidden], #musician-note-receipt[hidden], #musician-vip-receipt[hidden] { display:none; }
            .helper-tabs button {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 5px;
                padding: 8px 5px;
                border: 0;
                border-radius: 9px;
                color: #74777d;
                background: transparent;
                font: inherit;
                font-size: 12px;
                cursor: pointer;
            }
            .helper-tabs button span { font-size: 9px; }
            .helper-tabs button.active { color: var(--mh-red-dark); background: #fff; box-shadow: 0 2px 8px rgba(31,33,38,.08); font-weight: 700; }
            .helper-tab-panel { display: none; gap: 10px; }
            .helper-tab-panel.active { display: grid; }
            .helper-red-packets-list { display: grid; gap: 9px; }
            .helper-red-packet-pagination { display:flex; align-items:center; gap:12px; margin-top:12px; }
            .helper-red-packet-pagination[hidden] { display:none; }
            .helper-red-packet-pagination span { flex-shrink:0; font-size:12px; color:#77614b; }
            .helper-red-packet-overlay { position: fixed; inset: 0; display: grid; place-items: center; padding: 20px; background: rgba(30, 20, 20, 0.38); z-index: 2; }
            .helper-red-packet-overlay[hidden] { display: none; }
            .helper-red-packet-dialog { box-sizing:border-box; width: min(400px, 100%); max-height: 85vh; overflow-y: auto; padding: 22px; border-radius: 22px; background: #fffaf5; box-shadow: 0 20px 60px rgba(60, 20, 20, 0.25); }
            .helper-red-packet-dialog .helper-icon-btn { color: #8e3333; border-color: #ead1cc; background: #fff; }
            .helper-red-packet-dialog > .helper-btn { margin-top: 12px; }
            .helper-red-packet { padding: 24px 20px 16px; border: 1px solid #a83e32; border-radius: 18px; text-align:center; background: radial-gradient(ellipse at top,#d36149,#a1342d 75%); color:#ffe4b0; }
            .helper-red-packet strong { display: block; margin:18px 0 10px; color:#fff4e1; font-size: 18px; line-height:1.5; overflow-wrap:anywhere; }
            .helper-red-packet p { margin: 14px 0 0; color: #ffe0c7; font-size: 10px; line-height: 1.6; }
            .helper-red-packet-badge { display:inline-block; border:1px solid #ebaa7f; border-radius:20px; padding:4px 10px; font-size:10px; }
            .helper-red-packet-value { font-size:42px; font-weight:800; line-height:1.3; letter-spacing:-1px; overflow-wrap:anywhere; }
            .helper-red-packet-value small { font-size:13px; letter-spacing:0; }
            .helper-red-packet-caption { font-size:11px; margin:4px 0 16px; }
            .helper-red-packet-state { margin: 0 0 14px; padding:10px; border-radius:9px; background:#80292166; color: #fff2db; font-size: 12px; line-height: 1.7; overflow-wrap:anywhere; }
            .helper-red-packet .helper-btn-danger { background:linear-gradient(110deg,#ffe9b8,#ffd68a); border:0; color:#792b20; font-weight:700; padding:12px; box-shadow:0 4px 16px #68281c40; }
            #helper-payment-notifications { box-sizing:border-box; position:fixed; bottom:24px; left:24px; width:min(320px,calc(100vw - 48px)); max-height:60vh; overflow:auto; padding:20px; background:#fffdf9; color:#273e37; border:1px solid #cedbd1; border-radius:16px; box-shadow:0 12px 40px #173e3026; z-index:3; }
            #helper-payment-notifications[hidden] { display:none; }
            .helper-payment-receipt { display:grid; gap:7px; margin:14px 0; padding-bottom:14px; border-bottom:1px solid #e5ebe5; font-size:12px; }
            .helper-payment-receipt b { font-size:26px; color:#207452; }
            .helper-payment-receipt small { color:#64776b; font-size:10px; }
            .helper-section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
            .helper-section-heading strong { font-size: 14px; }
            .helper-section-heading span { color: var(--mh-muted); font-size: 10px; }
            .helper-target-row { display: grid; grid-template-columns: 76px 1fr; }
            .helper-target-row[hidden] { display: none; }
            .helper-volunteer-option { display: flex; align-items: flex-start; gap: 9px; padding: 10px 11px; border: 1px solid #dce7e3; border-radius: 11px; background: #f4fbf8; cursor: pointer; }
            .helper-volunteer-option input { flex: none; margin: 2px 0 0; accent-color: #128276; }
            .helper-volunteer-option span { display: grid; gap: 3px; min-width: 0; }
            .helper-volunteer-option strong { color: #126b62; font-size: 12px; }
            .helper-volunteer-option small { color: #68817c; font-size: 10px; line-height: 1.45; }
            .helper-target-row select, .helper-target-row input, .helper-credential-form input {
                min-width: 0;
                padding: 9px 10px;
                border: 1px solid #dfe0e4;
                color: var(--mh-ink);
                background: #fff;
                font: inherit;
                outline: none;
                user-select: text;
            }
            .helper-target-row select { border-radius: 10px 0 0 10px; background: #fafafd; }
            .helper-target-row input { margin-left: -1px; border-radius: 0 10px 10px 0; }
            .helper-target-row input:focus, .helper-credential-form input:focus { position: relative; border-color: rgba(229,72,77,.65); box-shadow: 0 0 0 3px rgba(229,72,77,.1); }
            .helper-btn { width: 100%; padding: 9px 11px; border: 0; border-radius: 10px; color: #fff; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; transition: transform .12s ease, filter .12s ease; }
            .helper-btn:hover { filter: brightness(.97); }
            .helper-btn:active { transform: translateY(1px); }
            .helper-btn:disabled { cursor: wait; opacity: .58; }
            .helper-btn-notice { color: #684707; background: #f6d98f; }
            .helper-btn-primary, .helper-btn-danger { background: linear-gradient(135deg, var(--mh-red-dark), var(--mh-red)); }
            .helper-btn-dark { background: #202124; }
            .helper-btn-blue { background: #2979e8; }
            .helper-btn-purple { background: #7552c8; }
            .helper-btn-teal { background: #128276; }
            .helper-btn-ghost { color: #555960; border: 1px solid var(--mh-line); background: #fff; }
            .helper-status-card { padding: 10px 11px; border: 1px solid #dbe8f7; border-radius: 11px; color: #27608e; background: #f4f9ff; white-space: pre-line; font-size: 11px; line-height: 1.55; }
            .helper-manual-btn { animation: mh-pulse 1.4s ease-in-out infinite; }
            .helper-balance-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(130px, 100%), 1fr)); gap: 8px; }
            .helper-balance-card { min-width: 0; padding: 12px; border: 1px solid var(--mh-line); border-radius: 12px; background: linear-gradient(145deg, #fff, #f8f8fa); overflow-wrap: anywhere; }
            .helper-balance-card-wide { grid-column: 1 / -1; }
            .helper-balance-card span { display: block; margin-bottom: 4px; color: var(--mh-muted); font-size: 10px; }
            .helper-balance-card strong { display: block; font-size: 20px; line-height: 1.2; font-variant-numeric: tabular-nums; }
            .helper-balance-card small { display: block; margin-top: 5px; color: #777b82; font-size: 10px; line-height: 1.5; }
            .helper-wallet-total { grid-column: 1 / -1; margin: 0; color: var(--mh-muted); font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
            .helper-credit-controls { margin-top: 10px; }
            .helper-credit-controls[hidden] { display: none; }
            .helper-action-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(120px, 100%), 1fr)); gap: 8px; margin-top: 8px; }
            .helper-merchant-card, .helper-account-card { padding: 12px; border: 1px solid var(--mh-line); border-radius: 12px; background: #fafafd; }
            .helper-merchant-card { position: relative; }
            .helper-card-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-weight: 700; }
            .helper-card-title-label { display: inline-flex; align-items: center; gap: 6px; }
            .helper-help-btn { display: inline-grid; width: 17px; height: 17px; padding: 0; place-items: center; border: 1px solid #989ca3; border-radius: 50%; color: #666a71; background: transparent; font: 700 11px/1 serif; cursor: pointer; }
            .helper-help-btn:hover, .helper-help-btn[aria-expanded="true"] { color: var(--mh-red-dark); border-color: var(--mh-red); background: #fff1f2; }
            .helper-lock-badge { padding: 3px 6px; border-radius: 999px; color: #8a6218; background: #fff1cc; font-size: 9px; font-weight: 700; }
            .helper-card-copy { margin-top: 7px; color: var(--mh-muted); font-size: 11px; line-height: 1.55; overflow-wrap: anywhere; }
            .helper-help-popover { position: absolute; z-index: 5; top: 38px; right: 8px; left: 8px; padding: 12px; border: 1px solid #dedfe3; border-radius: 12px; color: #373a40; background: #fff; box-shadow: 0 14px 34px rgba(26,29,35,.18); font-size: 11px; line-height: 1.5; }
            .helper-help-popover::before { content: ""; position: absolute; top: -6px; left: 116px; width: 10px; height: 10px; border-top: 1px solid #dedfe3; border-left: 1px solid #dedfe3; background: #fff; transform: rotate(45deg); }
            .helper-help-popover[hidden] { display: none; }
            .helper-help-popover strong { display: block; margin-bottom: 8px; font-size: 12px; }
            .helper-help-row { display: grid; gap: 3px; margin-top: 7px; }
            .helper-help-row > span:first-child { color: #686c73; font-weight: 700; }
            .helper-help-row code { padding: 5px 7px; border-radius: 7px; color: #9f2f37; background: #fff1f2; font: 10px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; user-select: text; }
            .helper-help-popover p { margin: 9px 0 0; color: #777b82; }
            .helper-credential-form { gap: 7px; margin-top: 9px; flex-direction: column; }
            .helper-credential-form input { width: 100%; border-radius: 9px; }
            .helper-account-card { color: #555960; line-height: 1.6; white-space: pre-line; }
            .helper-account-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
            .helper-account-head strong { color: var(--mh-ink); font-size: 14px; }
            .helper-account-head span { padding: 3px 7px; border-radius: 999px; color: var(--mh-red-dark); background: #feecee; font-size: 9px; font-weight: 700; }
            .helper-account-card p { margin: 8px 0 0; color: var(--mh-muted); font-size: 11px; line-height: 1.55; white-space: normal; }
            #account-summary, #helper-shop .helper-account-card { white-space: normal; }
            #helper-shop .helper-account-card { margin: 8px 0; }
            #helper-shop .helper-account-head span { font-size: 12px; }
            #helper-shop .helper-btn { margin-top: 8px; }
            #helper-shop .helper-btn:disabled { cursor: not-allowed; }
            #helper-shop-refresh { border: 1px solid var(--mh-line); border-radius: 6px; padding: 4px 8px; background: white; color: var(--mh-muted); cursor: pointer; }
            #helper-toggle-btn { display: none; width: 48px; height: 48px; align-items: center; justify-content: center; border-radius: 16px; color: #fff; background: linear-gradient(135deg, #d9363e, #ed6b5d); cursor: move; font-size: 22px; font-weight: 800; box-shadow: 0 12px 28px rgba(207,52,61,.35); }
            @keyframes mh-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(229,72,77,.12); } 50% { box-shadow: 0 0 0 5px rgba(229,72,77,.16); } }
            @media (max-width: 480px) {
                #music-helper-container { top: 64px; right: 12px; }
                #music-helper-panel { width: calc(100vw - 24px); }
                #helper-body { max-height: calc(100vh - 112px); }
            }
        `);

        const drag = (el, h) => {
            let p1=0,p2=0,p3=0,p4=0;
            h.onmousedown = (e) => {
                if (e.target.closest('a, button, input, select')) return;
                isDragging=false; e.preventDefault(); p3=e.clientX; p4=e.clientY;
                document.onmouseup=()=>{document.onmouseup=null;document.onmousemove=null;};
                document.onmousemove=(e)=>{isDragging=true; p1=p3-e.clientX; p2=p4-e.clientY; p3=e.clientX; p4=e.clientY;
                el.style.top=(el.offsetTop-p2)+"px"; el.style.right=(window.innerWidth-(el.offsetLeft+el.offsetWidth)+p1)+"px"; el.style.left="auto";};
            };
        };
        drag(container, document.getElementById('helper-header'));
        drag(container, document.getElementById('helper-toggle-btn'));

        document.querySelectorAll('[data-helper-tab]').forEach((button) => {
            button.onclick = () => activateHelperTab(button.dataset.helperTab);
        });
        activateHelperTab(savedTab, false);
        bindRedPacketPopupControls();
        document.getElementById('musician-task-refresh').onclick = () => { void runMusicianTaskAction('refresh'); };
        document.getElementById('musician-vip-claim').onclick = () => { void runMusicianTaskAction('claim'); };
        document.getElementById('musician-vip-resolve').onclick = () => { void runMusicianTaskAction('vip-resolve'); };
        document.getElementById('musician-image-probe').onclick = () => { void runMusicianTaskAction('probe'); };
        document.getElementById('musician-note-publish').onclick = () => { void runMusicianTaskAction('publish'); };
        document.getElementById('musician-note-delete-test').onclick = () => { void runMusicianTaskAction('delete-test'); };
        document.getElementById('musician-note-resolve').onclick = () => { void runMusicianTaskAction('resolve'); };
        document.getElementById('musician-note-official-copy').onclick = () => { void copyMusicianOfficialNote(); };
        document.getElementById('musician-note-official-refresh').onclick = () => { void runMusicianTaskAction('refresh'); };
        document.getElementById('musician-vip-auto-claim').onchange = (event) => {
            GM_setValue(MUSICIAN_VIP_AUTO_CLAIM_KEY, event.target.checked === true);
            updateMusicianTaskAccess();
            if (event.target.checked === true) void runMusicianTaskAction('refresh');
        };
        document.getElementById('musician-note-auto-delete').onchange = (event) => {
            GM_setValue(MUSICIAN_NOTE_AUTO_DELETE_KEY, event.target.checked === true);
            updateMusicianTaskAccess();
        };
        document.getElementById('musician-note-library-auto').onchange = (event) => {
            GM_setValue(MUSICIAN_NOTE_LIBRARY_AUTO_KEY, event.target.checked === true);
            updateMusicianTaskAccess();
            if (event.target.checked === true) void runMusicianTaskAction('refresh');
        };
        setInterval(updateMusicianTaskAccess, 15000);

        const merchantHelpButton = document.getElementById('merchant-help-btn');
        const merchantHelpPopover = document.getElementById('merchant-help-popover');
        merchantHelpButton.onclick = () => {
            const opening = merchantHelpPopover.hidden;
            merchantHelpPopover.hidden = !opening;
            merchantHelpButton.setAttribute('aria-expanded', opening ? 'true' : 'false');
        };

        document.getElementById('login-linuxdo').onclick = async () => {
            GM_setValue(ERROR_KEY, '');
            if(!authConfig) await fetchConfig();
            if(authConfig && authConfig.loginUrl) window.location.href = authConfig.loginUrl;
        };
        document.getElementById('update-script-btn').onclick = () => { window.location.href = getUpdateUrl(); };
        document.getElementById('header-update-link').onclick = () => { window.location.href = getUpdateUrl(); };
        document.getElementById('logout-link').onclick = async () => {
            await requestAPI('POST', '/auth/logout');
            releaseTabLock();
            clearStoredToken('');
            location.reload();
        };
        document.getElementById('toggle-helper').onclick = toggleHelper;
        document.getElementById('volunteer-mode').onchange = (event) => {
            GM_setValue(VOLUNTEER_MODE_KEY, !!event.target.checked);
            if (event.target.checked) toggleHelpModes('volunteer');
            updateVolunteerModeUI();
        };
        document.getElementById('bounty-mode').onchange = (event) => {
            GM_setValue(BOUNTY_MODE_KEY, !!event.target.checked);
            if (event.target.checked) toggleHelpModes('bounty');
            updateVolunteerModeUI();
        };
        document.getElementById('helper-register-btn').onclick = startHelperRegistration;
        document.getElementById('helper-shop-refresh').onclick = refreshHelperShop;
        document.getElementById('helper-permanent-sync').onclick = syncHelperPermanentPrice;
        document.getElementById('helper-installment-buy').onclick = buyHelperInstallment;
        document.getElementById('helper-shop-plans').onclick = async (event) => {
            const button = event.target.closest('[data-helper-plan]');
            if (!button) return;
            if (button.dataset.helperPlan === 'permanent') {
                const box = document.getElementById('helper-installment');
                box.hidden = false;
                box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                document.getElementById('helper-installment-amount').focus();
                return;
            }
            await buyHelperPlan(button.dataset.helperPlan);
        };
        document.getElementById('helper-shop-orders').onclick = async (event) => {
            const query = event.target.closest('[data-helper-query]');
            if (query) await queryHelperPurchase(query.dataset.helperQuery);
        };
        document.getElementById('credit-topup-btn').onclick = () => startCreditTopup('credit');
        document.getElementById('ldc-topup-btn').onclick = () => startCreditTopup('ldc');
        document.getElementById('credit-convert-btn').onclick = startCreditConversion;
        document.getElementById('credit-spending-toggle').onclick = toggleCreditSpending;
        document.getElementById('rcredit-redeem-btn').onclick = startRcreditRedemption;
        document.getElementById('merchant-bind-btn').onclick = bindMerchantCredential;
        document.getElementById('helper-announcement-close-btn').onclick = hideAnnouncement;
        document.getElementById('manual-btn').onclick = () => { triggerIframePlay(); document.getElementById('manual-btn').style.display='none'; };
        document.getElementById('min-btn').onclick = () => { closeRedPacketPopup(); document.getElementById('music-helper-panel').style.display='none'; document.getElementById('helper-toggle-btn').style.display='flex'; };
        document.getElementById('helper-toggle-btn').onclick = () => { if(!isDragging){ document.getElementById('music-helper-panel').style.display='block'; document.getElementById('helper-toggle-btn').style.display='none'; activateHelperTab('help'); void refreshRedPackets({ openIfAvailable: true }); } };

        updateVolunteerModeUI();

        fetchConfig();
        void refreshAnnouncement();
        if (token && ensureSingleTabLock()) refreshMe();
        const lastError = GM_getValue(ERROR_KEY, '');
        if (lastError && !hasPendingAuthRedirect) {
            if (lastError === 'service_paused' || lastError === 'service_d1_blocked' || lastError === 'service_manual_blocked') {
                handleServicePaused();
            } else if (lastError === 'tab_conflict') {
                handleTabConflict();
            } else {
                handleAccessError(lastError);
            }
        }
    }

    async function fetchConfig() {
        for (const origin of SERVICE_ORIGINS) {
            const result = await requestServiceOrigin(origin, 'GET', '/auth-config', null, '', false);
            if (result.status === 0) continue;
            const d = result.payload;
            if(d && d.latestVersion && compareVersions(d.latestVersion, CURRENT_VERSION) > 0) {
                showUpdateButton(`更新到 v${d.latestVersion}`);
            }
            authConfig = d;
            if (d && d.minSupportedVersion && compareVersions(CURRENT_VERSION, d.minSupportedVersion) < 0) {
                showUpgradeRequired(d.minSupportedVersion, d.latestVersion);
            }
            return d;
        }
        return null;
    }

    async function startHelperRegistration() {
        activateHelperTab('account');
        document.getElementById('helper-shop').hidden = false;
        await refreshHelperShop();
        document.getElementById('helper-shop').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }

    function helperShopMessage(text) {
        document.getElementById('helper-shop-message').innerText = text;
    }

    async function refreshHelperShop(supplied = null) {
        let result = supplied && supplied.plans ? supplied : helperPricingState
            ? await callAPI('POST', '/helper/profile-probe', helperPricingState)
            : await callAPI('GET', '/helper/shop');
        if (result && result.error === 'profile_sync_required') {
            helperPricingState = null;
            result = await callAPI('GET', '/helper/shop');
        }
        if (!result || !result.plans) {
            helperShopMessage(getPayloadErrorText(result, '暂时无法读取商品，请稍后重试。'));
            return;
        }
        helperShopState = result;
        if (currentUserState && (currentUserState.isRegistered !== result.user.isRegistered
            || currentUserState.helperExpiresAt !== result.user.helperExpiresAt)) {
            await refreshAccessToken(true);
            await refreshMe();
        }
        currentUserState = result.user;
        updatePrimaryAction();
        const gate = result.registrationGate || {};
        const permanent = result.user.isRegistered && !result.user.helperExpiresAt;
        const openOrder = result.orders.some((order) => ['pending', 'paid_review'].includes(order.status));
        const dynamicPlan = result.plans.find((plan) => plan.id === 'permanent');
        document.getElementById('helper-permanent-pricing').hidden = permanent || result.user.isHelperRestricted || !dynamicPlan || !dynamicPlan.enabled;
        document.getElementById('helper-permanent-pricing-note').innerText = result.pricing
            ? `今日基准价 ${result.pricing.baseMedianLdc} LDC。${result.pricing.profileNote}` : '永久资格需要同步 Linux.do 活跃度后计算售价。';
        document.getElementById('helper-permanent-sync').disabled = helperPricingBusy || openOrder || !result.pricingProbe;
        helperShopMessage(gate.blocked ? (gate.reason || '当前暂停 LDC 购买') : '日卡、周卡、月卡叠加有效期，过期从付款时起算；永久覆盖且不降级。月卡仍按剩余天数计价。');
        document.getElementById('helper-shop-plans').innerHTML = result.plans.filter((plan) => {
            return plan.enabled && (plan.inventoryMode !== 'limited' || Number(plan.stock || 0) > 0);
        }).map((plan) => {
            const disabled = gate.blocked || permanent || result.user.isHelperRestricted || openOrder || plan.requiresProfileSync;
            const stockText = plan.inventoryMode === 'limited' ? `活动剩余 ${plan.stock} 个` : '不限量';
            const monthlyText = plan.monthlyQuote
                ? `按本月剩余 ${plan.monthlyQuote.remainingDays}/${plan.monthlyQuote.totalDays} 天计价${plan.monthlyQuote.extendsIntoNextMonth ? '，保底价折算额外时长' : ''}；对应时长叠加至现有有效期`
                : plan.durationText;
            if (plan.id === 'permanent') {
                return `<div class="helper-account-card"><div class="helper-account-head"><strong>${escapeHtml(plan.label)}</strong><span>${plan.requiresProfileSync ? '同步后显示售价' : `${escapeHtml(plan.priceLdc)} LDC`}</span></div>
                    <p>${escapeHtml(plan.durationText)}<br>支持分期：先付首期，余款按剩余金额逐次补付；未付清期间按已付比例获得限时资格。</p>
                    <button class="helper-btn helper-btn-teal" type="button" data-helper-plan="${plan.id}" ${disabled ? 'disabled' : ''}>${permanent ? '已永久开通' : openOrder ? '请先处理已有订单' : plan.requiresProfileSync ? '请先同步永久售价' : '选择首期金额'}</button></div>`;
            }
            return `<div class="helper-account-card"><div class="helper-account-head"><strong>${escapeHtml(plan.label)}</strong><span>${plan.requiresProfileSync ? '同步后显示售价' : `${escapeHtml(plan.priceLdc)} LDC`}</span></div>
                <p>${escapeHtml(monthlyText)}<br>${escapeHtml(stockText)}</p>
                <button class="helper-btn helper-btn-teal" type="button" data-helper-plan="${plan.id}" ${disabled ? 'disabled' : ''}>${permanent ? '已永久开通' : openOrder ? '请先处理已有订单' : plan.requiresProfileSync ? '请先同步永久售价' : '购买'}</button></div>`;
        }).join('');
        const labels = { pending: '待付款 / 待确认', paid: '已开通', expired: '已关闭并释放库存', failed: '失败', paid_review: '已付款，待管理员核对或退款', refunded: '已记录外部退款' };
        document.getElementById('helper-shop-orders').innerHTML = result.orders.map((order) => `<div class="helper-account-card">
            <strong>${escapeHtml(order.label)} · ${escapeHtml(order.amountLdc)} LDC</strong><p>${labels[order.status] || escapeHtml(order.status)}<br>${escapeHtml(order.orderNo)}${order.status === 'paid' ? `<br>${order.helperExpiresAt ? escapeHtml(helperExpiryText({ helperExpiresAt: order.helperExpiresAt })) : '永久有效'}` : ''}</p>
            ${order.status === 'pending' ? `${order.paymentUrl ? `<a class="helper-btn helper-btn-teal" href="${escapeHtml(order.paymentUrl)}">继续付款</a>` : ''}<button type="button" class="helper-btn helper-btn-ghost" data-helper-query="${escapeHtml(order.orderNo)}">查询付款结果</button>` : ''}</div>`).join('');
        renderHelperInstallment(result);
        const link = document.getElementById('helper-cdk-link');
        link.href = (authConfig && authConfig.cdkRegisterUrl) || `${SERVICE_ORIGINS[0]}/register-cdk`;
    }

    function renderHelperInstallment(result) {
        const contract = result.installment;
        const box = document.getElementById('helper-installment');
        const orders = document.getElementById('helper-installment-orders');
        const amount = document.getElementById('helper-installment-amount');
        const buy = document.getElementById('helper-installment-buy');
        const permanent = result.user.isRegistered && !result.user.helperExpiresAt;
        if (contract && contract.status === 'active') {
            box.hidden = false;
            document.getElementById('helper-installment-note').innerText =
                `已付 ${contract.paidLdc} / ${contract.totalLdc} LDC，剩余 ${contract.remainingLdc} LDC。` +
                `当前有效至 ${contract.entitlementExpiresAt ? helperExpiryText({ helperExpiresAt: contract.entitlementExpiresAt }) : '待首期到账'}。` +
                ' 全部付清后转为永久资格。';
            amount.hidden = true;
            buy.innerText = `支付下一期 ${contract.nextAmountLdc} LDC`;
            orders.innerHTML = result.orders.filter((order) => order.installmentPlanId === contract.id).map((order) => `<div class="helper-account-card">
                <strong>分期付款 · ${escapeHtml(order.amountLdc)} LDC</strong><p>${escapeHtml(labelsForHelperOrder(order.status))}<br>${escapeHtml(order.orderNo)}</p>
                ${order.status === 'pending' ? `${order.paymentUrl ? `<a class="helper-btn helper-btn-teal" href="${escapeHtml(order.paymentUrl)}">继续付款</a>` : ''}<button type="button" class="helper-btn helper-btn-ghost" data-helper-query="${escapeHtml(order.orderNo)}">查询付款结果</button>` : ''}</div>`).join('');
            return;
        }
        orders.innerHTML = '';
        const permanentPlan = result.plans.find((plan) => plan.id === 'permanent');
        const openOrder = result.orders.some((order) => ['pending', 'paid_review'].includes(order.status));
        box.hidden = permanent || result.user.isHelperRestricted || !permanentPlan || !permanentPlan.enabled || permanentPlan.requiresProfileSync;
        amount.hidden = false;
        document.getElementById('helper-installment-note').innerText = permanentPlan && permanentPlan.priceLdc
            ? `永久 Helper 售价 ${permanentPlan.priceLdc} LDC。可先支付首期，后续按剩余金额补款；每次到账后按平台月卡价格折算有效期。`
            : '暂无可用永久 Helper 售价。';
        if (amount && !amount.value && permanentPlan && permanentPlan.priceLdc) {
            amount.max = permanentPlan.priceLdc;
            amount.placeholder = `最高 ${permanentPlan.priceLdc}`;
        }
        buy.innerText = '创建分期并支付首期';
        buy.disabled = openOrder || !permanentPlan || permanentPlan.requiresProfileSync;
    }

    function labelsForHelperOrder(status) {
        return { pending: '待付款 / 待确认', paid: '已到账', expired: '已关闭并释放', failed: '失败',
            paid_review: '已付款，待管理员核对', refunded: '已记录外部退款' }[status] || status;
    }

    async function buyHelperInstallment() {
        if (helperPurchaseBusy || !helperShopState) return;
        const plan = helperShopState.plans.find((item) => item.id === 'permanent');
        if (!plan) return;
        if (plan.requiresProfileSync) return helperShopMessage('请先同步 Linux.do 活跃度，计算永久售价。');
        if (!document.getElementById('helper-shop-consent').checked) return helperShopMessage('请先阅读并勾选风险提示和使用承诺。');
        const contract = helperShopState.installment;
        const active = contract && contract.status === 'active';
        const raw = active ? contract.nextAmountLdc : document.getElementById('helper-installment-amount').value;
        const amount = Number(raw);
        const confirmText = active
            ? `支付分期余款 ${raw} LDC？到账后按已付比例更新 Helper 有效期。`
            : `创建永久 Helper 分期，首期支付 ${raw} LDC？后续每期金额为剩余应付，全部付清后才转为永久资格。`;
        if (!window.confirm(confirmText)) return;
        helperPurchaseBusy = true;
        try {
            helperShopMessage('正在创建分期付款订单...');
            const result = await callAPI('POST', '/helper/orders', {
                planId: 'permanent',
                expectedPriceLdc: active ? contract.nextAmountLdc : String(amount),
                installment: true,
                ...(active ? {} : { installmentAmountLdc: String(amount) }),
                ...(!active && helperPricingState ? helperPricingState : {}),
                riskAcknowledged: true,
                riskNoticeVersion: helperShopState.riskNoticeVersion,
            });
            if (result && result.paymentUrl && result.order && result.order.status === 'pending') {
                stopHelper();
                window.location.href = result.paymentUrl;
                return;
            }
            await refreshHelperShop();
            helperShopMessage(result && result.error ? getPayloadErrorText(result, '分期创建失败') : '分期订单已保留，请查询付款结果。');
        } finally {
            helperPurchaseBusy = false;
        }
    }

    function syncHelperPermanentPrice() {
        const probe = helperShopState && helperShopState.pricingProbe;
        if (!probe || !probe.openUrl || helperPricingBusy) return;
        if (helperPricingCleanup) helperPricingCleanup();
        helperPricingBusy = true;
        helperPricingState = null;
        const button = document.getElementById('helper-permanent-sync');
        button.disabled = true;
        let consumed = false;
        let listener = null;
        let timer = null;
        const key = registrationProbeStorageKey(probe.probeToken);
        const cleanup = () => {
            if (listener !== null) GM_removeValueChangeListener(listener);
            if (timer) clearTimeout(timer);
            GM_deleteValue(key);
            helperPricingCleanup = null;
        };
        helperPricingCleanup = cleanup;
        const consume = async (raw) => {
            const payload = typeof raw === 'string' ? safeJSON(raw) : raw;
            if (consumed || !payload || payload.probeToken !== probe.probeToken || payload.source !== LINUXDO_PROBE_SOURCE) return;
            consumed = true;
            cleanup();
            try {
                if (!payload.ok) return helperShopMessage(payload.errorMessage || '活跃度同步失败，请登录 Linux.do 后重试。');
                const draft = { probeToken: probe.probeToken, cardPayload: payload.cardPayload };
                const result = await callAPI('POST', '/helper/profile-probe', draft);
                if (!result || !result.plans) return helperShopMessage(getPayloadErrorText(result, '同步失败'));
                helperPricingState = draft;
                await refreshHelperShop(result);
                helperShopMessage('永久售价已按原来的每日基准价和实时活跃度规则计算。');
            } finally {
                helperPricingBusy = false;
                button.disabled = false;
            }
        };
        listener = GM_addValueChangeListener(key, (_name, _old, value) => { void consume(value); });
        timer = setTimeout(() => {
            consumed = true;
            cleanup();
            helperPricingBusy = false;
            button.disabled = false;
            helperShopMessage('同步超时，请确认同一浏览器已登录 Linux.do，再重新同步。');
        }, 90000);
        const popup = window.open(probe.openUrl, 'music-helper-linuxdo-probe', 'width=980,height=760');
        if (!popup) {
            consumed = true;
            cleanup();
            helperPricingBusy = false;
            button.disabled = false;
            return helperShopMessage('浏览器拦截了同步窗口，请允许弹窗后重试。');
        }
        helperShopMessage('正在从 Linux.do 同步活跃度，完成后自动计算永久售价；日卡、周卡、月卡无需同步。');
        void consume(GM_getValue(key, ''));
    }

    async function buyHelperPlan(planId) {
        if (helperPurchaseBusy || !helperShopState) return;
        if (planId === 'permanent') return buyHelperInstallment();
        const plan = helperShopState.plans.find((item) => item.id === planId);
        if (!plan) return;
        if (plan.id === 'permanent' && helperPricingBusy) return helperShopMessage('正在同步永久售价，请稍候。');
        if (plan.requiresProfileSync) return helperShopMessage('请先同步 Linux.do 活跃度，计算永久售价。');
        if (!document.getElementById('helper-shop-consent').checked) return helperShopMessage('请先阅读并勾选风险提示和使用承诺。');
        if (!window.confirm(`购买${plan.label}，支付 ${plan.priceLdc} LDC。\n${plan.durationText}\n只开通 Helper 资格，不充值 credit；每月接单规则和受限状态仍然生效。确认继续？`)) return;
        helperPurchaseBusy = true;
        try {
            helperShopMessage('正在锁定库存并创建付款订单...');
            const result = await callAPI('POST', '/helper/orders', { planId, expectedPriceLdc: plan.priceLdc,
                ...(plan.id === 'permanent' && helperPricingState ? helperPricingState : {}),
                riskAcknowledged: true, riskNoticeVersion: helperShopState.riskNoticeVersion });
            if (result && result.paymentUrl && result.order && result.order.status === 'pending') {
                stopHelper();
                window.location.href = result.paymentUrl;
                return;
            }
            const message = result && result.error ? getPayloadErrorText(result, '购买失败') : '订单已保留，请查询付款结果；持续异常请联系管理员。';
            await refreshHelperShop();
            helperShopMessage(message);
        } finally {
            helperPurchaseBusy = false;
        }
    }

    async function queryHelperPurchase(orderNo, returned = false) {
        let result;
        const attempts = returned ? 6 : 1;
        for (let attempt = 0; attempt < attempts; attempt += 1) {
            result = await callAPI('GET', `/helper/orders/${encodeURIComponent(orderNo)}`);
            if (!result || !result.order || result.order.status !== 'pending') break;
            if (attempt + 1 < attempts) await wait(2000);
        }
        if (result && result.order && result.order.status === 'paid') {
            await refreshAccessToken(true);
            await refreshMe();
        }
        await startHelperRegistration();
        helperShopMessage(result && result.order ? (result.order.status === 'paid' ? `${result.order.label}购买成功，资格已生效。` : result.order.status === 'paid_review' ? '付款已收到，但订单名额曾释放。请联系管理员核对或退款，勿重复支付。' : result.order.status === 'expired' ? '网关确认订单不存在，库存已释放，可以重新购买。' : '暂未确认付款，订单和库存仍保留。可继续付款或稍后查询。') : getPayloadErrorText(result, '查询失败，请稍后重试。'));
    }

    function clearStoredToken(errorCode = '') {
        resetMusicianTasks();
        stopRedPacketNotifications();
        redPacketNotificationUserId = '';
        const packetEntry = document.getElementById('red-packets-open');
        if (packetEntry) packetEntry.hidden = true;
        const receipts = document.getElementById('helper-payment-notifications');
        if (receipts) receipts.hidden = true;
        closeRedPacketPopup();
        redPacketCheckedUserId = '';
        releaseTabLock();
        GM_setValue(TOKEN_KEY, '');
        GM_setValue(LEGACY_TOKEN_KEY, '');
        GM_setValue(ACCESS_EXPIRES_AT_KEY, '');
        GM_setValue(REFRESH_EXPIRES_AT_KEY, '');
        GM_setValue(ERROR_KEY, errorCode || '');
        updateMusicianTaskAccess();
    }

    function storeSessionToken(payload) {
        if (!payload || !payload.token) return false;
        GM_setValue(TOKEN_KEY, payload.token);
        GM_setValue(LEGACY_TOKEN_KEY, '');
        GM_setValue(ACCESS_EXPIRES_AT_KEY, String(payload.access_expires_at || ''));
        GM_setValue(REFRESH_EXPIRES_AT_KEY, String(payload.refresh_expires_at || ''));
        GM_setValue(ERROR_KEY, '');
        startTabLockHeartbeat();
        return true;
    }

    function parseStoredTime(key) {
        const raw = String(GM_getValue(key, '') || '').trim();
        if (!raw) return 0;
        const unixMs = Date.parse(raw);
        return Number.isFinite(unixMs) ? unixMs : 0;
    }

    function tokenNeedsRefresh(force = false) {
        const token = GM_getValue(TOKEN_KEY, '');
        if (!token) return false;
        if (force) return true;
        const now = Date.now();
        const expiresAt = parseStoredTime(ACCESS_EXPIRES_AT_KEY);
        return expiresAt > 0 && now >= expiresAt - TOKEN_REFRESH_SKEW_MS;
    }

    function requestServiceOrigin(origin, method, path, body, token, includeContentType = true) {
        return new Promise(r => GM_xmlhttpRequest({
            method,
            url:`${origin}/api${path}`,
            headers:{
                ...(token ? {'Authorization':`Bearer ${token}`} : {}),
                ...(includeContentType ? {'Content-Type':'application/json'} : {}),
                'X-Music-Helper-Version': CURRENT_VERSION,
            },
            data: body?JSON.stringify(body):null,
            onload: res => r({ status: res.status, payload: safeJSON(res.responseText) }),
            onerror:()=>r({ status: 0, payload: null }),
            ontimeout:()=>r({ status: 0, payload: null })
        }));
    }

    async function requestAPI(method, path, body = null, token = GM_getValue(TOKEN_KEY, '')) {
        for (const origin of SERVICE_ORIGINS) {
            const result = await requestServiceOrigin(origin, method, path, body, token);
            if (result.status !== 0) return result;
        }
        return { status: 0, payload: null };
    }

    async function refreshAccessToken(force = false) {
        const token = GM_getValue(TOKEN_KEY, '');
        if (!token) return false;
        const refreshExpiresAt = parseStoredTime(REFRESH_EXPIRES_AT_KEY);
        if (refreshExpiresAt > 0 && Date.now() >= refreshExpiresAt - TOKEN_REFRESH_SKEW_MS) {
            clearStoredToken('invalid_or_expired_token');
            location.reload();
            return false;
        }
        if (!force && !tokenNeedsRefresh()) return true;
        if (refreshPromise) return refreshPromise;

        refreshPromise = (async () => {
            const result = await requestAPI('POST', '/auth/refresh', { token }, '');
            if (result.status === 200 && result.payload && result.payload.token) {
                storeSessionToken(result.payload);
                return true;
            }
            if (result.status === 503 && result.payload && (
                result.payload.error === 'service_paused'
                || result.payload.error === 'service_d1_blocked'
                || result.payload.error === 'service_manual_blocked'
            )) {
                handleServicePaused(result.payload);
                return false;
            }
            if (result.status === 403) {
                handleAccessError(
                    result.payload && result.payload.error ? result.payload.error : 'forbidden',
                    result.payload && result.payload.message ? result.payload.message : '',
                );
                return false;
            }
            clearStoredToken(result.payload && result.payload.error ? result.payload.error : 'invalid_or_expired_token');
            location.reload();
            return false;
        })();

        try {
            return await refreshPromise;
        } finally {
            refreshPromise = null;
        }
    }

    async function ensureFreshToken() {
        if (!ensureSingleTabLock()) return false;
        if (!tokenNeedsRefresh()) return true;
        return refreshAccessToken(true);
    }

    async function callAPI(method, path, body = null, allowRefreshRetry = true) {
        if (!await ensureFreshToken()) return null;
        const token = GM_getValue(TOKEN_KEY, '');
        const result = await requestAPI(method, path, body, token);
        const payload = result.payload;
        if(result.status===401){
            if (allowRefreshRetry && token && payload && payload.error === 'token_expired') {
                const refreshed = await refreshAccessToken(true);
                if (refreshed) {
                    return callAPI(method, path, body, false);
                }
                return null;
            }
            clearStoredToken(payload && payload.error ? payload.error : 'invalid_or_expired_token');
            location.reload();
            return null;
        }
        if(result.status===403){
            if (payload?.error === 'red_packet_audience_required' && method === 'POST' && /^\/red-packets\/[^/]+\/claim$/.test(path)) {
                return payload;
            }
            if (payload && payload.error === 'client_upgrade_required') {
                showUpgradeRequired(payload.minSupportedVersion, payload.latestVersion);
                return payload;
            }
            if (payload && payload.error === 'bounty_account_too_new') {
                return payload;
            }
            if (payload && payload.error === 'bounty_access_denied') {
                stopHelper();
                return payload;
            }
            if (payload && payload.error === 'helper_registration_required') {
                handleHelperRegistrationRequired(payload);
                return payload;
            }
            if (payload && payload.error === 'helper_access_restricted') {
                handleHelperAccessRestricted(payload);
                return payload;
            }
            handleAccessError(
                payload && payload.error ? payload.error : 'forbidden',
                payload && payload.message ? payload.message : '',
            );
            return payload;
        }
        if (result.status === 503 && payload && (
            payload.error === 'service_paused'
            || payload.error === 'service_d1_blocked'
            || payload.error === 'service_manual_blocked'
        )) {
            handleServicePaused(payload);
            return payload;
        }
        if (result.status === 0) {
            return null;
        }
        GM_setValue(ERROR_KEY, '');
        return payload;
    }

    async function claimTicket(ticket) {
        for (const origin of SERVICE_ORIGINS) {
            const result = await requestServiceOrigin(origin, 'POST', '/auth/claim', { ticket }, '');
            if (result.status === 0) continue;
            const d = result.payload;
            if (result.status === 403 && d && d.error === 'client_upgrade_required') {
                showUpgradeRequired(d.minSupportedVersion, d.latestVersion);
                return { ok: false, status: result.status, payload: d };
            }
            if (result.status === 200 && storeSessionToken(d)) {
                return { ok: true, status: result.status, payload: d };
            }
            return { ok: false, status: result.status, payload: d };
        }
        return { ok: false, status: 0, payload: null };
    }

    async function refreshMe() {
        const d = await callAPI('GET', '/me');
        if (d && d.user) {
            currentUserState = d.user;
            currentParticipantState = d.participant || null;
            creditConversionState = d.creditConversion || null;
            const accountType = helperAccountType(d.user);
            document.getElementById('login-status').innerText = `已登录: ${d.user.displayName} · ${accountType}`;
            economyState = d.economy || null;
            currentUserState = { ...currentUserState, ldcBalance: String(d.ldcBalance || '0') };
            capacityState = d.capacity || null;
            currentMerchantCredential = d.merchantCredential || { bound: false };
            document.getElementById('red-packets-open').hidden = false;
            updatePrimaryAction();
            void refreshMusicianTasksOnLoad(d.user);
            updateParticipantInfo(d.participant);
            updateVolunteerModeUI();
            hydrateTargetInput(d.participant);
            updateMerchantCredentialControls();
            if (redPacketCheckedUserId !== String(d.user.userId)) {
                redPacketCheckedUserId = String(d.user.userId);
                redPacketReminderDismissed = false;
                void refreshRedPackets({ openIfAvailable: true });
            }
            startRedPacketNotifications(d.user.userId);
            if (!announcementCheckedAfterLogin) {
                announcementCheckedAfterLogin = true;
                void refreshAnnouncement();
            }
        }
    }

    function latestShownAnnouncementId() {
        const value = Number(GM_getValue(LATEST_SHOWN_ANNOUNCEMENT_ID_KEY, 0));
        return Number.isSafeInteger(value) && value > 0 ? value : 0;
    }

    function rememberShownAnnouncementId(id) {
        if (id > latestShownAnnouncementId()) {
            GM_setValue(LATEST_SHOWN_ANNOUNCEMENT_ID_KEY, id);
        }
    }

    function hideAnnouncement() {
        currentAnnouncementId = '';
        const banner = document.getElementById('helper-announcement');
        if (banner) banner.hidden = true;
    }

    function showAnnouncement(announcement) {
        const id = Number(announcement && announcement.id);
        const content = String(announcement && announcement.content || '').trim();
        if (!Number.isSafeInteger(id) || id <= 0 || !content) {
            hideAnnouncement();
            return;
        }
        if (id <= latestShownAnnouncementId()) {
            if (id !== currentAnnouncementId) hideAnnouncement();
            return;
        }
        currentAnnouncementId = id;
        document.getElementById('helper-announcement-title').textContent = String(announcement.title || '系统公告');
        document.getElementById('helper-announcement-id').textContent = `#${id}`;
        const contentEl = document.getElementById('helper-announcement-content');
        const contentHtml = String(announcement && announcement.contentHtml || '').trim();
        if (announcement && announcement.format === 'markdown' && contentHtml) {
            contentEl.innerHTML = contentHtml;
        } else {
            contentEl.textContent = content;
        }
        document.getElementById('helper-announcement').hidden = false;
        rememberShownAnnouncementId(id);
    }

    async function refreshAnnouncement() {
        if (announcementRequestPromise) return announcementRequestPromise;
        announcementRequestPromise = (async () => {
            const result = await requestAPI('GET', '/announcement', null, '');
            if (result.status !== 200 || !result.payload) return null;
            const announcement = result.payload.announcement || null;
            if (announcement) showAnnouncement(announcement);
            else hideAnnouncement();
            return announcement;
        })();
        try {
            return await announcementRequestPromise;
        } finally {
            announcementRequestPromise = null;
        }
    }

    function hydrateTargetInput(participant) {
        const musicId = String(participant && participant.music_id || '');
        const match = musicId.match(/^(song|album):(.+)$/);
        if (!match) return;
        const typeInput = document.getElementById('my-music-type');
        const idInput = document.getElementById('my-music-id');
        if (typeInput) typeInput.value = match[1];
        if (idInput) idInput.value = match[2];
        GM_setValue('myMusicType', match[1]);
        GM_setValue('myMusicId', match[2]);
    }

    function updateParticipantInfo(participant) {
        currentParticipantState = participant || null;
        const infoEl = document.getElementById('helper-info');
        const state = participant || {};
        const credits = Number(state.credits || 0);
        const decayableCredits = Number(state.decayable_credits || 0);
        const spendableCredits = Number(state.spendableCredits ?? credits);
        const creditLine = typeof state.topupSpendingPaused === 'boolean'
            ? `credit 总余额: ${credits}（互助 ${Number(state.earnedCredits || 0)} / 充值 ${Number(state.topupCredits || 0)}${state.topupSpendingPaused ? '，已暂停使用' : ''}${state.giftCredits ? ` / 赠送 ${Number(state.giftCredits)}` : ''}）`
            : `credit: ${credits}${decayableCredits > 0 ? `（其中互助余额 ${decayableCredits}）` : ''}`;
        const rcredits = Number(state.rcredits || 0);
        const reservedRcredits = Number(state.reserved_rcredits || 0);
        const monthlyReceived = Number(state.monthly_received_help_count || 0);
        const monthlyLimit = Number(state.monthly_received_limit || 0);
        const monthlyLine = monthlyLimit > 0
            ? `本月已收到: ${monthlyReceived} / ${monthlyLimit}${state.monthly_cap_reached ? '（已封顶）' : ''}`
            : '';
        const communityHelpDay = economyState && economyState.communityHelpDay;
        const communityHelpDayActive = isCommunityHelpDayActive();
        const communityHelpDayLine = communityHelpDay && communityHelpDay.date
            ? (communityHelpDayActive
                ? `今天是全民互助日：正常登录用户均可接任务并获得 credit`
                : `本月全民互助日：${communityHelpDay.date}`)
            : '';
        const consumerLine = currentUserState && !isCurrentUserHelper()
            ? (communityHelpDayActive
                ? '消费用户今天可以参与全民互助；活动结束后恢复为只能提交目标和充值。'
                : isBountyModeEnabled()
                    ? '消费用户账号满 7 天即可参与应急悬赏并赚取悬赏 rcredit；常规任务仍需 Helper。'
                    : '消费用户可提交目标和充值 credit；开通 Helper 后才能长期助力他人并赚取奖励。')
            : '';
        const noticeText = getParticipantNoticeText(state);
        updateWalletControls(state);
        if (infoEl && !isHelperRunning) {
            infoEl.style.display = 'block';
            infoEl.innerText = `当前可被互助额度: ${spendableCredits}\n${creditLine}\nrcredit: ${rcredits}${reservedRcredits > 0 ? `（兑换冻结 ${reservedRcredits}）` : ''}${monthlyLine ? `\n${monthlyLine}` : ''}${communityHelpDayLine ? `\n${communityHelpDayLine}` : ''}${consumerLine ? `\n${consumerLine}` : ''}${noticeText ? `\n${noticeText}` : ''}`;
        }
    }

    function updateWalletControls(participant) {
        const actions = document.getElementById('wallet-actions');
        const summary = document.getElementById('wallet-summary');
        const topupButton = document.getElementById('credit-topup-btn');
        const convertButton = document.getElementById('credit-convert-btn');
        const redeemButton = document.getElementById('rcredit-redeem-btn');
        if (!actions || !summary || !topupButton || !convertButton || !redeemButton) return;
        const topupEnabled = !!(economyState && economyState.topup && economyState.topup.enabled);
        const ldcTopupEnabled = !!(economyState && economyState.ldcTopup && economyState.ldcTopup.enabled);
        const ldcTopupButton = document.getElementById('ldc-topup-btn');
        const redemptionEnabled = !!(economyState && economyState.redemption && economyState.redemption.enabled);
        const conversion = creditConversionState;
        const conversionUsed = !!(conversion && conversion.used);
        const isHelper = isCurrentUserHelper();
        const maxConvertible = conversionUsed ? 0
            : Math.max(0, Number(conversion && conversion.maxConvertibleCredits || 0));
        const canConvert = isHelper && !!conversion && conversion.canConvert !== false && !conversionUsed && maxConvertible > 0;
        const rcredits = Number(participant && participant.rcredits || 0);
        const canRedeem = isHelper && redemptionEnabled && rcredits > 0;
        actions.style.display = (participant || topupEnabled || ldcTopupEnabled || canRedeem || (conversion && isHelper)) ? 'block' : 'none';
        topupButton.style.display = topupEnabled ? 'block' : 'none';
        if (ldcTopupButton) ldcTopupButton.style.display = ldcTopupEnabled ? 'block' : 'none';
        convertButton.style.display = conversion && isHelper ? 'block' : 'none';
        convertButton.disabled = creditConversionBusy || !canConvert;
        convertButton.innerText = conversionUsed ? '本月已转换' : creditConversionBusy ? '正在转换…' : 'credit 转 rcredit';
        convertButton.title = conversionUsed
            ? `本月已转换 ${Number(conversion && conversion.convertedCredits || 0)} credit，下月可再次转换`
            : maxConvertible > 0 ? `本月最多可转换 ${maxConvertible} credit（当前可用的一半）` : '当前可用 credit 不足';
        redeemButton.style.display = canRedeem ? 'block' : 'none';
        redeemButton.disabled = false;
        redeemButton.innerText = '提现 rcredit';
        redeemButton.title = '随时可提交提现申请';
        const credits = Number(participant && participant.credits || 0);
        const earnedCredits = Number(participant && (participant.earnedCredits ?? participant.decayable_credits) || 0);
        const reserved = Number(participant && participant.reserved_rcredits || 0);
        const hasSources = !!participant && typeof participant.topupSpendingPaused === 'boolean';
        const paused = hasSources && participant.topupSpendingPaused;
        const topupCredits = Number(participant && participant.topupCredits || 0);
        const giftCredits = Number(participant && participant.giftCredits || 0);
        const spendableCredits = Number(participant && participant.spendableCredits != null ? participant.spendableCredits : credits);
        const amount = (value) => Number(value).toLocaleString('zh-CN');
        const cardWidth = (value) => amount(value).length > 9 ? ' helper-balance-card-wide' : '';
        summary.innerHTML = `
            <div class="helper-balance-card${cardWidth(hasSources ? earnedCredits : credits)}"><span>${hasSources ? '互助 credit' : 'credit'}</span><strong>${amount(hasSources ? earnedCredits : credits)}</strong><small>${hasSources ? '优先使用，不可暂停；可转为 rcredit 提现' : '用于获得互助'}</small></div>
            ${hasSources ? `<div class="helper-balance-card${cardWidth(topupCredits)}"><span>充值 credit</span><strong>${amount(topupCredits)}</strong><small>${paused ? '已暂停使用，余额保留' : '互助及赠送余额不足时使用'}</small></div>` : ''}
            ${giftCredits > 0 ? `<div class="helper-balance-card${cardWidth(giftCredits)}"><span>赠送 credit</span><strong>${amount(giftCredits)}</strong><small>CDK / 活动空投，不可暂停</small></div>` : ''}
            <div class="helper-balance-card${cardWidth(rcredits)}"><span>rcredit</span><strong>${amount(rcredits)}</strong><small>可随时申请提现为 LDC</small></div>
            <div class="helper-balance-card"><span>LDC 钱包</span><strong>${(participant && participant.ldcBalance) || '0'}</strong><small>用于图文库等付费功能，不可提现</small></div>
            <p class="helper-wallet-total">credit 总余额 ${amount(credits)} · 当前可用于互助 ${amount(spendableCredits)}${conversion && isHelper ? `<br>本月转换：${conversionUsed ? `已转换 ${amount(conversion.convertedCredits)} credit` : `最多 ${amount(maxConvertible)} credit（每月一次）`}` : ''}${reserved > 0 ? `<br>提现冻结 ${amount(reserved)} rcredit` : ''}${!isHelper && (rcredits > 0 || credits > 0) ? '<br>只有有效 Helper 才能转换 credit 或提现 rcredit。' : ''}</p>
        `;
        const controls = document.getElementById('wallet-credit-controls');
        const toggle = document.getElementById('credit-spending-toggle');
        const hint = document.getElementById('credit-spending-hint');
        if (controls) controls.hidden = !hasSources;
        if (toggle) {
            toggle.disabled = creditSpendingBusy || !hasSources;
            toggle.innerText = creditSpendingBusy ? '正在保存…' : paused ? '恢复使用充值余额' : '暂停使用充值余额';
            toggle.setAttribute('aria-pressed', String(paused));
        }
        if (hint) {
            const active = Number(participant && participant.activeReceivedJobs || 0);
            hint.innerText = `${paused ? '充值余额已保留；互助和赠送点数仍会用于被互助。' : '只暂停充值余额的使用，不停止本机助力，不影响 rcredit 兑换。'}${active > 0 ? ` 已派发 ${active} 个任务，仍按预占额度结算。` : ' 已预占的任务不受开关影响。'}`;
        }
        const conversionHint = document.getElementById('credit-conversion-hint');
        if (conversionHint) {
            conversionHint.innerText = !isHelper
                ? '只有有效 Helper 才能转换 credit 或提现 rcredit；可先开通 Helper。'
                : !conversion
                ? ''
                : conversionUsed
                    ? `本月已转换 ${amount(conversion.convertedCredits)} credit；下月恢复额度，转换后不可撤回。`
                    : maxConvertible > 0
                        ? `本月可转换一次，最多 ${amount(maxConvertible)} credit（当前可用额度的一半），1:1 到账 rcredit。`
                        : '当前可用 credit 不足 2，暂不能转换。';
        }
    }

    async function toggleCreditSpending() {
        if (creditSpendingBusy || !currentParticipantState || typeof currentParticipantState.topupSpendingPaused !== 'boolean') return;
        const paused = !currentParticipantState.topupSpendingPaused;
        if (!window.confirm(paused
            ? '暂停后，新任务不再使用充值余额；互助和赠送点数仍会被消费。已经预占的任务继续结算，本机助力不停止。确认暂停？'
            : '恢复后，互助和赠送余额不足时会继续使用充值余额。确认恢复？')) return;
        creditSpendingBusy = true;
        updateWalletControls(currentParticipantState);
        let message = '';
        try {
            const result = await callAPI('POST', '/wallet/credit-spending', { paused });
            if (result && result.participant) updateParticipantInfo(result.participant);
            if (!result || !result.ok) {
                message = getPayloadErrorText(result, '充值余额设置未保存，请重试。');
                if (result && result.retryAfterSeconds) message += ` 请在 ${result.retryAfterSeconds} 秒后重试。`;
            }
        } catch {
            message = '充值余额设置未确认，请刷新账户状态后重试。';
        } finally {
            creditSpendingBusy = false;
            updateWalletControls(currentParticipantState);
            const hint = document.getElementById('credit-spending-hint');
            if (message && hint) hint.innerText = message;
        }
    }

    function updateMerchantCredentialControls() {
        const section = document.getElementById('merchant-credential-section');
        const summary = document.getElementById('merchant-credential-summary');
        const form = document.getElementById('merchant-credential-form');
        if (!section || !summary || !form) return;
        const visible = !!currentUserState
            && !!(economyState && economyState.redemption && economyState.redemption.enabled);
        section.style.display = visible ? 'block' : 'none';
        if (!visible) return;
        if (currentMerchantCredential && currentMerchantCredential.bound) {
            summary.innerText = isCurrentUserHelper() ? '收款钱包已绑定，可接收符合领取范围的红包和 rcredit 兑换款。'
                : '收款钱包仍已绑定。可领取面向“注册用户（有钱包）”的红包；绑定新钱包及 rcredit 兑换仍需有效 Helper。';
            summary.style.whiteSpace = 'normal';
            form.style.display = 'none';
        } else if (!isCurrentUserHelper()) {
            summary.innerText = '注册用户（无钱包）：暂不能领取红包。成为有效 Helper 后才能绑定收款钱包。';
            form.style.display = 'none';
        } else {
            summary.innerText = '有效 Helper 可绑定收款钱包，用于红包及 rcredit 兑换收款。所有红包领取都必须先绑定钱包。';
            summary.style.whiteSpace = 'normal';
            form.style.display = 'flex';
        }
    }

    async function bindMerchantCredential() {
        const clientIdInput = document.getElementById('merchant-client-id-input');
        const clientSecretInput = document.getElementById('merchant-client-secret-input');
        const button = document.getElementById('merchant-bind-btn');
        const clientId = String(clientIdInput && clientIdInput.value || '').trim();
        const clientSecret = String(clientSecretInput && clientSecretInput.value || '').trim();
        if (!clientId || !clientSecret) return alert('请输入 Client ID 和 Client Secret。');
        if (!window.confirm('绑定后不能自行修改，Helper 到期不会自动解绑。确认使用这个 Linux.do 应用接收红包及 rcredit 兑换 LDC？')) return;
        button.disabled = true;
        const result = await callAPI('POST', '/wallet/merchant-credential', { clientId, clientSecret });
        button.disabled = false;
        if (!result || isApiErrorPayload(result)) {
            return alert(getPayloadErrorText(result, 'invalid_merchant_credential'));
        }
        if (clientSecretInput) clientSecretInput.value = '';
        currentMerchantCredential = result.credential || { bound: false };
        updateMerchantCredentialControls();
        alert('Linux.do 收款应用已绑定。');
        void refreshRedPackets({ openIfAvailable: true });
    }

    function selectTopupBonusTier(config, amountLdc) {
        const amount = Number(amountLdc || 0);
        const tiers = Array.isArray(config && config.bonusTiers) ? config.bonusTiers : [];
        return tiers
            .filter((tier) => amount >= Number(tier && tier.minAmountLdc || Infinity))
            .sort((left, right) => Number(right.minAmountLdc || 0) - Number(left.minAmountLdc || 0))[0] || null;
    }

    function estimateTopupCredits(config, amountLdc) {
        const amount = Number(amountLdc || 0);
        const baseRate = Number(config && (config.baseCreditsPerLdc || config.creditsPerLdc) || 0);
        const feeBps = Number(config && config.feeBps || 0);
        const baseCreditAmount = Math.floor(amount * baseRate * (10000 - feeBps) / 10000);
        const tier = selectTopupBonusTier(config, amount);
        const bonusPercent = Number(tier && tier.bonusPercent || 0);
        const bonusCreditAmount = Math.floor(baseCreditAmount * bonusPercent / 100);
        return {
            baseCreditAmount,
            bonusCreditAmount,
            creditAmount: baseCreditAmount + bonusCreditAmount,
            tier,
        };
    }

    async function startLdcWalletTopup() {
        const config = economyState && economyState.ldcTopup;
        if (!config || !config.enabled) return alert(getErrorText('ldc_topup_disabled'));
        const amountLdc = window.prompt(
            `输入充值到 LDC 钱包的金额（${config.minAmountLdc}-${config.maxAmountLdc} LDC）\n1:1 到账，用于图文库等付费功能，不可提现，也不会变成 credit。\n当前余额：${(currentParticipantState && currentParticipantState.ldcBalance) || (currentUserState && currentUserState.ldcBalance) || '0'} LDC`,
            config.minAmountLdc,
        );
        if (amountLdc === null) return;
        const amount = Number(amountLdc);
        if (!Number.isFinite(amount) || amount <= 0) return alert(getErrorText('invalid_topup_amount'));
        if (!window.confirm(`支付 ${amountLdc} LDC，到账 ${amountLdc} LDC 钱包余额。继续吗？`)) return;
        const result = await callAPI('POST', '/wallet/topups', { amountLdc: String(amountLdc), asset: 'ldc' });
        if (!result || isApiErrorPayload(result)) {
            return alert(getPayloadErrorText(result, 'payment_create_failed'));
        }
        if (!result.paymentUrl) return alert('订单已创建，但支付链接暂不可用，请稍后重试。');
        window.location.href = result.paymentUrl;
    }

    async function startCreditTopup(asset = 'credit') {
        if (asset === 'ldc') return startLdcWalletTopup();
        const config = economyState && economyState.topup;
        if (!config || !config.enabled) return alert(getErrorText('credit_topup_disabled'));
        if (!isCurrentUserHelper() && !(currentParticipantState && currentParticipantState.music_id)) {
            activateHelperTab('help');
            return alert(getErrorText('topup_target_required'));
        }
        const bonusLines = (Array.isArray(config.bonusTiers) ? config.bonusTiers : []).map((tier) => (
            `满 ${tier.minAmountLdc} LDC：赠送 ${tier.bonusPercent}%`
        ));
        const amountLdc = window.prompt(
            `输入充值金额（${config.minAmountLdc}-${config.maxAmountLdc} LDC）\n基础比例：1 LDC = ${config.baseCreditsPerLdc || config.creditsPerLdc} credit${bonusLines.length ? `\n\n阶梯赠送（取最高一档，不叠加）：\n${bonusLines.join('\n')}` : ''}`,
            config.minAmountLdc,
        );
        if (amountLdc === null) return;
        const amount = Number(amountLdc);
        if (!Number.isFinite(amount) || amount <= 0) return alert(getErrorText('invalid_topup_amount'));
        const quote = estimateTopupCredits(config, amount);
        const bonusText = quote.bonusCreditAmount > 0
            ? `（基础 ${quote.baseCreditAmount} + 赠送 ${quote.bonusCreditAmount}，命中满 ${quote.tier.minAmountLdc} LDC 赠 ${quote.tier.bonusPercent}%）`
            : `（基础到账 ${quote.baseCreditAmount}，当前金额未命中赠送档位）`;
        if (!window.confirm(`支付 ${amountLdc} LDC，预计到账 ${quote.creditAmount} credit ${bonusText}。本订单全部到账计入充值余额，可暂停使用。${currentParticipantState && currentParticipantState.topupSpendingPaused ? '当前已暂停，新充值也会保留。' : ''}继续吗？`)) return;
        const result = await callAPI('POST', '/wallet/topups', { amountLdc: String(amountLdc) });
        if (!result || isApiErrorPayload(result)) {
            return alert(getPayloadErrorText(result, 'payment_create_failed'));
        }
        if (!result.paymentUrl) return alert('订单已创建，但支付链接暂不可用，请稍后重试。');
        window.location.href = result.paymentUrl;
    }

    async function startRcreditRedemption() {
        const config = economyState && economyState.redemption;
        if (!config || !config.enabled) return alert(getErrorText('rcredit_redemption_disabled'));
        if (!currentMerchantCredential || !currentMerchantCredential.bound) {
            activateHelperTab('wallet');
            updateMerchantCredentialControls();
            return alert(getErrorText('merchant_credential_required'));
        }
        const rcredits = window.prompt(
            `输入提现数量（最低 ${config.minRcredits} rcredit）\n当前比例：${config.rcreditsPerLdc} rcredit = 1 LDC\n当前可用 rcredit：${Number(currentParticipantState && currentParticipantState.rcredits || 0)}`,
            String(config.minRcredits || ''),
        );
        if (rcredits === null) return;
        const amount = Math.floor(Number(rcredits));
        if (!Number.isSafeInteger(amount) || amount <= 0) return alert(getErrorText('redemption_amount_too_small'));
        const gross = amount / Number(config.rcreditsPerLdc || 1);
        const fee = gross * Number(config.feeBps || 0) / 10000 + Number(config.fixedFeeLdc || 0);
        const net = Math.floor(Math.max(0, gross - fee) * 100) / 100;
        if (!window.confirm(`将冻结 ${amount} rcredit，预计实收 ${net.toFixed(2)} LDC。管理员会创建付款订单并完成支付。\n提现没有日期限制，但提交后 rcredit 会立即冻结，确认提现吗？`)) return;
        const result = await callAPI('POST', '/wallet/redemptions', { rcredits: amount });
        if (!result || isApiErrorPayload(result)) {
            return alert(getPayloadErrorText(result, 'rcredit_redemption_failed'));
        }
        alert(`提现申请已进入管理员付款队列，已冻结 ${result.redemption.rcreditAmount} rcredit，预计收款 ${result.redemption.netAmountLdc} LDC。`);
        await refreshMe();
    }

    function newCreditConversionIdempotencyKey() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
        }
        const bytes = new Uint8Array(16);
        window.crypto.getRandomValues(bytes);
        return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
    }

    async function startCreditConversion() {
        const conversion = creditConversionState;
        if (!conversion || conversion.used || creditConversionBusy) return;
        const maxConvertible = Math.max(0, Number(conversion.maxConvertibleCredits || 0));
        if (!maxConvertible) return alert(getErrorText('credit_conversion_unavailable'));
        const input = window.prompt(
            `输入转换数量（1 credit = 1 rcredit）\n本月上限：${maxConvertible} credit（当前可用 credit 的一半）\n每月只能转换一次，确认后不可撤销。`,
            String(maxConvertible),
        );
        if (input === null) return;
        const amount = Math.floor(Number(input));
        if (!Number.isSafeInteger(amount) || amount <= 0) return alert(getErrorText('invalid_credit_conversion_amount'));
        if (amount > maxConvertible) return alert(getErrorText('credit_conversion_exceeds_half'));
        const confirmText = `将 ${amount} credit 按 1:1 转为 ${amount} rcredit，本月不能再转换。\n转换后会优先消耗互助、赠送、充值余额；已被任务预占的 credit 不会转换。\n确认转换吗？`;
        if (!window.confirm(confirmText)) return;

        creditConversionBusy = true;
        updateWalletControls(currentParticipantState);
        let message = '';
        try {
            const result = await callAPI('POST', '/wallet/credit-conversion', {
                credits: amount,
                idempotencyKey: newCreditConversionIdempotencyKey(),
            });
            if (result && result.ok && result.participant) {
                creditConversionState = result.creditConversion || null;
                updateParticipantInfo(result.participant);
                await refreshMe();
                alert(`已转换 ${result.conversion.creditAmount} credit，rcredit 余额已增加。可在钱包中随时申请提现。`);
                return;
            }
            message = getPayloadErrorText(result, 'credit_conversion_unavailable');
            if (result && result.creditConversion) {
                creditConversionState = result.creditConversion;
                updateWalletControls(currentParticipantState);
            }
        } catch {
            message = '转换结果未确认，请刷新钱包后再操作，避免重复提交。';
        } finally {
            creditConversionBusy = false;
            updateWalletControls(currentParticipantState);
            if (message) alert(message);
        }
    }

    async function refreshReturnedTopup(orderNo) {
        if (!orderNo) return;
        if (!GM_getValue(TOKEN_KEY, '')) {
            cleanLoginParams();
            alert('支付已返回，请登录后查看 credit 到账状态。');
            return;
        }
        let result = null;
        for (let attempt = 0; attempt < 6; attempt += 1) {
            result = await callAPI('GET', `/wallet/topups/${encodeURIComponent(orderNo)}`);
            if (result && result.order && result.order.status !== 'pending') break;
            await wait(2000);
        }
        cleanLoginParams();
        if (result && result.order && result.order.status === 'paid') {
            alert(result.order.targetAsset === 'ldc'
                ? `充值成功，${result.order.amountLdc} LDC 已存入钱包。`
                : `充值成功，${result.order.creditAmount} credit 已到账。`);
            await refreshMe();
        } else if (result && result.order) {
            alert(`充值订单当前状态：${result.order.status}。稍后可重新打开面板刷新。`);
        }
    }

    async function toggleHelper() {
        if (upgradeRequired) return;
        if (!currentUserState) {
            await refreshMe();
            if (!currentUserState) return;
        }
        const mid = document.getElementById('my-music-id').value.trim();
        const mtp = document.getElementById('my-music-type').value;
        const volunteerMode = isVolunteerModeEnabled();
        const bountyMode = !volunteerMode && isBountyModeEnabled();
        if (!volunteerMode && !bountyMode && !mid) return;
        if (!volunteerMode) {
            GM_setValue('myMusicId', mid);
            GM_setValue('myMusicType', mtp);
        }
        if (!canCurrentUserParticipate()) {
            await submitConsumerTarget(mid, mtp);
            return;
        }
        if(isHelperRunning) stopHelper(); else await startHelper(mid, mtp, volunteerMode, bountyMode);
    }

    function stopHelper() {
        const wasVolunteer = !!(activeJoinState && activeJoinState.volunteer);
        const wasBounty = !!(activeJoinState && activeJoinState.bounty);
        if (readPendingPlayJob()) void cancelStoredPendingJob();
        isHelperRunning = false;
        activeJoinState = null;
        forcedBountyMode = null;
        clearPlaybackMonitor();
        resetNoTaskRetryState();
        const toggleButton = document.getElementById('toggle-helper');
        const helperInfo = document.getElementById('helper-info');
        const volunteerCheckbox = document.getElementById('volunteer-mode');
        const bountyCheckbox = document.getElementById('bounty-mode');
        if (volunteerCheckbox) volunteerCheckbox.disabled = false;
        if (bountyCheckbox) bountyCheckbox.disabled = false;
        if (toggleButton) {
            const hasTarget = !!(currentParticipantState && currentParticipantState.music_id);
            toggleButton.innerText = canCurrentUserParticipate()
                ? (isVolunteerModeEnabled()
                    ? '启动公益互助'
                    : isBountyModeEnabled()
                        ? '启动应急悬赏'
                        : (isCurrentUserHelper() ? '启动助力并保存目标' : '全民互助日：启动助力'))
                : (hasTarget ? '更新互助目标' : '保存互助目标');
            toggleButton.style.background = '';
        }
        if (helperInfo) {
            helperInfo.innerText = wasVolunteer
                ? '已停止公益互助；期间完成的任务不会产生 credit 或 rcredit 奖励。'
                : wasBounty
                    ? '已停止应急悬赏；当前进行中的任务不会被重复结算。'
                    : '已停止本机互助播放；已保存的 ID 仍会按剩余额度被其他人互助。';
        }
    }

    async function submitConsumerTarget(mid, mtp) {
        const toggleButton = document.getElementById('toggle-helper');
        const infoEl = document.getElementById('helper-info');
        if (toggleButton) toggleButton.disabled = true;
        if (infoEl) {
            infoEl.style.display = 'block';
            infoEl.innerText = '正在提交互助目标...';
        }
        try {
            const joined = await joinSelf({ mid, mtp, musicMeta: null });
            if (!joined) {
                if (infoEl) infoEl.innerText = '服务器连接失败，未能提交互助目标。';
                return;
            }
            if (!joined.ok) {
                if (infoEl && isApiErrorPayload(joined) && !isServicePauseError(joined.error)) {
                    infoEl.innerText = getPayloadErrorText(joined, 'join_failed');
                }
                return;
            }
            notifyShortTrackPenalty(joined.musicMeta || null);
            if (infoEl) {
                const credits = Number(joined.participant && (joined.participant.spendableCredits ?? joined.participant.credits) || 0);
                infoEl.innerText = `互助目标已保存。当前可被互助额度：${credits}。\n消费用户不会接收助力任务，也不会赚取 credit/rcredit。`;
            }
        } finally {
            if (toggleButton) toggleButton.disabled = false;
            updatePrimaryAction();
        }
    }

    async function startHelper(mid, mtp, volunteerMode = false, bountyMode = false) {
        isHelperRunning = true;
        resetNoTaskRetryState();
        activeJoinState = volunteerMode
            ? { volunteer: true }
            : bountyMode
                ? { bounty: true }
                : { mid, mtp, musicMeta: null };
        const volunteerCheckbox = document.getElementById('volunteer-mode');
        const bountyCheckbox = document.getElementById('bounty-mode');
        if (volunteerCheckbox) volunteerCheckbox.disabled = true;
        if (bountyCheckbox) bountyCheckbox.disabled = true;
        document.getElementById('toggle-helper').innerText = '停止互助';
        document.getElementById('toggle-helper').style.background = '#666';
        document.getElementById('helper-info').style.display = 'block';
        document.getElementById('helper-info').innerText = volunteerMode
            ? '正在加入公益互助队列，本模式不会获得 credit 或 rcredit...'
            : bountyMode
                ? '正在加入应急悬赏队列...'
                : '正在加入互助队列...';

        const joined = await joinSelf(activeJoinState);
        if (!joined) {
            stopHelper();
            document.getElementById('helper-info').innerText = '服务器连接失败，未能加入互助队列';
            return;
        }
        if (!joined.ok) {
            stopHelper();
            if (isApiErrorPayload(joined)) {
                if (!isServicePauseError(joined.error)) {
                    document.getElementById('helper-info').innerText = getPayloadErrorText(joined, 'join_failed');
                }
            } else {
                document.getElementById('helper-info').innerText = '服务器连接失败，未能加入互助队列';
            }
            return;
        }

        if (!volunteerMode && !bountyMode) notifyShortTrackPenalty(activeJoinState && activeJoinState.musicMeta);

        playNext();
    }

    async function joinSelf(state) {
        if (!state) return false;
        if (state.volunteer) {
            const d = await callAPI('POST', '/join', { volunteer: true });
            if (d && d.user) {
                currentUserState = d.user;
                updatePrimaryAction();
            }
            if (d && d.loginUser) {
                document.getElementById('login-status').innerText = `已登录: ${d.loginUser} · ${isCurrentUserHelper() ? 'Helper' : '消费用户'}`;
            }
            if (d && d.participant) updateParticipantInfo(d.participant);
            return d;
        }
        if (state.bounty) {
            const d = await callAPI('POST', '/join', { bounty: true });
            if (d && d.user) {
                currentUserState = d.user;
                updatePrimaryAction();
            }
            if (d && d.loginUser) {
                document.getElementById('login-status').innerText = `已登录: ${d.loginUser} · ${isCurrentUserHelper() ? 'Helper' : '消费用户'}`;
            }
            if (d && d.participant) updateParticipantInfo(d.participant);
            return d;
        }
        if (!state.musicMeta) {
            state.musicMeta = await resolveMusicMeta(state.mid, state.mtp);
        }
        const payload = { musicId: `${state.mtp}:${state.mid}` };
        if (state.musicMeta) payload.musicMeta = state.musicMeta;
        if (state.musicMeta && state.musicMeta.issue) payload.musicIssue = state.musicMeta.issue;
        const d = await callAPI('POST', '/join', payload);
        if (d && d.user) {
            currentUserState = d.user;
            updatePrimaryAction();
        }
        if(d && d.loginUser) {
            document.getElementById('login-status').innerText = `已登录: ${d.loginUser} · ${isCurrentUserHelper() ? 'Helper' : '消费用户'}`;
        }
        if(d && d.participant) updateParticipantInfo(d.participant);
        if (d && d.ok) d.musicMeta = state.musicMeta || null;
        return d;
    }

    async function reportPlayIssue(jobId, sourceMusicId, targetMusicId, reason, observedTitle = '') {
        if (!jobId) return null;
        const result = await callAPI('POST', '/play/report-issue', {
            jobId,
            sourceMusicId,
            targetMusicId,
            reason,
            observedTitle,
        });
        if (result && result.ok) clearPendingPlayJob(jobId);
        return result;
    }

    async function finishCurrentJob(jobId, playedMs, positionMs, durationMs) {
        if (!jobId) return null;
        return callAPI('POST', '/play/finish', { jobId, playedMs, positionMs, durationMs });
    }

    function clearPlaybackMonitor() {
        if (monitorTimer !== null) {
            clearInterval(monitorTimer);
            monitorTimer = null;
        }
        if (activePlaybackCleanup) {
            const cleanup = activePlaybackCleanup;
            activePlaybackCleanup = null;
            try { cleanup(); } catch (e) {}
        }
    }

    function clearNextJobRetryTimer() {
        if (nextJobRetryTimer !== null) {
            clearTimeout(nextJobRetryTimer);
            nextJobRetryTimer = null;
        }
    }

    function resetNoTaskRetryState() {
        clearNextJobRetryTimer();
        consecutiveNoTaskCount = 0;
    }

    function scheduleNoTaskRetry(infoEl, noTaskText) {
        clearNextJobRetryTimer();
        consecutiveNoTaskCount += 1;
        const retryMs = NO_TASK_RETRY_BASE_MS * consecutiveNoTaskCount;
        const retrySeconds = Math.ceil(retryMs / 1000);
        infoEl.innerText = `${noTaskText}\n连续第 ${consecutiveNoTaskCount} 次无任务，${retrySeconds} 秒后重试`;
        nextJobRetryTimer = setTimeout(() => {
            nextJobRetryTimer = null;
            if (isHelperRunning) playNext();
        }, retryMs);
    }

    async function playNext() {
        if (!isHelperRunning) return;
        if (nextRequestInFlight) return;
        clearNextJobRetryTimer();
        clearPlaybackMonitor();
        const infoEl = document.getElementById('helper-info');
        nextRequestInFlight = true;
        let data;
        try {
            const volunteerMode = !!(activeJoinState && activeJoinState.volunteer);
            // Helpers prefer the bounty queue while it is open and fall back to
            // normal paid help the moment the pool closes, so idle help never stops.
            const bountyMode = volunteerMode
                ? false
                : isCurrentUserHelper()
                    ? (forcedBountyMode === null ? helperWantsBountyNow() : forcedBountyMode)
                    : !!(activeJoinState && activeJoinState.bounty);
            data = await callAPI('GET', nextJobPath(volunteerMode, bountyMode));
        } finally {
            nextRequestInFlight = false;
        }
        if (!isHelperRunning) return;
        if(!data) { infoEl.innerText = '服务器连接失败'; return; }
        if (data && typeof data.bountyOpen === 'boolean') {
            if (!capacityState) capacityState = { bounty: { enabled: data.bountyOpen } };
            else if (!capacityState.bounty) capacityState.bounty = { enabled: data.bountyOpen };
            else capacityState.bounty.enabled = data.bountyOpen;
        }
        if (isApiErrorPayload(data)) {
            if (data.participant) updateParticipantInfo(data.participant);
            if (data.error === 'bounty_unavailable'
                || data.error === 'bounty_capacity_full'
                || data.error === 'bounty_account_too_new'
                || data.error === 'bounty_access_denied'
                || data.error === 'capacity_full'
                || data.error === 'capacity_unavailable'
                || data.error === 'user_rate_limited'
                || data.error === 'global_rate_limited'
                || data.error === 'lease_busy'
                || data.error === 'lease_conflict'
                || data.error === 'lease_mode_conflict'
                || data.error === 'lease_completed') {
                const retryAfterSeconds = Math.max(15, Number(data.retryAfterSeconds || 30));
                if (data.capacity) {
                    capacityState = data.capacity;
                    updateVolunteerModeUI();
                }
                if (data.error === 'lease_mode_conflict'
                    && isCurrentUserHelper()
                    && (data.activeJobMode === 'bounty' || data.activeJobMode === 'normal')) {
                    const nextMode = data.activeJobMode === 'bounty';
                    if (forcedBountyMode !== nextMode) {
                        forcedBountyMode = nextMode;
                        infoEl.innerText = '正在恢复进行中的任务…';
                        void playNext();
                        return;
                    }
                }
                if (data.error === 'bounty_unavailable' && isCurrentUserHelper()) {
                    if (capacityState && capacityState.bounty) capacityState.bounty.enabled = false;
                    updateVolunteerModeUI();
                    infoEl.innerText = '应急悬赏暂未开放，已自动切换普通互助，任务不断。';
                    void playNext();
                    return;
                }
                if (data.error === 'bounty_account_too_new') {
                    if (isCurrentUserHelper()) {
                        if (capacityState && capacityState.bounty) capacityState.bounty.enabled = false;
                        updateVolunteerModeUI();
                        infoEl.innerText = '账号注册未满 7 天，暂以普通互助继续。';
                        void playNext();
                        return;
                    }
                    stopHelper();
                    infoEl.innerText = getPayloadErrorText(data, data.error);
                    return;
                }
                if (data.error === 'bounty_access_denied') {
                    stopHelper();
                    infoEl.innerText = getPayloadErrorText(data, data.error);
                    return;
                }
                infoEl.innerText = `${getPayloadErrorText(data, data.error)}\n${retryAfterSeconds} 秒后重试`;
                nextJobRetryTimer = setTimeout(() => {
                    nextJobRetryTimer = null;
                    if (isHelperRunning) playNext();
                }, retryAfterSeconds * 1000);
                return;
            }
            if (isJoinBlockingError(data.error)) {
                stopHelper();
                infoEl.innerText = getPayloadErrorText(data, data.error);
                return;
            }
            if (!isServicePauseError(data.error)) {
                infoEl.innerText = getPayloadErrorText(data, 'next_failed');
            }
            return;
        }
        forcedBountyMode = null;
        if (data.participant) updateParticipantInfo(data.participant);

        if (data.musicId) {
            resetNoTaskRetryState();
            const sourceMusicId = data.sourceMusicId || data.musicId;
            let [type, id] = data.musicId.includes(':') ? data.musicId.split(':') : ['song', data.musicId];
            const jobId = data.jobId;
            const ownerUserId = String(data.owner && data.owner.userId || '');
            storePendingPlayJob(data);
            const creditCost = Number(data.creditCost || 1);
            const volunteerJob = data.volunteer === true;
            const bountyJob = data.bounty === true || Number(data.bountyRcredits || 0) > 0;
            currentJobBountyRcredits = bountyJob ? Number(data.bountyRcredits || 0) : 0;
            const rewardCredit = volunteerJob
                ? 0
                : Number(data.creditReward ?? data.rewardCredit ?? creditCost);
            const bountyRcreditReward = bountyJob ? Number(data.bountyRcredits || 0) : 0;
            const rewardAmount = bountyJob
                ? `${rewardCredit} credit + ${bountyRcreditReward} rcredit`
                : `${rewardCredit} credit`;
            const expectedDurationMs = Number(data.targetDurationMs || 0);
            try { const p = getSafePlayer(); if(p && p.stop) p.stop(); } catch(e) {}
            if (type === 'album') {
                infoEl.innerText = `正在从专辑随机选歌...\n目标: ${data.owner && data.owner.displayName ? data.owner.displayName : '互助用户'}`;
                const randomSongId = await resolveAlbumSongId(id);
                if (!randomSongId) {
                    infoEl.innerText = '专辑歌曲读取失败，稍后重试';
                    setTimeout(playNext, 5000);
                    return;
                }
                type = 'song';
                id = randomSongId;
                infoEl.innerText = `已从专辑中随机选中一首歌\n正在跳转...`;
            } else {
                infoEl.innerText = `正在跳转...\n目标: ${data.owner && data.owner.displayName ? data.owner.displayName : '互助用户'}`;
            }

            const expectedSongId = String(id);
            ensureTargetSong(expectedSongId);
            await wait(600);
            await clearPlayQueueBestEffort(expectedSongId);
            const forcePlayed = await forcePlayTargetSong(expectedSongId, expectedDurationMs);
            if (!forcePlayed || !forcePlayed.ok) {
                const issueReason = forcePlayed && forcePlayed.reason ? forcePlayed.reason : 'play_timeout';
                const issueTitle = forcePlayed && forcePlayed.title ? forcePlayed.title : '';
                const issueText = issueReason === 'page_not_found'
                    ? '目标歌曲页面无效，已上报服务器核查...'
                    : (issueReason === 'page_unplayable'
                        ? '目标歌曲当前不可播放，已上报服务器核查...'
                        : '目标歌曲加载超时，已上报服务器核查...');
                infoEl.innerText = `${issueText}\n目标歌曲: ${expectedSongId}`;
                const report = await reportPlayIssue(jobId, sourceMusicId, `song:${expectedSongId}`, issueReason, issueTitle);
                if (report && report.participant) updateParticipantInfo(report.participant);
                setTimeout(playNext, 1500);
                return;
            }
            let startTime = Date.now(), hasTriggered = false, finished = false;
            let prevCur = 0, prevDur = 0, prevTickAt = 0, localListenedMs = 0, suspiciousJumps = 0;
            let mismatchTicks = 0, lastRetargetAt = 0, retargeting = false;
            let stallRecoveryAttempts = 0, stallRecovering = false;
            let lastPlaybackProgressAt = startTime;
            let monitoredAudio = null, endedAudioDurationMs = 0, mediaEnded = false;
            let monitorTickInFlight = false, rerunMonitorAfterTick = false;

            const clearEndedListener = () => {
                if (monitoredAudio) monitoredAudio.removeEventListener('ended', handleAudioEnded);
                monitoredAudio = null;
            };
            const handleAudioEnded = (event) => {
                const audio = event && event.currentTarget;
                const durationMs = Number(audio && audio.duration || 0) * 1000;
                const playingSongId = getCurrentPlayingSongId();
                if (playingSongId && playingSongId !== expectedSongId) return;
                if (expectedDurationMs > 0 && durationMs > 0
                    && Math.abs(durationMs - expectedDurationMs) > Math.max(12000, expectedDurationMs * 0.12)) {
                    return;
                }
                endedAudioDurationMs = durationMs;
                mediaEnded = true;
                void monitorPlayback();
            };
            const bindEndedListener = () => {
                const audio = getActiveAudioElement();
                if (!audio || audio === monitoredAudio) return;
                clearEndedListener();
                monitoredAudio = audio;
                monitoredAudio.addEventListener('ended', handleAudioEnded);
            };
            const settleCurrentJob = async (playedMs, positionMs, durationMs) => {
                if (finished) return;
                finished = true;
                clearPlaybackMonitor();
                try { const p = getSafePlayer(); if(p && p.stop) p.stop(); } catch(e) {}
                const result = await finishCurrentJob(jobId, playedMs, positionMs, durationMs);
                if (result && result.participant) updateParticipantInfo(result.participant);
                if (result && result.ok && result.status === 'completed' && currentJobBountyRcredits > 0) {
                    const creditEarned = Number(result.reward && result.reward.creditReward || 0);
                    const bountyEarned = Number(result.reward && result.reward.rcreditReward || 0);
                    document.getElementById('helper-info').innerText =
                        `应急悬赏已完成：本次到账 ${creditEarned} credit + ${bountyEarned} rcredit（悬赏额度 ${currentJobBountyRcredits} 已全额发放）。`;
                }
                currentJobBountyRcredits = 0;
                if (result && result.ok && (result.status === 'completed' || result.status === 'already_settled')) {
                    recordCompletedOwnerHelp(result.jobId || jobId, result.ownerUserId || ownerUserId);
                    clearPendingPlayJob(jobId);
                }
                setTimeout(playNext, 2000);
            };
            const monitorPlayback = async () => {
                if (!isHelperRunning || finished || stallRecovering) return;
                if (monitorTickInFlight) {
                    if (mediaEnded) rerunMonitorAfterTick = true;
                    return;
                }
                monitorTickInFlight = true;
                try {
                    bindEndedListener();
                    const { cur, dur, state } = getProgress();
                    const now = Date.now();
                    const elapsed = now - startTime;
                    const currentHashSongId = extractSongId(window.location.hash);
                    const currentPlayingSongId = getCurrentPlayingSongId();
                    const hashMismatch = currentHashSongId && currentHashSongId !== expectedSongId;
                    const playingSongMismatch = currentPlayingSongId && currentPlayingSongId !== expectedSongId;
                    const durationMismatch = expectedDurationMs > 0
                        && dur > 0
                        && Math.abs(dur - expectedDurationMs) > Math.max(12000, expectedDurationMs * 0.12);
                    const playbackRate = getPlaybackRate();
                    const playbackRateInvalid = playbackRate > 1.05;
                    const wallDelta = prevTickAt > 0 ? Math.max(0, now - prevTickAt) : 0;
                    const boundaryDurationMs = endedAudioDurationMs || prevDur || dur || expectedDurationMs;
                    const remainingFromPreviousMs = boundaryDurationMs > 0
                        ? Math.max(0, boundaryDurationMs - prevCur)
                        : 0;
                    const wrappedAfterNaturalEnd = !mediaEnded
                        && prevTickAt > 0
                        && prevDur > 0
                        && prevCur > 0
                        && prevCur - cur > 15000
                        && remainingFromPreviousMs <= wallDelta * 1.5 + 3000;

                    if (mediaEnded || wrappedAfterNaturalEnd) {
                        let boundaryListenedMs = localListenedMs;
                        if (prevTickAt > 0 && !playbackRateInvalid) {
                            boundaryListenedMs += Math.max(0, Math.min(wallDelta, remainingFromPreviousMs));
                        }
                        if (boundaryDurationMs > 0) {
                            boundaryListenedMs = Math.min(boundaryListenedMs, boundaryDurationMs);
                        }
                        const requiredListenMs = Number(data.requiredListenMs
                            || Math.max(20000, Math.floor(boundaryDurationMs * 0.75)));
                        if (boundaryListenedMs >= requiredListenMs
                            && suspiciousJumps <= 1
                            && !playbackRateInvalid) {
                            await settleCurrentJob(
                                boundaryListenedMs,
                                boundaryDurationMs,
                                boundaryDurationMs,
                            );
                            return;
                        }
                    }

                    if (hashMismatch || playingSongMismatch || (elapsed > 8000 && durationMismatch)) {
                        mismatchTicks += 1;
                        infoEl.innerText = `当前加载歌曲与任务不一致，正在重新跳转...\n目标歌曲: ${expectedSongId}\n预期时长: ${expectedDurationMs > 0 ? formatTime(expectedDurationMs) : '未知'}`;
                        if (!retargeting && now - lastRetargetAt > 4000) {
                            lastRetargetAt = now;
                            retargeting = true;
                            try { const p = getSafePlayer(); if(p && p.stop) p.stop(); } catch(e) {}
                            const corrected = await forcePlayTargetSong(expectedSongId, expectedDurationMs);
                            retargeting = false;
                            if ((!corrected || !corrected.ok) && mismatchTicks >= 6) {
                                if (corrected && (corrected.reason === 'page_unplayable' || corrected.reason === 'page_not_found')) {
                                    const correctedText = corrected.reason === 'page_not_found'
                                        ? '目标歌曲页面无效，已上报服务器核查...'
                                        : '目标歌曲当前不可播放，已上报服务器核查...';
                                    infoEl.innerText = `${correctedText}\n目标歌曲: ${expectedSongId}`;
                                    const report = await reportPlayIssue(jobId, sourceMusicId, `song:${expectedSongId}`, corrected.reason, corrected.title || '');
                                    if (report && report.participant) updateParticipantInfo(report.participant);
                                }
                                finished = true;
                                clearPlaybackMonitor();
                                setTimeout(playNext, 3000);
                                return;
                            }
                        }
                        if (mismatchTicks >= 12) {
                            finished = true;
                            clearPlaybackMonitor();
                            setTimeout(playNext, 3000);
                        }
                        prevCur = 0;
                        prevDur = 0;
                        prevTickAt = 0;
                        return;
                    }

                mismatchTicks = 0;

                const listenCeilingMs = Math.max(expectedDurationMs || 0, dur || 0);

                if (cur > prevCur + 100) {
                    lastPlaybackProgressAt = now;
                    stallRecoveryAttempts = 0;
                }

                if (elapsed >= PLAYBACK_STALL_REPORT_MS && now - lastPlaybackProgressAt >= PLAYBACK_STALL_REPORT_MS) {
                    if (stallRecoveryAttempts < 1) {
                        stallRecoveryAttempts += 1;
                        stallRecovering = true;
                        infoEl.innerText = `检测到播放进度暂时未更新，正在重新同步播放器...\n目标歌曲: ${expectedSongId}`;
                        const recovered = await forcePlayTargetSong(expectedSongId, expectedDurationMs);
                        stallRecovering = false;
                        if (recovered && recovered.ok) {
                            const recoveredProgress = getProgress();
                            prevCur = Number(recoveredProgress.cur || 0);
                            prevDur = Number(recoveredProgress.dur || 0);
                            prevTickAt = Date.now();
                            lastPlaybackProgressAt = prevTickAt;
                            return;
                        }
                    }
                    finished = true;
                    clearPlaybackMonitor();
                    try { const p = getSafePlayer(); if(p && p.stop) p.stop(); } catch(e) {}
                    infoEl.innerText = `播放进度持续 60 秒未变化，恢复失败，已上报服务器核查...\n目标歌曲: ${expectedSongId}`;
                    const report = await reportPlayIssue(
                        jobId,
                        sourceMusicId,
                        `song:${expectedSongId}`,
                        'playback_stalled',
                        detectTargetPageIssue(expectedSongId)?.title || '',
                    );
                    if (report && report.participant) updateParticipantInfo(report.participant);
                    setTimeout(playNext, 3000);
                    return;
                }

                if (prevTickAt > 0) {
                    const wallDelta = Math.max(0, now - prevTickAt);
                    const allowedProgress = wallDelta * 1.5 + 3000;
                    if (cur >= prevCur) {
                        const progressDelta = cur - prevCur;
                        if (progressDelta > allowedProgress) {
                            suspiciousJumps += 1;
                        } else if (progressDelta > 0 && !playbackRateInvalid) {
                            const validListenDelta = Math.max(0, Math.min(wallDelta, progressDelta));
                            localListenedMs += validListenDelta;
                        }
                    } else if (prevCur - cur > 15000) {
                        suspiciousJumps += 1;
                    }
                }

                if (listenCeilingMs > 0) {
                    localListenedMs = Math.min(localListenedMs, listenCeilingMs);
                }

                if (!hasTriggered && elapsed > 5000 && state !== 'play') hasTriggered = triggerIframePlay();
                if (dur > 0) {
                    document.getElementById('manual-btn').style.display = 'none';
                    const requiredListenMs = Number(data.requiredListenMs || Math.max(20000, Math.floor(dur * 0.75)));
                    const isAlbumSource = String(sourceMusicId).startsWith('album:');
                    const speedWarning = playbackRateInvalid ? '\n检测到倍速播放，请恢复 1x 后继续' : '';
                    const displayDurationMs = expectedDurationMs > 0 ? expectedDurationMs : dur;
                    const displayListenedMs = displayDurationMs > 0 ? Math.min(localListenedMs, displayDurationMs) : localListenedMs;
                    infoEl.innerText = `正在互助 [${isAlbumSource ? '专辑随机单曲' : '单曲'}]${volunteerJob ? ' · 公益' : bountyJob ? ' · 应急悬赏' : ''}\n歌曲时长: ${formatTime(displayDurationMs)}\n当前进度: ${formatTime(cur)}\n有效播放: ${formatTime(displayListenedMs)} / ${formatTime(requiredListenMs)}\n${volunteerJob ? '公益模式：本次不获得 credit 或 rcredit' : bountyJob ? `本次悬赏可得: ${rewardAmount}（悬赏部分按任务冻结）` : `本次完成可得: ${rewardAmount}`}${speedWarning}`;

                    const enoughSongListen = displayListenedMs >= requiredListenMs;
                    const songFinished = (cur >= dur - 2000 || (state === 'stop' && cur > 0))
                        && enoughSongListen
                        && suspiciousJumps <= 1
                        && !playbackRateInvalid;
                    if (songFinished) {
                        await settleCurrentJob(displayListenedMs, cur, dur);
                    }
                } else {
                    infoEl.innerText = `正在努力加载...`;
                    if (elapsed > 20000) document.getElementById('manual-btn').style.display = 'block';
                }
                    prevCur = cur;
                    prevDur = dur;
                    prevTickAt = now;
                } finally {
                    monitorTickInFlight = false;
                    if (rerunMonitorAfterTick && isHelperRunning && !finished) {
                        rerunMonitorAfterTick = false;
                        setTimeout(() => { void monitorPlayback(); }, 0);
                    }
                }
            };
            activePlaybackCleanup = clearEndedListener;
            bindEndedListener();
            monitorTimer = setInterval(monitorPlayback, 1000);
        } else {
            const noTaskText = data.message || getErrorText(data.reason || 'targets_temporarily_unavailable') || '暂无可互助目标';
            scheduleNoTaskRetry(infoEl, noTaskText);
        }
    }

    function cleanLoginParams() {
        const url = new URL(window.location.href);
        url.searchParams.delete('music_helper_ticket');
        url.searchParams.delete('music_helper_error');
        url.searchParams.delete('music_helper_topup_order');
        url.searchParams.delete('music_helper_purchase_order');
        url.searchParams.delete('music_helper_shop');
        window.history.replaceState(null, '', url.pathname + (url.search ? url.search : '') + url.hash);
    }

    setTimeout(async () => {
        initUI();
        void cancelStoredPendingJob();
        window.addEventListener('storage', (event) => {
            if (event.key !== TAB_LOCK_KEY) return;
            const lock = readTabLock();
            if (lock && lock.id !== TAB_INSTANCE_ID && GM_getValue(TOKEN_KEY, '')) {
                releaseTabLock();
                handleTabConflict();
            }
        });
        window.addEventListener('beforeunload', () => releaseTabLock());
        window.addEventListener('pagehide', (event) => {
            stopRedPacketNotifications();
            releaseTabLock();
            if (!event.persisted) sendPendingJobCancellationBeacon();
        });
        window.addEventListener('pageshow', resumeRedPacketNotifications);
        window.addEventListener('online', resumeRedPacketNotifications);
        window.addEventListener('offline', stopRedPacketNotifications);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') resumeRedPacketNotifications();
        });
        GM_addValueChangeListener(TOKEN_KEY, (_name, _previous, value, remote) => {
            if (!remote) return;
            stopRedPacketNotifications();
            closeRedPacketPopup();
            redPacketNotificationUserId = '';
            redPacketCheckedUserId = '';
            document.getElementById('red-packets-open').hidden = true;
            const receipts = document.getElementById('helper-payment-notifications');
            if (receipts) receipts.hidden = true;
            if (value) void refreshMe();
        });
        const params = new URLSearchParams(window.location.search);
        const ticket = params.get('music_helper_ticket');
        const loginError = params.get('music_helper_error');
        const topupOrder = params.get('music_helper_topup_order');
        const helperOrder = params.get('music_helper_purchase_order');
        const openShop = params.get('music_helper_shop') === '1';
        if (ticket) {
            GM_setValue(ERROR_KEY, '');
            const claimResult = await claimTicket(ticket);
            cleanLoginParams();
            if (claimResult && claimResult.ok) {
                const authSection = document.getElementById('auth-section');
                const helperForm = document.getElementById('helper-form');
                const logoutLink = document.getElementById('logout-link');
                if (authSection) authSection.style.display = 'none';
                if (helperForm) helperForm.style.display = 'block';
                if (logoutLink) logoutLink.style.display = 'block';
                await refreshMe();
            } else {
                handleClaimFailure(claimResult);
            }
        } else if (loginError) {
            GM_setValue(ERROR_KEY, loginError);
            cleanLoginParams();
            handleAccessError(loginError);
        } else if (topupOrder) {
            await refreshReturnedTopup(topupOrder);
        } else if (helperOrder) {
            if (GM_getValue(TOKEN_KEY, '')) {
                await queryHelperPurchase(helperOrder, true);
                cleanLoginParams();
            } else {
                alert('支付已返回。请先登录，再从账户面板查看购买记录。');
                cleanLoginParams();
            }
        }
        if (openShop) {
            if (GM_getValue(TOKEN_KEY, '')) await startHelperRegistration();
            else activateHelperTab('account');
            cleanLoginParams();
        }
    }, 1500);
})();
