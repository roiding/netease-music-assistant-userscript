// ==UserScript==
// @name         网易云音乐互助播放脚本
// @namespace    http://tampermonkey.net/
// @version      4.11.7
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
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_addStyle
// @grant        unsafeWindow
// @connect      roiding.dpdns.org
// @connect      netease.ran-ding.gq
// ==/UserScript==

(function() {
    'use strict';
    if (window.self !== window.top) return;

    const SERVICE_ORIGINS = ['https://roiding.dpdns.org', 'https://netease.ran-ding.gq'];
    const CURRENT_VERSION = '4.11.7';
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

    function activateHelperTab(tabName, persist = true) {
        const nextTab = ['help', 'wallet', 'account'].includes(tabName) ? tabName : 'help';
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

                        <section class="helper-tab-panel" data-helper-panel="wallet" role="tabpanel">
                            <div class="helper-section-heading"><strong>我的钱包</strong><span>LDC 与互助额度</span></div>
                            <div id="wallet-actions" style="display:none;">
                                <div id="wallet-summary" class="helper-balance-grid"></div>
                                <div id="wallet-credit-controls" class="helper-credit-controls" hidden>
                                    <button id="credit-spending-toggle" class="helper-btn helper-btn-ghost" type="button" aria-pressed="false">暂停使用充值余额</button>
                                    <p id="credit-spending-hint" class="helper-card-copy" role="status" aria-live="polite"></p>
                                </div>
                                <div class="helper-action-grid">
                                    <button id="credit-topup-btn" class="helper-btn helper-btn-blue" type="button" style="display:none;">LDC 充值</button>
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
        document.getElementById('credit-topup-btn').onclick = startCreditTopup;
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
            capacityState = d.capacity || null;
            currentMerchantCredential = d.merchantCredential || { bound: false };
            document.getElementById('red-packets-open').hidden = false;
            updatePrimaryAction();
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
        const redemptionEnabled = !!(economyState && economyState.redemption && economyState.redemption.enabled);
        const conversion = creditConversionState;
        const conversionUsed = !!(conversion && conversion.used);
        const isHelper = isCurrentUserHelper();
        const maxConvertible = conversionUsed ? 0
            : Math.max(0, Number(conversion && conversion.maxConvertibleCredits || 0));
        const canConvert = isHelper && !!conversion && conversion.canConvert !== false && !conversionUsed && maxConvertible > 0;
        const rcredits = Number(participant && participant.rcredits || 0);
        const canRedeem = isHelper && redemptionEnabled && rcredits > 0;
        actions.style.display = (participant || topupEnabled || canRedeem || (conversion && isHelper)) ? 'block' : 'none';
        topupButton.style.display = topupEnabled ? 'block' : 'none';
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

    async function startCreditTopup() {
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
            alert(`充值成功，${result.order.creditAmount} credit 已到账。`);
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
