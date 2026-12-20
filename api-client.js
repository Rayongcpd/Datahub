/**
 * API Client for Google Apps Script
 * ใช้สำหรับ GitHub Pages version
 */

// 🔧 แก้ไข URL นี้เป็น URL ของ Web App ที่ deploy แล้ว
const API_BASE_URL = 'https://script.google.com/macros/s/AKfycbwzR7m5mBxeM8CYnYUFUEHtlOUw3WGyHcfS8ZAMEcX1lMoXWK9bXsu1FuuXWx6d_Tzz0A/exec';

// 🔍 ตรวจสอบว่ากำลังรันอยู่บน Google Apps Script โดยตรงหรือไม่
const isNativeGAS = (function () {
    try {
        const host = window.location.hostname || '';
        if (host.includes('googleusercontent.com') || host.includes('script.google.com')) {
            return true;
        }
        if (window.google && window.google.script && window.google.script.run && typeof window.google.script.run.withSuccessHandler === 'function') {
            return true;
        }
    } catch (e) {}
    return false;
})();

/**
 * Configuration for Auto-Retry and Connection Resilience
 */
const API_RETRY_CONFIG = {
    defaultMaxRetries: 5,         // ทั่วไปลองสูงสุด 5 ครั้ง
    initialLoadMaxRetries: 25,    // โหลดครั้งแรก (getInitialData) ลองสูงสุด 25 ครั้งจนกว่า GAS จะพร้อม
    initialDelayMs: 1500,         // เริ่มต้นหน่วงเวลา 1.5 วินาที
    backoffFactor: 1.4,           // ตัวคูณเวลาหน่วง
    maxDelayMs: 7000,             // หน่วงเวลาสูงสุดไม่เกิน 7 วินาที
    requestTimeoutMs: 30000,      // Timeout ต่อ request ทั่วไป 30 วินาที
    heavyRequestTimeoutMs: 120000 // Timeout สำหรับงานสแกนโฟลเดอร์/ตรวจสอบไฟล์/นำเข้า 120 วินาที
};

// Global resolver for manual immediate retry
let activeManualRetryResolver = null;
window.retryConnectionNow = function () {
    if (typeof activeManualRetryResolver === 'function') {
        const resolver = activeManualRetryResolver;
        activeManualRetryResolver = null;
        resolver();
        return true;
    }
    return false;
};

// รายการ Action สำหรับอ่านข้อมูลที่รองรับ Instant Boot (Stale-While-Revalidate) และโหมดออฟไลน์
const SWR_BOOT_ACTIONS = ['getInitialData', 'getTemplates', 'getStatistics'];
const OFFLINE_READ_ACTIONS = [
    'getInitialData',
    'getTemplates',
    'getStatistics',
    'getKPIData',
    'getCooperativeStats',
    'getCooperativeComparisonData',
    'getTypes',
    'getCooperatives',
    'getGroups',
    'getDocumentRequests',
    'getAllDeleteRequests',
    'getTitleEditRequests',
    'getRecycleBinFiles'
];

// เก็บงาน Background SWR ที่กำลังรันอยู่เพื่อป้องกันการยิงซ้ำซ้อน
const activeSwrInflight = new Map();

/**
 * ฟังก์ชันภายในสำหรับส่ง Request ไปยัง Google Apps Script พร้อมระบบ Auto-Retry
 */
async function performNetworkAPI(action, params = {}, options = {}) {
    const isSilent = !!options.silent;
    const isCriticalBootstrap = (action === 'getInitialData') && !isSilent;
    const maxRetries = isSilent
        ? 3
        : (isCriticalBootstrap ? API_RETRY_CONFIG.initialLoadMaxRetries : API_RETRY_CONFIG.defaultMaxRetries);
    const HEAVY_ACTIONS = ['checkImportDuplicates', 'importFromDriveBatch', 'processImportFolder', 'uploadFiles'];
    const currentTimeoutMs = HEAVY_ACTIONS.includes(action)
        ? (API_RETRY_CONFIG.heavyRequestTimeoutMs || 120000)
        : API_RETRY_CONFIG.requestTimeoutMs;
    let attempt = 0;
    let lastError = null;

    while (attempt < maxRetries) {
        attempt++;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), currentTimeoutMs);

        try {
            // ป้องกัน Cache และปัญหา redirect 302 ค้างของบราวเซอร์
            const requestUrl = `${API_BASE_URL}${API_BASE_URL.includes('?') ? '&' : '?'}_t=${Date.now()}_${attempt}`;

            const response = await fetch(requestUrl, {
                method: 'POST',
                mode: 'cors',
                credentials: 'omit',
                redirect: 'follow',
                headers: {
                    'Content-Type': 'text/plain;charset=utf-8',
                },
                body: JSON.stringify({
                    action: action,
                    params: params,
                    _attempt: attempt,
                    _timestamp: Date.now()
                }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status} ${response.statusText}`);
            }

            const data = await response.json();

            if (data && typeof data === 'object') {
                if (attempt > 1 && !isSilent) {
                    console.info(`%c[Datahub API] เชื่อมต่อสำเร็จในครั้งที่ ${attempt} (${action})`, 'color: #10b981; font-weight: bold;');
                    window.dispatchEvent(new CustomEvent('datahub:connection-recovered', {
                        detail: { action, attempt }
                    }));
                }
                // บันทึก Snapshot ลง IndexedDB หากเป็นรายการอ่านข้อมูลที่สำเร็จ
                if (data.success && OFFLINE_READ_ACTIONS.includes(action) && window.DatahubStore) {
                    window.DatahubStore.setSnapshot(action, params, data).catch(() => {});
                } else if (
                    data.success &&
                    window.DatahubStore &&
                    !['login', 'previewFile', 'getFileForPrint', 'incrementVisitorCount', 'incrementDownload', 'recordDownloadAndGetFileUrl', 'getImportProgress', 'getAutoBulkImportSettings', 'getAutoBulkImportLogs'].includes(action)
                ) {
                    // หลังการเพิ่ม/แก้ไข/ลบข้อมูลสำเร็จ ให้อัปเดตแคชหลักเบื้องหลังอัตโนมัติ
                    setTimeout(() => {
                        if (typeof window.refreshDatahubNetwork === 'function' && navigator.onLine !== false) {
                            window.refreshDatahubNetwork('getInitialData').catch(() => {});
                            if (action.toLowerCase().includes('template')) {
                                window.refreshDatahubNetwork('getTemplates').catch(() => {});
                            }
                        }
                    }, 800);
                }
                return data;
            } else {
                throw new Error('รูปแบบข้อมูลจากเซิร์ฟเวอร์ไม่ถูกต้อง');
            }

        } catch (error) {
            clearTimeout(timeoutId);
            lastError = error;
            const isAbort = error.name === 'AbortError';
            const errorMsg = isAbort ? 'การเชื่อมต่อหมดเวลา (Timeout)' : (error.message || String(error));

            if (!isSilent) {
                console.warn(`[Datahub API] การเรียก ${action} ครั้งที่ ${attempt}/${maxRetries} ไม่สำเร็จ: ${errorMsg}`);
            }

            // หากออฟไลน์กลางคัน ไม่ต้องวน Retry ต่อ
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                break;
            }

            if (attempt < maxRetries) {
                const calculatedDelay = Math.min(
                    API_RETRY_CONFIG.maxDelayMs,
                    API_RETRY_CONFIG.initialDelayMs * Math.pow(API_RETRY_CONFIG.backoffFactor, attempt - 1)
                );
                const jitter = Math.floor(Math.random() * 400);
                const delayMs = Math.round(calculatedDelay + jitter);

                if (!isSilent) {
                    window.dispatchEvent(new CustomEvent('datahub:connection-retry', {
                        detail: {
                            action: action,
                            attempt: attempt,
                            maxRetries: maxRetries,
                            delayMs: delayMs,
                            isCriticalBootstrap: isCriticalBootstrap,
                            error: errorMsg
                        }
                    }));
                }

                await new Promise((resolve) => {
                    const timer = setTimeout(() => {
                        if (!isSilent) activeManualRetryResolver = null;
                        resolve();
                    }, delayMs);

                    if (!isSilent) {
                        activeManualRetryResolver = () => {
                            clearTimeout(timer);
                            resolve();
                        };
                    }
                });
            }
        }
    }

    if (!isSilent) {
        console.error(`[Datahub API] ล้มเหลวหลังจากพยายาม ${maxRetries} ครั้ง (${action}):`, lastError);
        window.dispatchEvent(new CustomEvent('datahub:connection-failed', {
            detail: {
                action: action,
                attempts: maxRetries,
                error: lastError ? (lastError.message || String(lastError)) : 'Unknown error',
                isCriticalBootstrap: isCriticalBootstrap
            }
        }));
    }

    return {
        success: false,
        message: `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้: ` + (lastError ? lastError.message : 'Unknown')
    };
}

/**
 * Send API request to Google Apps Script with Instant Boot (SWR) & Offline Resilience
 * @param {string} action - Function name to call
 * @param {Object} params - Parameters to pass
 * @param {Object} options - Optional { bypassCache, silent }
 * @returns {Promise<Object>} Response from API
 */
async function callAPI(action, params = {}, options = {}) {
    // 🟢 กรณีรันบน Google Apps Script โดยตรง: เรียกผ่าน google.script.run ตรงๆ (ไม่มี CORS 100%)
    if (isNativeGAS && window.google && window.google.script && window.google.script.run) {
        return new Promise((resolve) => {
            google.script.run
                .withSuccessHandler((result) => resolve(result))
                .withFailureHandler((err) => {
                    console.error(`GAS API Error (${action}):`, err);
                    resolve({
                        success: false,
                        message: 'GAS Error: ' + (err.message || String(err))
                    });
                })
                .routeApiCall(action, params);
        });
    }

    const isReadAction = OFFLINE_READ_ACTIONS.includes(action);
    const isSwrAction = SWR_BOOT_ACTIONS.includes(action);
    const isOffline = (typeof navigator !== 'undefined' && navigator.onLine === false);
    const cachedRecord = (isReadAction && window.DatahubStore && !options.bypassCache)
        ? await window.DatahubStore.getSnapshot(action, params)
        : null;

    // ⚡ 1. โหมดออฟไลน์: คืนค่าจากแคชทันทีสำหรับรายการอ่านข้อมูล หรือแจ้งเตือนทันทีสำหรับรายการแก้ไขข้อมูล
    if (isOffline) {
        if (isReadAction) {
            const fallbackRecord = cachedRecord || (window.DatahubStore ? await window.DatahubStore.getSnapshot(action, params) : null);
            if (fallbackRecord && fallbackRecord.payload) {
                window.dispatchEvent(new CustomEvent('datahub:offline-served', {
                    detail: { action, updatedAt: fallbackRecord.updatedAt }
                }));
                return Object.assign({}, fallbackRecord.payload, {
                    _fromCache: true,
                    _offline: true,
                    _cachedAt: fallbackRecord.updatedAt
                });
            }
            return {
                success: false,
                offline: true,
                message: 'ไม่มีสัญญาณอินเทอร์เน็ต และยังไม่มีข้อมูลแคชในเครื่องสำหรับหน้านี้'
            };
        }
        return {
            success: false,
            offline: true,
            message: 'ขณะนี้อุปกรณ์ออฟไลน์ ไม่สามารถบันทึกหรือส่งข้อมูลไปยังเซิร์ฟเวอร์ได้ กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่'
        };
    }

    // ⚡ 2. Instant Boot (Stale-While-Revalidate): คืนข้อมูลจากแคชทันที (< 50ms) แล้วซิงค์เบื้องหลังเงียบๆ
    if (isSwrAction && cachedRecord && cachedRecord.payload && cachedRecord.payload.success && !options.bypassCache) {
        window.dispatchEvent(new CustomEvent('datahub:instant-boot', {
            detail: { action, updatedAt: cachedRecord.updatedAt }
        }));

        const inflightKey = action + '::' + JSON.stringify(params || {});
        if (!activeSwrInflight.has(inflightKey)) {
            window.dispatchEvent(new CustomEvent('datahub:swr-sync-start', { detail: { action } }));
            const bgPromise = performNetworkAPI(action, params, { silent: true })
                .then((freshData) => {
                    if (freshData && freshData.success) {
                        let changed = true;
                        if (action === 'getInitialData' && window.DatahubStore) {
                            changed = window.DatahubStore.computeInitialDataDigest(cachedRecord.payload) !==
                                      window.DatahubStore.computeInitialDataDigest(freshData);
                        }
                        window.dispatchEvent(new CustomEvent('datahub:swr-updated', {
                            detail: { action, params, data: freshData, changed }
                        }));
                        window.dispatchEvent(new CustomEvent('datahub:swr-sync-end', {
                            detail: { action, ok: true, changed }
                        }));
                    } else {
                        window.dispatchEvent(new CustomEvent('datahub:swr-sync-end', {
                            detail: { action, ok: false }
                        }));
                    }
                })
                .catch(() => {
                    window.dispatchEvent(new CustomEvent('datahub:swr-sync-end', {
                        detail: { action, ok: false }
                    }));
                })
                .finally(() => {
                    activeSwrInflight.delete(inflightKey);
                });
            activeSwrInflight.set(inflightKey, bgPromise);
        }

        return Object.assign({}, cachedRecord.payload, {
            _fromCache: true,
            _cachedAt: cachedRecord.updatedAt
        });
    }

    // ⚡ 3. การเรียกเครือข่ายปกติ พร้อม Fallback ไปยังแคชหากเครือข่ายล้มเหลว
    const networkResult = await performNetworkAPI(action, params, options);
    if (!networkResult.success && isReadAction) {
        const fallback = cachedRecord || (window.DatahubStore ? await window.DatahubStore.getSnapshot(action, params) : null);
        if (fallback && fallback.payload && fallback.payload.success) {
            window.dispatchEvent(new CustomEvent('datahub:offline-served', {
                detail: { action, updatedAt: fallback.updatedAt, networkFallback: true }
            }));
            return Object.assign({}, fallback.payload, {
                _fromCache: true,
                _cachedAt: fallback.updatedAt
            });
        }
    }

    return networkResult;
}

// ฟังก์ชันสำหรับบังคับดึงข้อมูลใหม่จากเซิร์ฟเวอร์โดยตรง (ใช้กับ Pull-to-Refresh และหลังแก้ไขข้อมูล)
window.refreshDatahubNetwork = async function (action = 'getInitialData', params = {}) {
    return await callAPI(action, params, { bypassCache: true, silent: true });
};

// =================================================================
// API WRAPPER FUNCTIONS
// =================================================================

async function apiGetInitialData() {
    return await callAPI('getInitialData');
}

async function apiGetTypes() {
    return await callAPI('getTypes');
}

async function apiGetCooperatives() {
    return await callAPI('getCooperatives');
}

async function apiGetGroups() {
    return await callAPI('getGroups');
}

async function apiGetUsers() {
    return await callAPI('getUsers');
}

async function apiLogin(credentials) {
    return await callAPI('login', { credentials });
}

async function apiUploadFiles(formObject) {
    return await callAPI('uploadFiles', { formObject });
}

async function apiIncrementDownload(fileId) {
    return await callAPI('incrementDownload', { fileId });
}

async function apiDeleteFile(fileId, deletedBy, callerId) {
    return await callAPI('deleteFile', { fileId, deletedBy, callerId });
}

async function apiDeleteMultipleFiles(fileIds, deletedBy, callerId) {
    return await callAPI('deleteMultipleFiles', { fileIds, deletedBy, callerId });
}

async function apiGetRecycleBinFiles() {
    return await callAPI('getRecycleBinFiles');
}

async function apiRestoreFile(recycleId, callerId) {
    return await callAPI('restoreFile', { recycleId, callerId });
}

async function apiPermanentDeleteFile(recycleId, callerId) {
    return await callAPI('permanentDeleteFile', { recycleId, callerId });
}

async function apiPermanentDeleteMultipleFiles(recycleIds, callerId) {
    return await callAPI('permanentDeleteMultipleFiles', { recycleIds, callerId });
}

async function apiEmptyRecycleBin(callerId) {
    return await callAPI('emptyRecycleBin', { callerId });
}

async function apiRequestDeleteFile(fileId, requestedBy, reason) {
    return await callAPI('requestDeleteFile', { fileId, requestedBy, reason });
}

async function apiGetDeleteRequests(userId) {
    return await callAPI('getDeleteRequests', { userId });
}

async function apiGetAllDeleteRequests() {
    return await callAPI('getAllDeleteRequests');
}

async function apiApproveDeleteRequest(requestId, approvedBy) {
    return await callAPI('approveDeleteRequest', { requestId, approvedBy });
}

async function apiRejectDeleteRequest(requestId, rejectedBy) {
    return await callAPI('rejectDeleteRequest', { requestId, rejectedBy });
}

async function apiGetPendingDeleteRequestsByFileIds(fileIds) {
    return await callAPI('getPendingDeleteRequestsByFileIds', { fileIds });
}

async function apiSaveUser(userData, callerId) {
    return await callAPI('saveUser', { userData, callerId });
}

async function apiSaveGroup(groupData, callerId) {
    return await callAPI('saveGroup', { groupData, callerId });
}

async function apiSaveThemeSetting(theme, callerId) {
    return await callAPI('saveThemeSetting', { theme, callerId });
}

async function apiSaveTableMode(mode, callerId) {
    return await callAPI('saveTableMode', { mode, callerId });
}

async function apiSaveTableAppearance(settings, callerId) {
    return await callAPI('saveTableAppearance', { settings, callerId });
}

async function apiGetKPIData() {
    return await callAPI('getKPIData');
}

async function apiGetCooperativeComparisonData() {
    return await callAPI('getCooperativeComparisonData');
}

async function apiGetCooperativeStats() {
    return await callAPI('getCooperativeStats');
}

async function apiGetActivityLogs(filters) {
    return await callAPI('getActivityLogs', { filters });
}

async function apiGetStatistics() {
    return await callAPI('getStatistics');
}

async function apiGetActivitySummary(dateFrom, dateTo) {
    return await callAPI('getActivitySummary', { dateFrom, dateTo });
}

async function apiSubmitSatisfaction(formData) {
    return await callAPI('submitSatisfaction', { formData });
}

async function apiGetSatisfactionForm() {
    return await callAPI('getSatisfactionForm');
}

async function apiIncrementVisitorCount() {
    return await callAPI('incrementVisitorCount');
}

async function runAPI(apiFunc, successHandler, failureHandler = null) {
    try {
        const result = await apiFunc();
        if (successHandler) {
            successHandler(result);
        }
    } catch (error) {
        if (failureHandler) {
            failureHandler(error);
        } else {
            console.error('API Error:', error);
            Swal.fire({
                icon: 'error',
                title: 'เกิดข้อผิดพลาด',
                text: error.message
            });
        }
    }
}

// =================================================================
// SHIM: google.script.run Compatibility Layer (ใช้งานเฉพาะเมื่อรันบน GitHub Pages)
// =================================================================

if (!isNativeGAS) {
    window.google = window.google || {};
    window.google.script = window.google.script || {};

    (function () {
        function createRunnerResult(successHandler = null, failureHandler = null) {
            return new Proxy({}, {
                get(target, prop) {
                    if (prop === 'withSuccessHandler') {
                        return (handler) => createRunnerResult(handler, failureHandler);
                    }

                    if (prop === 'withFailureHandler') {
                        return (handler) => createRunnerResult(successHandler, handler);
                    }

                    return async function (...args) {
                        try {
                            let params = {};
                            const funcName = prop;

                            switch (funcName) {
                                case 'login':
                                    params = { credentials: args[0] };
                                    break;
                                case 'saveUser':
                                    params = { userData: args[0], callerId: args[1] };
                                    break;
                                case 'saveGroup':
                                    params = { groupData: args[0], callerId: args[1] };
                                    break;
                                case 'deleteUser':
                                    params = { UserId: args[0], callerId: args[1] };
                                    break;
                                case 'deleteGroup':
                                    params = { GroupId: args[0], callerId: args[1] };
                                    break;
                                case 'deleteFile':
                                    params = { fileId: args[0], deletedBy: args[1], callerId: args[2] };
                                    break;
                                case 'deleteMultipleFiles':
                                    params = { fileIds: args[0], deletedBy: args[1], callerId: args[2] };
                                    break;
                                case 'permanentDeleteFile':
                                    params = { recycleId: args[0], callerId: args[1] };
                                    break;
                                case 'permanentDeleteMultipleFiles':
                                    params = { recycleIds: args[0], callerId: args[1] };
                                    break;
                                case 'emptyRecycleBin':
                                    params = { callerId: args[0] };
                                    break;
                                case 'restoreFile':
                                    params = { recycleId: args[0], callerId: args[1] };
                                    break;
                                case 'restoreMultipleFiles':
                                    params = { recycleIds: args[0], callerId: args[1] };
                                    break;
                                case 'requestDeleteFile':
                                    params = { fileId: args[0], requestedBy: args[1], reason: args[2] };
                                    break;
                                case 'approveDeleteRequest':
                                    params = { requestId: args[0], approvedBy: args[1] };
                                    break;
                                case 'rejectDeleteRequest':
                                    params = { requestId: args[0], rejectedBy: args[1] };
                                    break;
                                case 'getDeleteRequests':
                                    params = { userId: args[0] };
                                    break;
                                case 'saveThemeSetting':
                                    params = { theme: args[0], callerId: args[1] };
                                    break;
                                case 'saveTableMode':
                                    params = { mode: args[0], callerId: args[1] };
                                    break;
                                case 'saveTableAppearance':
                                    params = { settings: args[0], callerId: args[1] };
                                    break;
                                case 'recordDownloadAndGetFileUrl':
                                    params = { fileId: args[0], driveFileId: args[1], score: args[2] };
                                    break;
                                case 'previewFile':
                                    params = { driveFileId: args[0] };
                                    break;
                                case 'getFileForPrint':
                                    params = { driveFileId: args[0] };
                                    break;
                                case 'incrementDownload':
                                    params = { fileId: args[0] };
                                    break;
                                case 'uploadFiles':
                                    params = { formObject: args[0] };
                                    break;
                                case 'processImportFolder':
                                    params = { importData: args[0] };
                                    break;
                                case 'importFromDriveBatch':
                                    params = {
                                        groupId: args[0],
                                        mainFolderId: args[1],
                                        userId: args[2],
                                        coopId: args[3],
                                        importSessionId: args[4],
                                        startIndex: args[5],
                                        importMode: args[6],
                                        skipFileNames: args[7],
                                        replaceFiles: args[8]
                                    };
                                    break;
                                case 'getImportProgress':
                                    params = { importSessionId: args[0] };
                                    break;
                                case 'cancelImport':
                                    params = {};
                                    break;
                                case 'checkImportDuplicates':
                                    params = { mainFolderId: args[0], coopId: args[1] };
                                    break;
                                case 'getFileTypesByCooperative':
                                    params = { coopId: args[0] };
                                    break;
                                case 'setCooperativeTypeNA':
                                    params = {
                                        coopId: args[0],
                                        typeId: args[1],
                                        isNA: args[2],
                                        note: args[3],
                                        callerId: args[4]
                                    };
                                    break;
                                case 'saveCoopDriveLink':
                                    params = { coopName: args[0], folderUrl: args[1] };
                                    break;
                                case 'cleanDuplicateFiles':
                                    params = {};
                                    break;
                                // ✅ Document Requests (ขอรับบริการข้อมูล)
                                case 'getDocumentRequests':
                                    params = { userId: args[0] };
                                    break;
                                case 'createDocumentRequest':
                                    params = { requestData: args[0], userId: args[1] };
                                    break;
                                case 'getRequestDetail':
                                    params = { requestId: args[0], userId: args[1] };
                                    break;
                                case 'replyToRequest':
                                    params = { requestId: args[0], message: args[1], linkedFileId: args[2], userId: args[3] };
                                    break;
                                case 'updateRequestStatus':
                                    params = { requestId: args[0], status: args[1], linkedFileId: args[2], userId: args[3] };
                                    break;
                                case 'deleteDocumentRequest':
                                    params = { requestId: args[0], userId: args[1] };
                                    break;
                                case 'getFilesForReference':
                                    params = { userId: args[0] };
                                    break;
                                case 'saveTemplate':
                                    params = { templateData: args[0], callerId: args[1] };
                                    break;
                                case 'deleteTemplate':
                                    params = { templateId: args[0], callerId: args[1] };
                                    break;
                                case 'downloadTemplate':
                                    params = { driveFileId: args[0] };
                                    break;
                                case 'importCpdTemplate':
                                    params = { cpdData: args[0], callerId: args[1] };
                                    break;
                                case 'getPendingDeleteRequestsByFileIds':
                                    params = { fileIds: args[0] };
                                    break;
                                // ✅ Title Edit Requests (ระบบเสนอแก้ไขชื่อเรื่อง)
                                case 'requestTitleEdit':
                                    params = {
                                        fileId: args[0],
                                        oldTitle: args[1],
                                        newTitle: args[2],
                                        oldSubTitle: args[3],
                                        newSubTitle: args[4],
                                        userId: args[5],
                                        requesterName: args[6],
                                        reason: args[7],
                                        oldHoldType: args[8],
                                        newHoldType: args[9],
                                        oldHoldDate: args[10],
                                        newHoldDate: args[11]
                                    };
                                    break;
                                case 'getTitleEditRequests':
                                    params = {};
                                    break;
                                case 'approveTitleEditRequest':
                                    params = { requestId: args[0], approverId: args[1] };
                                    break;
                                case 'rejectTitleEditRequest':
                                    params = { requestId: args[0], approverId: args[1] };
                                    break;
                                case 'approveTitleEditRequestsBatch':
                                    params = { requestIds: args[0], approverId: args[1] };
                                    break;
                                case 'rejectTitleEditRequestsBatch':
                                    params = { requestIds: args[0], approverId: args[1] };
                                    break;
                                case 'getActivitySummary':
                                    params = { dateFrom: args[0], dateTo: args[1] };
                                    break;
                                case 'getActivityLogs':
                                    params = { filters: args[0] };
                                    break;
                                case 'getAutoBulkImportSettings':
                                    params = { callerId: args[0] };
                                    break;
                                case 'saveAutoBulkImportSettings':
                                    params = { settings: args[0], callerId: args[1] };
                                    break;
                                case 'triggerAutoBulkImportNow':
                                    params = { callerId: args[0] };
                                    break;
                                case 'cancelAutoBulkImport':
                                    params = { callerId: args[0] };
                                    break;
                                case 'getAutoBulkImportLogs':
                                    params = { callerId: args[0], limit: args[1] };
                                    break;
                                default:
                                    if (args.length > 0) {
                                        params = { args };
                                    }
                            }

                            // Security: Removed console.log to prevent exposing sensitive data
                            const result = await callAPI(funcName, params);

                            if (successHandler) {
                                successHandler(result);
                            }
                        } catch (error) {
                            console.error(`[API SHIM] Error in ${prop}:`, error);
                            if (failureHandler) {
                                failureHandler(error);
                            }
                        }
                    };
                }
            });
        }

        window.google.script.run = createRunnerResult();

        // API Client shim loaded
    })();
}
