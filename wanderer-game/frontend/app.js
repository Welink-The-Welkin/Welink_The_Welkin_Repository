// 本文件由 codex 辅助生成（外围模块）
const root = document.querySelector("#app");
const toast = document.querySelector("#toast");
const CHARACTER_NAME = "「浮浪倾客」";
const PAUSED_CHAT_COPY = "「浮浪倾客」的话戛然而止，略表腻烦的眼神随清风飘来，示意你接上这场被打断的对话。";
const STORY_REPLY_PLACEHOLDER_MS = 1000;
const VOICE_STATUS_TIMEOUT_MS = 15000;
const VOICE_SYNTHESIS_TIMEOUT_MAX_MS = 240000;
const HOSTED_VOICE_MAX_TEXT = 500;
const VOICE_UNLOCK_WAV = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";
let modelSettingsChannel = null;
try {
  if (typeof BroadcastChannel === "function") modelSettingsChannel = new BroadcastChannel("wanderer-model-settings");
} catch {
  modelSettingsChannel = null;
}

// 背景图片路径映射
const BACKGROUND_IMAGES = {
  home: "/api/background/home",
  stories: "/api/background/stories",
  chat: "/api/background/chat",
  intro: "/api/background/intro",
  game: "/api/background/game"
};

function backgroundUrl(routeKey) {
  const basePath = BACKGROUND_IMAGES[routeKey] || BACKGROUND_IMAGES.home;
  if (routeKey === "chat") {
    const cacheBuster = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return `${basePath}?v=${encodeURIComponent(cacheBuster)}`;
  }
  return basePath;
}

// 应用背景图片
function applyBackground(route) {
  const body = document.body;
  if (!body) return;
  const routeKey = route.replace(/^#\/?/, '').split('/')[0] || 'home';
  const bgPath = backgroundUrl(routeKey);

  // 为 body 添加背景样式
  body.style.backgroundImage = `url("${bgPath}")`;
  body.style.backgroundSize = 'cover';
  body.style.backgroundPosition = 'center';
  body.style.backgroundAttachment = 'fixed';
  body.style.backgroundRepeat = 'no-repeat';

  // 添加柔和的深色遮罩层（降低不透明度以显示背景图）
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    background: rgba(10, 36, 99, 0.35);
    pointer-events: none;
    z-index: 0;
  `;

  // 移除旧遮罩
  const oldOverlay = document.querySelector('.bg-overlay');
  if (oldOverlay) oldOverlay.remove();

  overlay.className = 'bg-overlay';
  document.body.insertBefore(overlay, document.body.firstChild);

  // 确保 app-shell 有正确的 z-index
  const appShell = document.querySelector('.app-shell');
  if (appShell) {
    appShell.style.position = 'relative';
    appShell.style.zIndex = '1';
  }
}

const storyCatalog = [
  {
    id: "archive-wind",
    chapter: "第一篇",
    title: "旧档案里的风声",
    summary: "从一宗遭人改写的旧档案开始，沿着目击者留下的线索，查明真相并决定由谁承担代价。",
    replayId: "demo_guarded_path",
    mark: "旧",
  },
  {
    id: "archive-truth",
    chapter: "另一种开端",
    title: "直面委托背后的真相",
    summary: "从开场便追问委托隐瞒的部分；踏入同一条调查主线后，后续场景和结局仍由你的选择决定。",
    replayId: "demo_direct_path",
    mark: "问",
  },
];

const sceneLabels = {
  scene_01: "荒野边缘",
  scene_02: "旧址入口",
  scene_03: "风起之前",
  scene_truth: "被改写的真相",
  scene_task: "委托现场",
  scene_evidence: "证据与代价",
  scene_confrontation: "正面冲突",
  scene_return: "归来的风",
};

const sceneDescriptions = {
  scene_01: "风掠过荒野边缘，委托人的话有几处说不通。「浮浪倾客」停下脚步，等你给出一个理由。",
  scene_02: "旧档案的纸页被潮气卷起，几行关键字迹像是后来才被人补上的。",
  scene_truth: "被撕掉的记录露出半截名字。「浮浪倾客」看着那道裂口，神情比风更冷。",
  scene_03: "你沿着风里残留的气息走向旧址，脚下的砂砾掩着无人愿意提起的代价。",
  scene_witness: "目击者把声音压得很低，仿佛多说一个字，就会让某段过去重新醒来。",
  scene_truth_evidence: "被抹去的痕迹终于连成一线，真相开始显出让人无法回避的形状。",
  scene_confront: "委托人站在风口，仍试图用漂亮话填平记录里的缺口。",
  scene_04: "证据已经足够。现在要决定的不是谁说得更好听，而是谁愿意接住后果。",
  scene_05: "真相摆在两人之间，沉默和坦白都不再是没有代价的选择。",
  scene_06: "风从旧址上方掠过，留下来的脚步声和离开的脚步声一样清楚。",
  scene_07: "最后一段路没有旁观者。你要护住谁，也要承认自己准备失去什么。",
  scene_08: "风停在悬崖边，旅途的答案只剩下最后一个动作。",
};

const endingLabels = {
  evidence_keeper: "见证者",
  burden_bearer: "负重者",
  merciful_wanderer: "留风之人",
  solitary_wanderer: "独行者",
};

const endingEpilogues = {
  evidence_keeper: "你把证据留在众人面前。记住真相不是为了让旧事重演，而是让后来的人不必再替谎言付账。",
  burden_bearer: "你选择接过后果。没有谁因此获得赦免，但至少这一次，责任没有被推给沉默的人。",
  merciful_wanderer: "你没有替任何人宣判，也没有把伤害说成过去。留下的善意很轻，却足够让风继续向前。",
  solitary_wanderer: "你独自离开现场。脚步会渐渐远去，做过的决定却仍属于你。",
};

function sceneLabel(sceneId) {
  return sceneLabels[sceneId] || "旅途片段";
}

function endingLabel(endingId) {
  return endingLabels[endingId] || "未命名结局";
}

function endingEpilogue(endingId, playerName) {
  const closing = endingEpilogues[endingId] || "风会继续吹过这里。你带走的不是答案，而是自己愿意承担的部分。";
  return `${playerName}，${closing}`;
}

const appState = {
  playerName: localStorage.getItem("wanderer-player-name") || "",
  sessionId: localStorage.getItem("wanderer-session"),
  session: null,
  ending: null,
  chatSessionId: localStorage.getItem("wanderer-chat-session"),
  chatSession: null,
  pendingChat: null,
  pausedChat: null,
  chatDraft: "",
  chatAbortController: null,
  modelSettings: null,
  modelSettingsRemembered: false,
  modelProviders: [],
  modelProvidersLoading: false,
  modelProvidersLoaded: false,
  modelTestAbortController: null,
  modelOperationAbortController: null,
  modelSettingsTestError: null,
  actionableRetry: null,
  retryWaitTimer: null,
  retryAfterSeconds: null,
  chatCancellation: null,
  chatRequestToken: 0,
  regeneratingChat: false,
  revealChatReply: false,
  chatHistory: readChatHistory(),
  chatTitles: readChatTitles(),
  selectedReplayId: "demo_guarded_path",
  resumePromptRequired: false,
  resumePromptDismissed: false,
  busy: false,
  pendingTurn: null,
  voiceMode: "text",
  voiceModeSelected: false,
  compatibilityVoiceAvailable: false,
  voiceDiagnostics: [],
  voiceAvailable: false,
  voiceConfigured: false,
  remoteVoiceTimeoutMs: 0,
  voiceStatusChecked: false,
  voiceStatusWaiters: [],
  activeVoiceText: null,
  voiceSequence: 0,
  voiceAbortController: null,
  voiceAudio: null,
  voiceSpeech: null,
  voicePlayer: null,
  voiceUnlocked: false,
  preparedVoiceAudios: new Set(),
  voiceStopWaiters: new Set(),
};

const MODEL_SETTINGS_STORAGE_KEY = "wanderer-model-settings-v1";
const MODEL_CLEAR_SIGNAL_KEY = "wanderer-model-settings-clear-v1";
const LEGACY_MODEL_STORAGE_KEYS = ["wanderer-model-settings", "wanderer-model-api-key", "wanderer-api-key"];
const VOICE_SETTINGS_STORAGE_KEY = "wanderer-voice-settings-v1";
const DISMISSED_RESUME_SESSION_KEY = "wanderer-dismissed-resume-session";

function loadVoiceModeSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(VOICE_SETTINGS_STORAGE_KEY) || "null");
    if (saved && ["trained", "compatibility", "text"].includes(saved.mode)) return saved.mode;
  } catch {
    // A malformed optional saved record is treated as absent.
  }
  return "text";
}

function saveVoiceModeSettings() {
  localStorage.setItem(VOICE_SETTINGS_STORAGE_KEY, JSON.stringify({ mode: appState.voiceMode }));
  appState.voiceModeSelected = true;
}

function defaultModelSettings() {
  return { provider: "", endpoint: "", model: "", api_key: "" };
}

function loadModelSettings() {
  const defaults = defaultModelSettings();
  try {
    const saved = JSON.parse(localStorage.getItem(MODEL_SETTINGS_STORAGE_KEY) || "null");
    if (saved && saved.remembered === true
      && typeof saved.endpoint === "string"
      && typeof saved.model === "string"
      && typeof saved.api_key === "string") {
      appState.modelSettingsRemembered = true;
      return {
        provider: typeof saved.provider === "string" ? saved.provider : "",
        endpoint: saved.endpoint,
        model: saved.model,
        api_key: saved.api_key,
      };
    }
  } catch {
    // A malformed optional saved record is treated as absent.
  }
  appState.modelSettingsRemembered = false;
  return defaults;
}

function saveModelSettings(remember = appState.modelSettingsRemembered) {
  appState.modelSettingsRemembered = Boolean(remember);
  if (appState.modelSettingsRemembered) {
    const settings = appState.modelSettings || defaultModelSettings();
    localStorage.setItem(MODEL_SETTINGS_STORAGE_KEY, JSON.stringify({ ...settings, remembered: true }));
  } else {
    localStorage.removeItem(MODEL_SETTINGS_STORAGE_KEY);
  }
}

function modelRequestPayload() {
  const settings = appState.modelSettings || defaultModelSettings();
  if (!settings.endpoint?.trim() || !settings.model?.trim() || !settings.api_key?.trim()) return null;
  return { endpoint: settings.endpoint, model: settings.model, api_key: settings.api_key };
}

function syncModelSettingsFromForm() {
  if (window.location.hash !== "#/settings/model") return;
  const read = (name) => root.querySelector(`[name="${name}"]`)?.value;
  const endpoint = read("endpoint");
  const model = read("model");
  const apiKey = read("api_key");
  if (endpoint === undefined && model === undefined && apiKey === undefined) return;
  appState.modelSettings = {
    ...(appState.modelSettings || defaultModelSettings()),
    endpoint: String(endpoint || ""),
    model: String(model || ""),
    api_key: String(apiKey || ""),
  };
}

function clearModelSettings({ broadcast = true } = {}) {
  appState.modelTestAbortController?.abort();
  appState.modelTestAbortController = null;
  appState.modelOperationAbortController?.abort();
  appState.modelOperationAbortController = null;
  appState.chatRequestToken += 1;
  appState.chatAbortController?.abort();
  appState.chatAbortController = null;
  appState.chatCancellation?.controller?.abort();
  appState.chatDraft = appState.chatDraft || appState.pendingChat?.message || appState.pausedChat?.draft || "";
  appState.pendingChat = null;
  appState.pausedChat = null;
  appState.chatCancellation = null;
  appState.regeneratingChat = false;
  appState.actionableRetry = null;
  if (appState.retryWaitTimer !== null) window.clearTimeout(appState.retryWaitTimer);
  appState.retryWaitTimer = null;
  appState.retryAfterSeconds = null;
  appState.modelSettings = defaultModelSettings();
  appState.modelSettingsRemembered = false;
  appState.modelSettingsTestError = null;
  stopVoice(false);
  appState.busy = false;
  localStorage.removeItem(MODEL_SETTINGS_STORAGE_KEY);
  localStorage.removeItem(MODEL_CLEAR_SIGNAL_KEY);
  for (const key of LEGACY_MODEL_STORAGE_KEYS) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
  sessionStorage.removeItem(MODEL_SETTINGS_STORAGE_KEY);
  sessionStorage.removeItem(MODEL_CLEAR_SIGNAL_KEY);
  if (broadcast) broadcastModelClear();
  if (window.location.hash === "#/settings/model") renderModelSettings();
  else if (window.location.hash === "#/chat") renderChat();
  root.querySelectorAll("button,input").forEach((control) => { control.disabled = false; });
}

function broadcastModelClear() {
  modelSettingsChannel?.postMessage({ type: "clear" });
  try {
    localStorage.setItem(MODEL_CLEAR_SIGNAL_KEY, String(Date.now()));
    localStorage.removeItem(MODEL_CLEAR_SIGNAL_KEY);
  } catch {
    // BroadcastChannel remains available when local storage is restricted.
  }
}

function modelSettingsWereCleared(event) {
  if (event?.key === MODEL_CLEAR_SIGNAL_KEY) {
    clearModelSettings({ broadcast: false });
    return;
  }
  if (event?.key && event.key !== MODEL_SETTINGS_STORAGE_KEY && !LEGACY_MODEL_STORAGE_KEYS.includes(event.key)) return;
  if (event?.key && event.newValue !== null) return;
  clearModelSettings({ broadcast: false });
}

function renderModelSettings() {
  if (window.location.hash !== "#/settings/model") return;
  const settings = appState.modelSettings || defaultModelSettings();
  const presets = appState.modelProviders.map((provider) => `<option value="${escapeHtml(provider.id)}" ${settings.provider === provider.id ? "selected" : ""}>${escapeHtml(provider.label)}</option>`).join("");
  root.innerHTML = `
    <section class="model-settings">
      <a class="back-link" href="#/chat">← 返回自由对话</a>
      <div class="eyebrow">自由对话</div>
      <h1>模型设置</h1>
      <p class="model-settings-copy">设置仅用于自由对话。API Key 会经本站后端发送给你选择的服务商，网站运营者可能接触到它；服务商用量与费用由你自行承担。Key 默认只保存在当前页面内存中，可选择仅在此设备记住。</p>
      <div data-model-settings-error></div>
      <form class="model-settings-form" data-form="model-settings" autocomplete="off">
        <label for="model-provider">服务商预设</label>
        <select id="model-provider" name="provider" data-model-preset><option value="">自定义接口</option>${presets}</select>
        <label for="model-endpoint">接口地址</label>
        <input id="model-endpoint" name="endpoint" autocomplete="off" value="${escapeHtml(settings.endpoint)}" placeholder="https://example.com/v1">
        <label for="model-name">模型 ID</label>
        <input id="model-name" name="model" autocomplete="off" value="${escapeHtml(settings.model)}" placeholder="model-name">
        <label for="model-key">API Key</label>
        <input id="model-key" name="api_key" type="password" autocomplete="off" placeholder="输入 API Key">
        <label class="model-remember"><input name="remember" type="checkbox" ${appState.modelSettingsRemembered ? "checked" : ""}> 在此设备记住设置（包含 Key）</label>
        <div class="model-settings-actions"><button class="primary-btn" type="submit">保存设置</button><button class="primary-btn" type="button" data-action="test-model">测试连接</button><button class="secondary-btn" type="button" data-action="clear-model-settings">清除全部模型设置</button></div>
      </form>
      <div data-error></div>
    </section>`;
  const keyField = root.querySelector('[name="api_key"]');
  if (keyField) keyField.value = settings.api_key;
  if (!appState.modelProvidersLoaded && !appState.modelProvidersLoading) loadModelProviders();
}

function voiceSettingsDiagnosticMarkup() {
  const diagnostics = {
    TTS_NOT_ENABLED: "角色语音未启用，请联系部署者检查 WANDERER_TTS_ENABLED。",
    TTS_API_TOKEN_MISSING: "远程语音凭据未配置，请联系部署者检查 WANDERER_TTS_API_TOKEN。",
    TTS_REFERENCE_AUDIO_MISSING: "参考音频不可用，请联系部署者检查 WANDERER_TTS_REFERENCE_AUDIO。",
    TTS_PROMPT_TEXT_MISSING: "语音提示文本未配置，请联系部署者检查 WANDERER_TTS_PROMPT_TEXT。",
    TTS_ROOT_MISSING: "语音运行环境不完整，请联系部署者检查 GPT_SOVITS_ROOT。",
    TTS_WEIGHTS_MISSING: "语音权重不可用，请联系部署者检查 WANDERER_TTS_GPT_WEIGHTS 和 WANDERER_TTS_SOVITS_WEIGHTS。",
    TTS_API_INVALID: "语音服务地址无效，请联系部署者检查 WANDERER_TTS_API_URL。",
    TTS_API_UNREACHABLE: "语音服务尚未就绪，请联系部署者启动服务并检查 WANDERER_TTS_API_URL。",
  };
  const messages = [...new Set(appState.voiceDiagnostics.map((code) => diagnostics[code]).filter(Boolean))];
  if (!appState.voiceAvailable && appState.voiceStatusChecked && !messages.length) messages.push("角色语音暂不可用，可保存为文字模式或稍后重试。");
  if (!messages.length) return "";
  return `<p class="voice-diagnostic">${messages.map(escapeHtml).join("<br>")}</p>`;
}

function voiceSettingsButton(mode, label) {
  const available = mode === "trained"
    ? appState.voiceAvailable
    : mode === "compatibility"
      ? appState.compatibilityVoiceAvailable && browserSpeechAvailable()
      : true;
  const selected = appState.voiceMode === mode;
  const disabled = !available || appState.busy ? " disabled" : "";
  return `<button class="chat-action voice-setting-btn${selected ? " active" : ""}" type="button" data-action="set-voice-mode" data-voice-mode="${mode}" aria-pressed="${selected}"${disabled}>${label}</button>`;
}

function renderVoiceSettings() {
  if (window.location.hash !== "#/settings/voice") return;
  const retryStatusButton = !appState.voiceAvailable && appState.voiceStatusChecked
    ? '<button class="secondary-btn" type="button" data-action="retry-voice-status">重试语音状态</button>'
    : "";
  root.innerHTML = `
    <section class="model-settings voice-settings">
      <a class="back-link" href="#/chat">← 返回自由对话</a>
      <div class="eyebrow">自由对话</div>
      <h1>语音设置</h1>
      <p class="model-settings-copy">选择自由对话和剧情旅途的朗读方式。训练音色不可用时不会静默改用系统音色；请主动选择兼容音色或仅显示文字。</p>
      <form class="model-settings-form voice-settings-form" data-form="voice-settings" autocomplete="off">
        <label>朗读方式</label>
        <div class="voice-settings-options" role="group" aria-label="朗读方式">
          ${voiceSettingsButton("trained", "角色音色")}
          ${voiceSettingsButton("compatibility", "使用系统兼容音色")}
          ${voiceSettingsButton("text", "仅显示文字")}
        </div>
        ${voiceSettingsDiagnosticMarkup()}
        <div class="model-settings-actions"><button class="primary-btn" type="submit">保存设置</button>${retryStatusButton}</div>
      </form>
    </section>`;
}

async function loadModelProviders() {
  appState.modelProvidersLoading = true;
  try {
    const response = await fetch("/api/model/providers", { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw await responseError(response);
    appState.modelProviders = Array.isArray(body.data) ? body.data
      .filter((item) => item && typeof item.id === "string" && typeof item.label === "string")
      .map((item) => ({ id: item.id, label: item.label, endpoint: String(item.endpoint || ""), default_model: String(item.default_model || "") })) : [];
    renderModelSettings();
  } catch {
    appState.modelProviders = [];
  } finally {
    appState.modelProvidersLoading = false;
    appState.modelProvidersLoaded = true;
    if (window.location.hash === "#/settings/model") renderModelSettings();
  }
}

async function testModelConnection() {
  syncModelSettingsFromForm();
  appState.modelSettingsTestError = null;
  const controller = new AbortController();
  appState.modelTestAbortController?.abort();
  appState.modelTestAbortController = controller;
  setBusy(true);
  try {
    const result = await request("/api/model/test", { method: "POST", body: JSON.stringify(modelRequestPayload()), signal: controller.signal, cache: "no-store" });
    if (appState.modelTestAbortController !== controller) return;
    const node = root.querySelector("[data-model-settings-error]");
    if (node) node.innerHTML = `<p class="model-test-success" role="status">连接成功：${escapeHtml(result.model || appState.modelSettings.model)}</p>`;
  } catch (error) {
    if (controller.signal.aborted || error?.name === "AbortError") return;
    const publicError = error instanceof ApiError
      ? error
      : new ApiError({
        code: "MODEL_TEST_UNREACHABLE",
        message: "无法连接模型测试服务。请检查当前页面网络、HTTPS 站点和后端部署状态后重试。",
      });
    appState.modelSettingsTestError = publicError;
    showActionableError(publicError, () => testModelConnection(), { target: "model" });
  } finally {
    if (appState.modelTestAbortController === controller) {
      appState.modelTestAbortController = null;
      appState.busy = false;
      root.querySelectorAll("button,input").forEach((control) => { control.disabled = false; });
    }
  }
}

appState.modelSettings = loadModelSettings();

function readChatHistory() {
  try {
    const value = JSON.parse(localStorage.getItem("wanderer-chat-history") || "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function readChatTitles() {
  try {
    const value = JSON.parse(localStorage.getItem("wanderer-chat-titles") || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function rememberChatSession(sessionId) {
  if (!sessionId) return;
  appState.chatHistory = [sessionId, ...appState.chatHistory.filter((id) => id !== sessionId)].slice(0, 8);
  localStorage.setItem("wanderer-chat-history", JSON.stringify(appState.chatHistory));
}

function rememberChatTitle(sessionId, title) {
  if (!sessionId || !title || title === "新对话") return;
  if (appState.chatTitles[sessionId] !== title) {
    appState.chatTitles[sessionId] = title.trim().slice(0, 24);
    localStorage.setItem("wanderer-chat-titles", JSON.stringify(appState.chatTitles));
  }
}

function forgetChatSession(sessionId) {
  appState.chatHistory = appState.chatHistory.filter((id) => id !== sessionId);
  delete appState.chatTitles[sessionId];
  localStorage.setItem("wanderer-chat-history", JSON.stringify(appState.chatHistory));
  localStorage.setItem("wanderer-chat-titles", JSON.stringify(appState.chatTitles));
  if (sessionId === appState.chatSessionId) {
    appState.chatSessionId = null;
    appState.chatSession = null;
    appState.pendingChat = null;
    appState.pausedChat = null;
    appState.chatDraft = "";
    appState.chatRequestToken += 1;
    localStorage.removeItem("wanderer-chat-session");
  }
}

function isMissingChatSession(error) {
  return error?.code === "CHAT_SESSION_NOT_FOUND" || error?.status === 404;
}

function createChatStreamId(sessionId, requestSequence) {
  const nonce = Math.floor(Math.random() * 10000000000).toString().padStart(10, "0");
  const sequence = `${Date.now()}${nonce}${String(requestSequence).padStart(10, "0")}`;
  return `${sessionId}-${sequence}`;
}

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const normalizePlayerName = (value) => Array.from(String(value ?? "").trim()).slice(0, 20).join("");

class ApiError extends Error {
  constructor({ code = "REQUEST_FAILED", message = "请求失败，请稍后重试。", details = {}, requestId = "", status = 0 } = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.details = details && typeof details === "object" ? details : {};
    this.requestId = requestId || "";
    this.status = status;
  }
}

function apiErrorFromBody(body, fallback = "请求失败，请稍后重试。") {
  const error = body?.error || {};
  return new ApiError({
    code: error.code || "REQUEST_FAILED",
    message: error.message || fallback,
    details: error.details || {},
    requestId: body?.request_id || "",
  });
}

function safeErrorDetails(error) {
  const details = error?.details || {};
  const lines = [error?.requestId ? `本地请求编号：${error.requestId}` : ""];
  if (details.provider_status) lines.push(`上游状态：HTTP ${details.provider_status}`);
  if (details.provider_code) lines.push(`服务商错误码：${details.provider_code}`);
  if (typeof details.model === "string" && /^[A-Za-z0-9_.:-]{1,128}$/.test(details.model)) lines.push(`模型：${details.model}`);
  if (details.provider_request_id) lines.push(`服务商请求编号：${details.provider_request_id}`);
  // Endpoint paths are useful diagnostics, but query strings and credentials are never shown.
  if (details.endpoint) {
    try {
      const endpoint = String(details.endpoint).replace(/[?#].*$/, "").replace(/^(https?:\/\/)([^/@]+):[^/@]*@/i, "$1");
      if (/^https?:\/\/[^\s]+$/i.test(endpoint)) lines.push(`接口地址：${endpoint}`);
    } catch {
      // Ignore malformed/untrusted endpoint details.
    }
  }
  return lines.filter(Boolean);
}

function redactModelSecret(value) {
  const secret = appState.modelSettings?.api_key;
  return secret ? String(value).split(secret).join("[Key 已隐藏]") : String(value);
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json();
  if (!response.ok) {
    const error = apiErrorFromBody(body);
    error.status = response.status;
    throw error;
  }
  return body.data;
}

async function responseError(response) {
  let body = {};
  try {
    body = await response.json();
  } catch {
    return new ApiError({ message: "请求失败，请稍后重试。" });
  }
  const error = apiErrorFromBody(body);
  error.status = response.status;
  return error;
}

function parseSseFrame(frame) {
  const data = frame
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");
  if (!data || data === "[DONE]") return null;
  return JSON.parse(data);
}

async function* readSseEvents(response) {
  if (!response.body?.getReader) throw new Error("浏览器无法读取流式回复，请刷新后重试。");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let completed = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      let boundary = buffer.match(/\r?\n\r?\n/);
      while (boundary?.index !== undefined) {
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const event = parseSseFrame(frame);
        if (event) yield event;
        boundary = buffer.match(/\r?\n\r?\n/);
      }
      if (done) {
        completed = true;
        break;
      }
    }
    const event = parseSseFrame(buffer);
    if (event) yield event;
  } finally {
    if (!completed) await reader.cancel?.();
    reader.releaseLock?.();
  }
}

async function requestChatReply(path, message, signal, streamId) {
  const response = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "text/event-stream",
      "X-Chat-Stream-ID": streamId,
    },
    body: JSON.stringify({ message, model: modelRequestPayload() }),
    signal,
  });
  if (!response.ok) throw await responseError(response);
  const contentType = response.headers?.get?.("content-type") || "";
  if (!contentType.toLowerCase().includes("text/event-stream")) {
    const body = await response.json();
    return { result: body.data };
  }
  return { events: readSseEvents(response) };
}

function announce(message) {
  toast.textContent = message;
  toast.hidden = false;
  window.setTimeout(() => { toast.hidden = true; }, 2400);
}

function voicePauseMarkup(text = "") {
  if ((!appState.voiceAudio && !appState.voiceSpeech) || !appState.activeVoiceText) return "";
  if (text && appState.activeVoiceText !== text) return "";
  const paused = appState.voiceAudio ? appState.voiceAudio.paused : Boolean(appState.voiceSpeech?.paused);
  return `<button class="chat-action voice-pause-action" type="button" data-action="pause-voice" aria-pressed="${paused}" title="${paused ? "继续朗读" : "暂停朗读"}">${paused ? "继续朗读" : "暂停朗读"}</button>`;
}

function setVoiceMode(mode) {
  if (appState.busy || appState.pendingChat) return;
  if (mode === "trained" && !appState.voiceAvailable) return;
  if (mode === "compatibility" && (!appState.compatibilityVoiceAvailable || !browserSpeechAvailable())) return;
  if (!["trained", "compatibility", "text"].includes(mode)) return;
  stopVoice(false);
  appState.voiceMode = mode;
  appState.voiceModeSelected = true;
  if (mode === "trained") unlockVoiceFromGesture();
  renderVoiceState();
}

function markVoiceUnavailable() {
  appState.voiceAvailable = false;
  if (!appState.voiceModeSelected && appState.voiceMode === "trained") appState.voiceMode = "text";
  appState.voiceDiagnostics = [];
  renderVoiceState();
}

function renderVoiceState() {
  if (appState.pendingChat?.streaming) return;
  if (window.location.hash === "#/chat") renderChat();
  else if (window.location.hash === "#/game" && appState.session) renderRoute();
  else if (window.location.hash === "#/settings/voice") renderVoiceSettings();
}

function stopVoice(shouldRender = true) {
  appState.voiceSequence += 1;
  for (const cancel of appState.voiceStopWaiters) cancel();
  appState.voiceStopWaiters.clear();
  appState.voiceAbortController?.abort();
  appState.voiceAbortController = null;
  if (appState.voiceSpeech) {
    const speech = appState.voiceSpeech;
    appState.voiceSpeech = null;
    speech.synth.cancel?.();
  }
  const audios = new Set(appState.preparedVoiceAudios);
  if (appState.voiceAudio) audios.add(appState.voiceAudio);
  if (appState.voicePlayer?.muted || appState.voicePlayer?.loop) audios.add(appState.voicePlayer);
  for (const audio of audios) disposePreparedVoice(audio);
  appState.voiceAudio = null;
  appState.activeVoiceText = null;
  resolveVoiceStatusWaiters(false);
  if (shouldRender) renderVoiceState();
}

function voicePlayer() {
  if (typeof Audio !== "function") return null;
  if (!appState.voicePlayer) appState.voicePlayer = new Audio();
  return appState.voicePlayer;
}

function browserSpeech() {
  const synth = window.speechSynthesis;
  const Utterance = typeof SpeechSynthesisUtterance === "function"
    ? SpeechSynthesisUtterance
    : window.SpeechSynthesisUtterance;
  if (!synth || typeof synth.speak !== "function" || typeof Utterance !== "function") return null;
  return { synth, Utterance };
}

function browserSpeechAvailable() {
  return Boolean(browserSpeech());
}

function browserUtterance(text, Utterance) {
  const utterance = new Utterance(text);
  utterance.lang = "zh-CN";
  utterance.rate = 0.95;
  utterance.pitch = 1;
  return utterance;
}

function playBrowserVoice(text, { beforePlay = null, shouldRender = true, signal = null } = {}) {
  if (appState.voiceMode !== "compatibility" || !appState.compatibilityVoiceAvailable) return false;
  const speech = browserSpeech();
  if (!speech || !text || signal?.aborted) return false;
  stopVoice(false);
  const sequence = ++appState.voiceSequence;
  const utterance = browserUtterance(text, speech.Utterance);
  const state = { synth: speech.synth, utterance, text, paused: false };
  appState.voiceSpeech = state;
  appState.activeVoiceText = text;
  let startTimeoutId;
  const finish = () => {
    if (appState.voiceSpeech !== state) return;
    window.clearTimeout?.(startTimeoutId);
    appState.voiceSpeech = null;
    appState.activeVoiceText = null;
    if (shouldRender) renderVoiceState();
  };
  utterance.onstart = async () => {
    if (sequence !== appState.voiceSequence || signal?.aborted || appState.voiceSpeech !== state) {
      speech.synth.cancel?.();
      return;
    }
    if (typeof beforePlay === "function") await beforePlay();
    if (sequence !== appState.voiceSequence || signal?.aborted || appState.voiceSpeech !== state) return;
    if (shouldRender) renderVoiceState();
  };
  utterance.onend = finish;
  utterance.onerror = finish;
  startTimeoutId = window.setTimeout(() => {
    finish();
    speech.synth.cancel?.();
  }, voiceSynthesisTimeout(text));
  signal?.addEventListener?.("abort", () => {
    if (appState.voiceSpeech === state) stopVoice(false);
  }, { once: true });
  try {
    speech.synth.speak(utterance);
    return true;
  } catch {
    finish();
    return false;
  }
}

function unlockVoiceFromGesture() {
  const audio = voicePlayer();
  if (!audio || appState.voiceUnlocked) return;
  audio.muted = true;
  audio.volume = 0;
  audio.loop = true;
  audio.src = VOICE_UNLOCK_WAV;
  const playback = audio.play();
  if (playback && typeof playback.then === "function") {
    playback.then(() => { appState.voiceUnlocked = true; }).catch(() => {});
  } else {
    appState.voiceUnlocked = true;
  }
}

function resolveVoiceStatusWaiters(available) {
  const waiters = appState.voiceStatusWaiters.splice(0);
  waiters.forEach((resolve) => resolve(available));
}

function waitForVoiceAvailability(timeoutMs = VOICE_STATUS_TIMEOUT_MS) {
  if (appState.voiceMode === "compatibility" || (appState.voiceModeSelected && appState.voiceMode === "text")) return Promise.resolve(false);
  if (appState.voiceAvailable) return Promise.resolve(true);
  if (appState.voiceStatusChecked && !appState.voiceConfigured) return Promise.resolve(false);
  return new Promise((resolve) => {
    let settled = false;
    let waiter;
    let timeoutId;
    const finish = (available) => {
      if (settled) return;
      settled = true;
      appState.voiceStatusWaiters = appState.voiceStatusWaiters.filter((pending) => pending !== waiter);
      window.clearTimeout?.(timeoutId);
      resolve(available);
    };
    waiter = finish;
    appState.voiceStatusWaiters.push(waiter);
    timeoutId = window.setTimeout(() => finish(false), timeoutMs);
  });
}

function voiceSynthesisTimeout(text) {
  const extraTime = Math.max(0, String(text || "").length - 80) * 500;
  const remoteTimeout = appState.voiceMode === "trained" ? appState.remoteVoiceTimeoutMs : 0;
  return Math.min(VOICE_SYNTHESIS_TIMEOUT_MAX_MS, Math.max(VOICE_STATUS_TIMEOUT_MS + extraTime, remoteTimeout));
}

function waitForVoicePlayable(audio, signal, timeoutMs = 0) {
  if (audio.readyState >= 3) return Promise.resolve(true);
  return new Promise((resolve) => {
    let settled = false;
    let timeoutId;
    const finish = (ready) => {
      if (settled) return;
      settled = true;
      window.clearTimeout?.(timeoutId);
      audio.removeEventListener?.("canplay", onReady);
      audio.removeEventListener?.("error", onError);
      signal?.removeEventListener?.("abort", onAbort);
      resolve(ready);
    };
    const onReady = () => finish(true);
    const onError = () => finish(false);
    const onAbort = () => finish(false);
    audio.addEventListener?.("canplay", onReady, { once: true });
    audio.addEventListener?.("error", onError, { once: true });
    signal?.addEventListener?.("abort", onAbort, { once: true });
    if (timeoutMs > 0) timeoutId = window.setTimeout(() => finish(false), timeoutMs);
    if (audio.readyState >= 3) finish(true);
    else if (signal?.aborted) finish(false);
  });
}

function voiceStreamUrl(text) {
  // The previous URL may still have year-long cached audio in this browser.
  return `/api/voice/stream?text=${encodeURIComponent(text)}&v=2`;
}

function hostedVoiceSegments(text) {
  return text.match(new RegExp(`.{1,${HOSTED_VOICE_MAX_TEXT}}`, "gsu")) || [];
}

async function hostedVoiceSource(text, signal) {
  const response = await fetch("/api/voice/synthesize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
    cache: "no-store",
  });
  if (!response.ok) throw new Error("voice synthesis failed");
  return URL.createObjectURL(await response.blob());
}

async function playVoice(text, { automatic = false, waitUntilPlayable = false, beforePlay = null, shouldRender = true, signal = null } = {}) {
  if (!text || (typeof Audio !== "function" && !browserSpeechAvailable())) return false;
  if (appState.voiceMode === "compatibility") return playBrowserVoice(text, { beforePlay, shouldRender, signal });
  if (appState.voiceModeSelected && appState.voiceMode === "text") return false;
  if (appState.activeVoiceText === text && appState.voiceAudio) {
    appState.voiceAudio.currentTime = 0;
    if (typeof beforePlay === "function") await beforePlay();
    await appState.voiceAudio.play();
    return true;
  }
  stopVoice(false);
  const sequence = ++appState.voiceSequence;
  const ready = automatic ? await waitForVoiceAvailability(VOICE_STATUS_TIMEOUT_MS) : appState.voiceAvailable;
  if (sequence !== appState.voiceSequence) return false;
  if (!ready || appState.voiceMode !== "trained" || signal?.aborted) return false;
  if (appState.remoteVoiceTimeoutMs > 0) {
    const segments = hostedVoiceSegments(text);
    if (segments.length > 1) {
      const queue = createStreamingVoiceQueue(signal, () => {}, 1);
      for (const segment of segments) queue.enqueue(segment, text);
      queue.close();
      await queue.done;
      return sequence === appState.voiceSequence && !signal?.aborted && appState.voiceAvailable;
    }
  }
  let audio = null;
  let timeoutId;
  const controller = new AbortController();
  const abortSource = () => controller.abort();
  signal?.addEventListener?.("abort", abortSource, { once: true });
  appState.voiceAbortController = controller;
  const timeout = new Promise((resolve) => {
    timeoutId = window.setTimeout(() => {
      markVoiceUnavailable();
      stopVoice(false);
      window.setTimeout(loadVoiceStatus, 2000);
      resolve(false);
    }, voiceSynthesisTimeout(text));
  });
  try {
    const playback = (async () => {
      if (sequence !== appState.voiceSequence) return false;
      const hosted = appState.remoteVoiceTimeoutMs > 0;
      const source = hosted ? await hostedVoiceSource(text, controller.signal) : voiceStreamUrl(text);
      if (sequence !== appState.voiceSequence || controller.signal.aborted || signal?.aborted) {
        if (hosted) URL.revokeObjectURL(source);
        return false;
      }
      audio = voicePlayer() || new Audio();
      audio.pause();
      audio.src = source;
      audio.muted = false;
      audio.volume = 1;
      audio.loop = false;
      const playable = waitUntilPlayable ? waitForVoicePlayable(audio, signal) : null;
      audio.load?.();
      appState.voiceAudio = audio;
      appState.activeVoiceText = text;
      audio.onended = () => {
        if (sequence === appState.voiceSequence) stopVoice(shouldRender);
      };
      if (playable && !await playable) {
        if (!signal?.aborted) throw new Error("voice audio did not become playable");
        return false;
      }
      if (sequence !== appState.voiceSequence || signal?.aborted) return false;
      if (typeof beforePlay === "function") await beforePlay();
      if (sequence !== appState.voiceSequence || signal?.aborted) return false;
      await audio.play();
      if (sequence !== appState.voiceSequence || audio.paused) return false;
      if (shouldRender) renderVoiceState();
      return true;
    })();
    const started = await Promise.race([playback, timeout]);
    return started;
  } catch (error) {
    if (sequence !== appState.voiceSequence) return false;
    markVoiceUnavailable();
    stopVoice(false);
    if (!automatic) announce("语音服务暂不可用，文字对话仍可继续。");
    window.setTimeout(loadVoiceStatus, 2000);
    renderVoiceState();
    return false;
  } finally {
    window.clearTimeout?.(timeoutId);
    signal?.removeEventListener?.("abort", abortSource);
    if (appState.voiceAbortController === controller) appState.voiceAbortController = null;
  }
}

function disposePreparedVoice(audio) {
  if (!audio) return;
  appState.preparedVoiceAudios.delete(audio);
  if (appState.voiceAudio === audio) {
    appState.voiceAudio = null;
    appState.activeVoiceText = null;
  }
  audio.pause();
  audio.currentTime = 0;
  const source = audio.src;
  audio.src = "";
  audio.load?.();
  if (source?.startsWith("blob:")) URL.revokeObjectURL(source);
}

async function prepareStreamingVoice(text, signal, sequence, availability) {
  if (appState.voiceMode === "compatibility") {
    return appState.compatibilityVoiceAvailable && browserSpeechAvailable() && !signal?.aborted && sequence === appState.voiceSequence
      ? { speech: true, text }
      : null;
  }
  if (appState.voiceModeSelected && appState.voiceMode === "text") return null;
  let available = appState.voiceAvailable;
  if (!available) available = await availability;
  if (!available || appState.voiceMode !== "trained") return null;
  if (signal?.aborted || sequence !== appState.voiceSequence || typeof Audio !== "function") return null;

  const hosted = appState.remoteVoiceTimeoutMs > 0;
  let source = voiceStreamUrl(text);
  if (hosted) {
    try {
      source = await hostedVoiceSource(text, signal);
    } catch {
      if (!signal?.aborted && sequence === appState.voiceSequence) {
        markVoiceUnavailable();
        window.setTimeout(loadVoiceStatus, 2000);
      }
      return null;
    }
    if (signal?.aborted || sequence !== appState.voiceSequence) {
      URL.revokeObjectURL(source);
      return null;
    }
  }
  let audio = voicePlayer();
  if (!audio || appState.preparedVoiceAudios.has(audio) || (appState.voiceAudio === audio && !audio.ended)) {
    audio = new Audio();
  }
  audio.pause();
  audio.preload = "auto";
  audio.src = source;
  audio.muted = false;
  audio.volume = 1;
  audio.loop = false;
  appState.preparedVoiceAudios.add(audio);

  const playable = waitForVoicePlayable(audio, signal);
  audio.load?.();
  const ready = await playable;
  if (!ready || signal?.aborted || sequence !== appState.voiceSequence) {
    disposePreparedVoice(audio);
    if (!ready && !signal?.aborted && sequence === appState.voiceSequence) markVoiceUnavailable();
    return null;
  }
  return { audio, text };
}

function prepareStoryReplyVoice(text) {
  if (!text || (typeof Audio !== "function" && !browserSpeechAvailable())) return null;
  if (appState.voiceModeSelected && appState.voiceMode === "text") return null;
  const controller = new AbortController();
  const sequence = ++appState.voiceSequence;
  appState.voiceAbortController = controller;
  const availability = waitForVoiceAvailability(VOICE_STATUS_TIMEOUT_MS);
  const prepared = prepareStreamingVoice(text, controller.signal, sequence, availability);
  return { controller, signal: controller.signal, sequence, prepared };
}

async function playPreparedStoryReply(preparation) {
  if (!preparation) return false;
  const { controller, signal, sequence } = preparation;
  try {
    if (signal.aborted || sequence !== appState.voiceSequence) return false;
    const prepared = await preparation.prepared;
    if (!prepared || signal.aborted || sequence !== appState.voiceSequence) return false;
    return await playPreparedVoiceAndWait(prepared, signal, sequence);
  } finally {
    if (appState.voiceAbortController === controller) appState.voiceAbortController = null;
  }
}

function prepareStoryReplyVoiceIfOngoing(state, response) {
  if (!state || state.is_finished || response?.is_ending) return null;
  return prepareStoryReplyVoice(response?.reply);
}

function playStoryReplyIfOngoing(state, response) {
  const preparation = prepareStoryReplyVoiceIfOngoing(state, response);
  if (preparation) void playPreparedStoryReply(preparation);
}

async function playPreparedBrowserVoiceAndWait(prepared, signal, sequence, releaseText) {
  if (appState.voiceMode !== "compatibility" || !appState.compatibilityVoiceAvailable) return false;
  const speech = browserSpeech();
  const text = prepared?.text;
  if (!speech || !text || signal?.aborted || sequence !== appState.voiceSequence) return false;

  const utterance = browserUtterance(text, speech.Utterance);
  const state = { synth: speech.synth, utterance, text, paused: false };
  appState.voiceSpeech = state;
  appState.activeVoiceText = text;
  let releasePromise = null;
  let resolveStarted;
  let resolveEnded;
  let settled = false;
  let startFallbackId;
  const started = new Promise((resolve) => { resolveStarted = resolve; });
  const ended = new Promise((resolve) => { resolveEnded = resolve; });
  const release = () => {
    if (!releasePromise) releasePromise = Promise.resolve(typeof releaseText === "function" ? releaseText() : undefined);
    return releasePromise;
  };
  const cleanup = () => {
    signal?.removeEventListener?.("abort", onAbort);
    appState.voiceStopWaiters.delete(onAbort);
    if (appState.voiceSpeech === state) {
      appState.voiceSpeech = null;
      appState.activeVoiceText = null;
      renderVoiceState();
    }
  };
  const finish = (outcome) => {
    if (settled) return;
    settled = true;
    resolveStarted(outcome);
    resolveEnded();
  };
  const onStart = () => {
    if (signal?.aborted || sequence !== appState.voiceSequence || appState.voiceSpeech !== state) {
      finish("cancelled");
      return;
    }
    window.clearTimeout?.(startTimeoutId);
    window.clearTimeout?.(startFallbackId);
    void release();
    renderVoiceState();
    resolveStarted("playing");
  };
  const onEnd = () => finish("ended");
  const onError = () => finish("failed");
  const onAbort = () => {
    finish("cancelled");
    speech.synth.cancel?.();
  };
  utterance.onstart = onStart;
  utterance.onend = onEnd;
  utterance.onerror = onError;
  signal?.addEventListener?.("abort", onAbort, { once: true });
  appState.voiceStopWaiters.add(onAbort);
  const startTimeoutId = window.setTimeout(() => {
    finish("failed");
    speech.synth.cancel?.();
  }, voiceSynthesisTimeout(text));
  try {
    speech.synth.speak(utterance);
    // Some mobile engines speak without dispatching onstart. Text must remain visible.
    void release();
    startFallbackId = window.setTimeout(() => {
      if (!settled) resolveStarted("playing");
    }, 0);
    const outcome = await started;
    if (outcome !== "playing") {
      if (outcome === "failed" && !signal?.aborted && sequence === appState.voiceSequence) await release();
      return false;
    }
    await release();
    await ended;
    return !signal?.aborted && sequence === appState.voiceSequence;
  } catch {
    try { await release(); } catch { /* release is best effort after speech failure */ }
    return false;
  } finally {
    window.clearTimeout?.(startTimeoutId);
    window.clearTimeout?.(startFallbackId);
    cleanup();
  }
}

async function playPreparedVoiceAndWait(prepared, signal, sequence, releaseText) {
  if (prepared?.speech) return playPreparedBrowserVoiceAndWait(prepared, signal, sequence, releaseText);
  const { audio, text } = prepared;
  if (signal?.aborted || sequence !== appState.voiceSequence) {
    disposePreparedVoice(audio);
    return false;
  }

  appState.voiceAudio = audio;
  appState.activeVoiceText = text;
  let releasePromise = null;
  let sawPlaying = false;
  let resolveStart;
  let resolveCancelled;
  let startTimeoutId;
  const started = new Promise((resolve) => { resolveStart = resolve; });
  const cancelled = new Promise((resolve) => { resolveCancelled = resolve; });
  const release = () => {
    if (!releasePromise) releasePromise = Promise.resolve(typeof releaseText === "function" ? releaseText() : undefined);
    return releasePromise;
  };
  const onPlaying = () => {
    if (sawPlaying) return;
    sawPlaying = true;
    release();
    resolveStart("playing");
  };
  const onStartError = () => resolveStart("failed");
  const onCancelled = () => {
    resolveStart("cancelled");
    resolveCancelled();
  };
  let cleanupEnded = () => {};
  const ended = new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      cleanupEnded();
      resolve();
    };
    cleanupEnded = () => {
      audio.removeEventListener?.("ended", finish);
      audio.removeEventListener?.("error", finish);
      signal?.removeEventListener?.("abort", finish);
    };
    audio.addEventListener?.("ended", finish, { once: true });
    audio.addEventListener?.("error", finish, { once: true });
    signal?.addEventListener?.("abort", finish, { once: true });
    if (audio.ended || signal?.aborted) finish();
  });
  audio.addEventListener?.("playing", onPlaying, { once: true });
  audio.addEventListener?.("error", onStartError, { once: true });
  signal?.addEventListener?.("abort", onCancelled, { once: true });
  appState.voiceStopWaiters.add(onCancelled);
  startTimeoutId = window.setTimeout(() => resolveStart("failed"), voiceSynthesisTimeout(text));

  try {
    try {
      const playback = audio.play();
      if (playback && typeof playback.catch === "function") playback.catch(onStartError);
    } catch {
      onStartError();
    }
    const outcome = await started;
    window.clearTimeout?.(startTimeoutId);
    if (outcome !== "playing") {
      if (outcome === "failed" && !signal?.aborted && sequence === appState.voiceSequence) {
        markVoiceUnavailable();
        window.setTimeout(loadVoiceStatus, 2000);
        await release();
      }
      return false;
    }
    await release();
    if (signal?.aborted || sequence !== appState.voiceSequence || audio.paused) return false;
    await Promise.race([ended, cancelled]);
    return !signal?.aborted && sequence === appState.voiceSequence;
  } catch {
    if (!signal?.aborted && sequence === appState.voiceSequence) await release();
    return false;
  } finally {
    window.clearTimeout?.(startTimeoutId);
    audio.removeEventListener?.("playing", onPlaying);
    audio.removeEventListener?.("error", onStartError);
    signal?.removeEventListener?.("abort", onCancelled);
    appState.voiceStopWaiters.delete(onCancelled);
    cleanupEnded();
    disposePreparedVoice(audio);
  }
}

function createStreamingVoiceQueue(signal, releaseText, lookahead = 2) {
  const sequence = appState.voiceSequence;
  const availability = waitForVoiceAvailability(VOICE_STATUS_TIMEOUT_MS);
  const items = [];
  let closed = false;
  let cancelled = false;
  let textOnly = false;
  let wake = null;

  const notify = () => {
    const resolve = wake;
    wake = null;
    if (resolve) resolve();
  };
  const isCancelled = () => cancelled || signal?.aborted || sequence !== appState.voiceSequence;
  const ensureLookahead = () => {
    for (const item of items.slice(0, lookahead)) {
      if (!item.prepared) item.prepared = prepareStreamingVoice(item.text, signal, sequence, availability);
    }
  };
  const waitForSelectedVoice = (item) => {
    let timeoutId;
    let timedOut = false;
    const timeout = new Promise((resolve) => {
      timeoutId = window.setTimeout(() => {
        timedOut = true;
        resolve(null);
      }, voiceSynthesisTimeout(item.text));
    });
    return Promise.race([item.prepared, timeout]).then((prepared) => {
      window.clearTimeout?.(timeoutId);
      if (prepared || !timedOut) return prepared;
      markVoiceUnavailable();
      window.setTimeout(loadVoiceStatus, 2000);
      item.prepared.then((latePrepared) => {
        if (latePrepared) disposePreparedVoice(latePrepared.audio);
      }).catch(() => {});
      return null;
    });
  };
  const releaseTextOnlyItems = async () => {
    while (items.length) {
      const item = items.shift();
      await releaseText(item.fullText);
      item.prepared?.then((latePrepared) => {
        if (latePrepared) disposePreparedVoice(latePrepared.audio);
      }).catch(() => {});
    }
  };

  const done = (async () => {
    while (true) {
      if (isCancelled()) return;
      if (!items.length) {
        if (closed) return;
        await new Promise((resolve) => { wake = resolve; });
        continue;
      }

      ensureLookahead();
      const item = items[0];
      let prepared = await waitForSelectedVoice(item);
      if (isCancelled()) return;
      if (!prepared && !appState.voiceAvailable) {
        if (appState.voiceMode === "compatibility" && appState.compatibilityVoiceAvailable && browserSpeechAvailable()) prepared = { speech: true, text: item.text };
        else textOnly = true;
      }
      if (textOnly) {
        await releaseTextOnlyItems();
        continue;
      }
      if (prepared) {
        await playPreparedVoiceAndWait(prepared, signal, sequence, () => releaseText(item.fullText));
      } else {
        await releaseText(item.fullText);
      }
      items.shift();
      ensureLookahead();
    }
  })();

  signal?.addEventListener?.("abort", notify, { once: true });
  return {
    enqueue(text, fullText) {
      if (closed || isCancelled()) return;
      if (textOnly) {
        void releaseText(fullText);
        return;
      }
      items.push({ text, fullText, prepared: null });
      ensureLookahead();
      notify();
    },
    close() {
      closed = true;
      notify();
    },
    cancel() {
      if (cancelled) return;
      cancelled = true;
      closed = true;
      stopVoice(false);
      notify();
    },
    done,
  };
}

function pauseVoice() {
  if (appState.voiceSpeech) {
    const speech = appState.voiceSpeech;
    if (speech.paused) {
      speech.synth.resume?.();
      speech.paused = false;
    } else {
      speech.synth.pause?.();
      speech.paused = true;
    }
    renderVoiceState();
    return;
  }
  const audio = appState.voiceAudio;
  if (!audio) return;
  if (audio.paused) {
    unlockVoiceFromGesture();
    const playback = audio.play();
    if (playback && typeof playback.catch === "function") playback.catch(() => {});
  } else {
    audio.pause();
  }
  renderVoiceState();
}

async function loadVoiceStatus() {
  try {
    const result = await request("/api/voice/status", { cache: "no-store" });
    const wasTrained = appState.voiceMode === "trained";
    appState.voiceConfigured = Boolean(result.configured || result.enabled);
    appState.voiceAvailable = Boolean(result.enabled);
    const seconds = result.synthesis_timeout_seconds;
    appState.remoteVoiceTimeoutMs = result.mode === "remote" && Number.isFinite(seconds) && seconds > 0
      ? Math.min(VOICE_SYNTHESIS_TIMEOUT_MAX_MS, seconds * 1000 + 5000)
      : 0;
    appState.compatibilityVoiceAvailable = result.compatibility_voice_available === true;
    appState.voiceDiagnostics = Array.isArray(result.diagnostics) ? result.diagnostics.map((item) => item?.code) : [];
    appState.voiceStatusChecked = true;
    if (!appState.voiceModeSelected) appState.voiceMode = appState.voiceAvailable ? "trained" : "text";
    if (!appState.voiceAvailable) {
      if (wasTrained && (appState.voiceAudio || appState.voiceAbortController)) {
        stopVoice(false);
        renderVoiceState();
      }
      if (appState.voiceConfigured) {
        window.setTimeout(loadVoiceStatus, 2000);
      } else {
        resolveVoiceStatusWaiters(false);
      }
      renderVoiceState();
      return;
    }
    resolveVoiceStatusWaiters(true);
    renderVoiceState();
  } catch {
    markVoiceUnavailable();
    appState.voiceConfigured = false;
    appState.remoteVoiceTimeoutMs = 0;
    appState.compatibilityVoiceAvailable = false;
    appState.voiceStatusChecked = true;
    resolveVoiceStatusWaiters(false);
    renderVoiceState();
  }
}

function setBusy(value) {
  appState.busy = value;
  root.querySelectorAll("button,input").forEach((control) => {
    const keepChatInput = appState.pendingChat && control.matches?.("[data-chat-input]");
    const keepCurrentChatDelete = appState.pendingChat
      && control.dataset.action === "delete-chat"
      && control.dataset.chatSession === appState.chatSessionId;
    control.disabled = value && control.dataset.action !== "pause-chat" && !keepChatInput && !keepCurrentChatDelete;
  });
}

function actionableErrorAction(error) {
  const code = error?.code || "";
  const status = Number(error?.details?.provider_status);
  if (code === "MODEL_NOT_CONFIGURED") return { action: "open-model-settings", label: "打开模型设置" };
  if (code === "MODEL_CONFIGURATION_ERROR" || status === 400 || status === 404) return { action: "edit-model-settings", label: "编辑模型设置" };
  if (status === 401 || status === 403) return { action: "test-model", label: "检查 Key/权限" };
  if (code === "MODEL_TIMEOUT") return { action: "edit-model-settings", label: "编辑模型设置" };
  if (status === 429 || error?.details?.retry_after != null) return { action: "wait-retry", label: "等待后重试" };
  if (code === "INVALID_AI_RESPONSE" || code === "MODEL_PROVIDER_ERROR") return { action: "retry-chat", label: "重试" };
  return { action: "retry-chat", label: "重试" };
}

function showActionableError(error, retry = null, { target = "chat" } = {}) {
  const resolved = error instanceof Error ? error : new ApiError({ message: String(error || "请求失败，请稍后重试。") });
  const details = safeErrorDetails(resolved);
  const action = actionableErrorAction(resolved);
  if (retry) appState.actionableRetry = retry;
  appState.retryAfterSeconds = Number(resolved.details?.retry_after) || 0;
  const message = String(resolved.message || "请求失败，请稍后重试。");
  const publicMessage = redactModelSecret(message);
  const lines = [publicMessage.replace(/(https?:\/\/[^\s?#]+)[?#][^\s]*/gi, "$1"), ...details.map(redactModelSecret)];
  const actionMarkup = action.action === "wait-retry" && resolved.details?.retry_after != null
    ? `<button class="chat-action" type="button" data-action="wait-retry">${action.label}（${escapeHtml(resolved.details.retry_after)} 秒）</button>`
    : `<button class="chat-action" type="button" data-action="${action.action}">${action.label}</button>`;
  const node = root.querySelector(target === "model" ? "[data-model-settings-error]" : "[data-error], [data-chat-error]");
  if (node) node.innerHTML = `<div class="error-box" role="alert">${escapeHtml(lines.join("\n"))}<div class="error-actions">${actionMarkup}</div></div>`;
  else announce(resolved.message);
}

function showError(message) {
  const node = root.querySelector("[data-error], [data-chat-error]");
  if (node) node.innerHTML = `<div class="error-box" role="alert">${escapeHtml(message)}</div>`;
  else announce(message);
}

function renderHome() {
  root.innerHTML = `
    <section class="home">
      <div class="eyebrow">文字互动旅途</div>
      <h1>风起异途</h1>
      <p class="home-lead">一段关于选择、真相与承担的短途旅程。<br>风不会替任何人停留，答案也不会自己出现。</p>
      <div class="home-rule"></div>
      <p class="home-sub">纯文字互动 · 约 5 分钟 · 可随时重新开始</p>
      <a class="intro-link" href="#/intro">角色与玩法</a>
      <label class="player-name-field" for="player-name">开始前，先告诉我该如何称呼你</label>
      <input class="player-name-input" id="player-name" data-player-name name="player_name" maxlength="20" autocomplete="nickname" required placeholder="输入你的名字" value="${escapeHtml(appState.playerName)}">
      <div class="home-actions"><a class="primary-btn" data-action="story-directory" href="#/stories">开始剧情旅途 <span aria-hidden="true">→</span></a><a class="secondary-btn home-chat-link" href="#/chat">进入自由对话</a></div>
    </section>`;
}

function showResumeDialog() {
  if (!appState.session || appState.session.state?.is_finished || appState.resumePromptDismissed) return "";
  return `<div class="resume-overlay"><section class="resume-dialog" role="dialog" aria-modal="true" aria-labelledby="resume-title"><div class="eyebrow">未完成的旅途</div><h2 id="resume-title">要继续上一段旅途吗？</h2><p>上一段故事停在「${escapeHtml(sceneLabel(appState.session.state.scene_id))}」，你的选择与进度都还在。</p><div class="resume-actions"><button class="primary-btn" data-action="resume-journey">是，继续上一段旅途</button><button class="secondary-btn" data-action="dismiss-resume">否，暂不继续</button></div></section></div>`;
}

function dismissResumePrompt() {
  appState.resumePromptRequired = false;
  appState.resumePromptDismissed = true;
  if (appState.sessionId) localStorage.setItem(DISMISSED_RESUME_SESSION_KEY, appState.sessionId);
  if (window.location.hash === "#/game") window.location.hash = "#home";
  renderRoute();
}

function renderStoryDirectory() {
  const rows = storyCatalog.map((story) => `
    <button class="story-row" data-action="select-story" data-replay-id="${escapeHtml(story.replayId)}">
      <span class="story-chapter">${escapeHtml(story.chapter)}</span>
      <span class="story-copy"><strong>${escapeHtml(story.title)}</strong><small>${escapeHtml(story.summary)}</small></span>
      <span class="story-mark" aria-hidden="true">${escapeHtml(story.mark)}</span>
    </button>`).join("");
  root.innerHTML = `<section class="story-directory"><div class="eyebrow">可选故事</div><h1>选择一段旅途</h1><p class="directory-intro">从一宗旧档案篡改事件开始，追寻失踪目击者留下的线索。当前收录的故事会随你的调查选择分出不同走向；更多故事线可在此目录中继续扩展。</p><div class="story-list" aria-label="剧情目录">${rows}</div></section>`;
}

function selectStory(replayId) {
  const story = storyCatalog.find((item) => item.replayId === replayId);
  if (!story) return;
  appState.selectedReplayId = story.replayId;
  if (!appState.playerName) renderNameGate("story", story.replayId);
  else startSession(story.replayId);
}

function renderRoleIntro() {
  root.innerHTML = `
    <section class="intro-page">
      <div class="eyebrow">角色与玩法</div>
      <h1>${CHARACTER_NAME}</h1>
      <p class="intro-lead">身份成谜的浮浪人，心随形至的修验者，如清风一般，活在世间，行在人间。</p>
      <div class="intro-rule"></div>
      <h2>关于这段旅途</h2>
      <p>你可以用自己的名字踏上旅途。须弥近郊一宗关于旧档案遭篡改的委托，把你和${CHARACTER_NAME}带到同一条线索上。追查、保护他人或承担风险，都会留下不同的后果；这段故事不会替任何人开脱。</p>
      <h2>前情概要</h2>
      <p>一名委托人声称，旧档案里记录的事故经过遭人改写，唯一知情的目击者也失去了踪迹。你将在荒野与旧址间寻找证据，判断该保护谁、公开什么，以及谁应该承担代价。</p>
      <h2>操作方式</h2>
      <h3 class="intro-mode">剧情旅途</h3>
      <p>在目录中选择一段故事，每回合点击当前选项推进剧情；不同的选择会通向不同的结局，进度会自动保存，可随时继续或重新开始。剧情旅途无需网络。</p>
      <h3 class="intro-mode">自由对话</h3>
      <p>没有预设选项，直接在输入框里说出想问的事，${CHARACTER_NAME}会以自己的方式回应。可以新建、切换或删除历史对话，也可以复制、重新生成或暂停回复。自由对话不会改变剧情的状态与结局；是否连接模型服务由项目配置决定。</p>
      <label class="player-name-field" for="intro-player-name">你希望故事如何称呼你？</label>
      <input class="player-name-input" id="intro-player-name" data-player-name name="player_name" maxlength="20" autocomplete="nickname" required placeholder="输入你的名字" value="${escapeHtml(appState.playerName)}">
      <div class="home-actions"><button class="primary-btn" data-action="start">开始剧情旅途 <span aria-hidden="true">→</span></button><a class="secondary-btn home-chat-link" href="#/chat">进入自由对话</a></div>
    </section>`;
}

function renderNameGate(target = "story", replayId = appState.selectedReplayId) {
  root.innerHTML = `
    <section class="intro-page name-gate">
      <div class="eyebrow">旅途准备</div>
      <h1>先取一个称呼</h1>
      <p>开始前，请告诉「浮浪倾客」该如何称呼你。这个名字会显示在对话和旅途记录中。</p>
      <form data-form="player-name" data-start-target="${target}" data-replay-id="${escapeHtml(replayId)}">
        <label class="player-name-field" for="gate-player-name">你的名字</label>
        <input class="player-name-input" id="gate-player-name" data-player-name name="player_name" maxlength="20" autocomplete="nickname" required placeholder="输入你的名字">
        <button class="primary-btn" type="submit">继续</button>
      </form>
    </section>`;
}

function chatMessageText(message) {
  return message?.role === "user"
    ? (message.content || message.message || message.reply || "")
    : (message.reply || message.content || message.message || "");
}

function renderReplyActions({ index, canRegenerate = false }) {
  const copy = `<button class="chat-action" type="button" data-action="copy-reply" data-index="${index}" title="复制这条回复">复制</button>`;
  const text = appState.chatSession?.messages?.[index]?.reply || "";
  const voice = voicePauseMarkup(text);
  const regenerate = canRegenerate ? `<button class="chat-action" type="button" data-action="regenerate-reply" title="让${CHARACTER_NAME}重新回应这条消息">重新生成</button>` : "";
  return `<div class="chat-actions">${copy}${regenerate}${voice}</div>`;
}

function renderChatMessage(message, playerName = appState.playerName || "你", actions = {}) {
  if (message?.role) {
    const pending = message.pending ? " pending" : "";
    const paused = message.paused ? " paused" : "";
    const reveal = message.reveal ? " reveal" : "";
    const text = message.pending
      ? `${CHARACTER_NAME}正在思考……`
      : (message.paused ? PAUSED_CHAT_COPY : chatMessageText(message));
    const isAssistant = message.role !== "user";
    const showActions = isAssistant && !message.pending && !message.paused && Number.isInteger(actions.index);
    const replyActions = showActions ? renderReplyActions({ index: actions.index, canRegenerate: Boolean(actions.canRegenerate) }) : "";
    const streamingReply = message.streaming ? " data-streaming-reply" : "";
    return `<div class="chat-message ${message.role === "user" ? "user" : "assistant"}${pending}${paused}${reveal}"><div class="chat-speaker">${message.role === "user" ? escapeHtml(playerName) : CHARACTER_NAME}</div><p${streamingReply}>${escapeHtml(text)}</p><time>${escapeHtml(message.created_at || "")}</time>${replyActions}</div>`;
  }
  return `${renderChatMessage({ role: "user", message: message?.message }, playerName)}${renderChatMessage({ role: "assistant", reply: message?.reply, reveal: message?.reveal }, playerName, actions)}`;
}

function chatHistoryMarkup() {
  if (!appState.chatHistory.length) return `<p class="chat-history-empty">尚无历史对话</p>`;
  return appState.chatHistory.map((id) => `<div class="chat-history-entry"><button class="chat-history-item ${id === appState.chatSessionId ? "active" : ""}" data-action="restore-chat" data-chat-session="${escapeHtml(id)}"><span>${escapeHtml(appState.chatTitles[id] || "历史对话")}</span></button><button class="chat-history-delete" data-action="delete-chat" data-chat-session="${escapeHtml(id)}" aria-label="删除这段对话">删除</button></div>`).join("");
}

function renderChat() {
  if (window.location.hash !== "#/chat") return;
  const session = appState.chatSession;
  const messages = session?.messages || [];
  const chatPlayerName = session?.player_name || appState.playerName || "你";
  const regeneratingMessage = appState.regeneratingChat && messages.length ? messages.at(-1) : null;
  const visibleMessages = regeneratingMessage ? messages.slice(0, -1) : messages;
  const storedMarkup = visibleMessages.length
    ? visibleMessages.map((message, index) => renderChatMessage(
        { ...message, reveal: appState.revealChatReply && index === messages.length - 1 },
        chatPlayerName,
        { index, canRegenerate: !regeneratingMessage && index === messages.length - 1 },
      )).join("")
    : "";
  const regeneratingMarkup = regeneratingMessage
    ? `${renderChatMessage({ role: "user", message: regeneratingMessage.message }, chatPlayerName)}${renderChatMessage({ role: "assistant", pending: true }, chatPlayerName)}`
    : "";
  const pendingMarkup = appState.pendingChat
    ? `${renderChatMessage({ role: "user", message: appState.pendingChat.message }, chatPlayerName)}${renderChatMessage(
        appState.pendingChat.reply
          ? {
              role: "assistant",
              reply: appState.pendingChat.reply,
              reveal: Boolean(appState.pendingChat.streamingReveal),
              streaming: Boolean(appState.pendingChat.streaming),
            }
          : { role: "assistant", pending: true },
        chatPlayerName,
      )}`
    : "";
  const pausedMarkup = appState.pausedChat
    ? `${renderChatMessage({ role: "user", message: appState.pausedChat.message }, chatPlayerName)}${renderChatMessage({ role: "assistant", paused: true }, chatPlayerName)}`
    : "";
  const messageMarkup = messages.length
    ? `${storedMarkup}${regeneratingMarkup}${pendingMarkup}${pausedMarkup}`
    : (pendingMarkup || pausedMarkup || `<div class="chat-empty"><h2>让风听见你的话</h2><p>这里没有预设选项。你可以直接说出想问的事，${CHARACTER_NAME}会以自己的方式回应。</p></div>`);
  const draft = appState.pausedChat
    ? (appState.chatDraft || appState.pausedChat.draft || appState.pausedChat.message || "")
    : appState.chatDraft;
  const chatSubmitButton = appState.pendingChat
    ? `<button class="primary-btn" type="button" data-action="pause-chat" title="暂停本轮思考">暂停</button>`
    : `<button class="primary-btn" type="submit">发送</button>`;
  root.innerHTML = `
    <section class="chat-layout">
      <aside class="chat-history">
        <div class="chat-history-head"><div><div class="side-label">历史</div><h2>对话记录</h2></div><button class="quiet-btn" data-action="start-chat" title="新建对话">新建</button></div>
        <div class="chat-history-list">${chatHistoryMarkup()}</div>
      </aside>
      <section class="chat-panel" aria-label="自由对话">
        <div class="scene-head"><div><div class="eyebrow">自由对话</div><h1 class="chat-title">与${CHARACTER_NAME}交谈</h1></div><div class="scene-head-actions"><a class="secondary-btn model-settings-link" href="#/settings/model">模型设置</a><a class="secondary-btn voice-settings-link" href="#/settings/voice">语音设置</a></div></div>
        <p class="chat-disclaimer">自由对话不改变剧情模式的状态与结局。</p>
        <div class="chat-messages" aria-live="polite">${messageMarkup}</div>
        <div data-chat-error></div>
        ${session ? `<form class="input-row chat-input-row" data-form="chat"><label class="screen-reader" for="chat-message">输入对话</label><input id="chat-message" data-chat-input maxlength="1000" value="${escapeHtml(draft)}" placeholder="说点什么……" autocomplete="off">${chatSubmitButton}</form>` : `<button class="primary-btn chat-start-btn" data-action="start-chat">开始自由对话</button>`}
      </section>
    </section>`;
}

function renderGame() {
  const session = appState.session;
  if (!session) return renderHome();
  const state = session.state;
  const response = session.last_response;
  const history = state.history || [];
  const pendingTurn = appState.pendingTurn;
  // The backend records the submitted choice on the current history item before
  // returning its response. Keep that player input visible in the same turn;
  // the response is rendered from last_response below to avoid duplicating it.
  const completedHistory = pendingTurn ? history : history.slice(0, -1);
  const currentPlayerInput = pendingTurn?.playerText || (state.is_finished ? null : history.at(-1)?.player_input);
  const playerName = state.player_name || appState.playerName || "你";
  const lines = completedHistory.map((item) => `<div class="dialogue player"><div class="speaker">${escapeHtml(playerName)}</div><p>${escapeHtml(item.player_input)}</p></div><div class="dialogue"><div class="speaker">${CHARACTER_NAME}</div><p>${escapeHtml(item.response_summary)}</p></div>`).join("");
  const currentLine = currentPlayerInput ? `<div class="dialogue player"><div class="speaker">${escapeHtml(playerName)}</div><p>${escapeHtml(currentPlayerInput)}</p></div>` : "";
  const renderedResponse = pendingTurn ? { reply: "……" } : response;
  const options = pendingTurn ? [] : response?.next_scene?.options || [];
  const ended = state.is_finished;

  if (ended) return renderEnding(response, appState.ending, playerName);

  root.innerHTML = `
    <section class="game-layout">
      <aside class="side-rail">
        <div><h2>${CHARACTER_NAME}</h2></div>
        <div class="side-divider"></div>
        <div class="side-label">旅途状态</div>
        <div class="status-list">
          <div class="status-item"><span>信任</span><strong>${state.trust}</strong></div>
          <div class="status-item"><span>共情</span><strong>${state.compassion}</strong></div>
          <div class="status-item"><span>承担</span><strong>${state.responsibility}</strong></div>
        </div>
        <button class="quiet-btn" data-action="restart">重新开始</button>
      </aside>
      <section class="conversation" aria-label="互动故事">
        <div class="scene-head"><div class="scene-head-title"><h3 class="scene-title">${escapeHtml(sceneLabel(state.scene_id))}</h3><span class="turn-count">第 ${state.turn_count + 1} 回合</span></div></div>
        ${state.turn_count === 0 ? `<section class="story-briefing" aria-label="前情概要"><h2>前情概要</h2><p>须弥近郊有人委托调查一宗旧档案篡改事件，唯一知情的目击者也失去了踪迹。你将和${CHARACTER_NAME}沿着遗留线索寻找真相，并决定保护谁、公开什么，以及谁来承担代价。</p><p>本局将以「${escapeHtml(playerName)}」称呼你。</p></section>` : ""}
        <p class="scene-copy">${escapeHtml(sceneDescriptions[state.scene_id] || `风从身侧掠过，${CHARACTER_NAME}等着你给出一个理由。`)}</p>
        <div class="dialogue-list">
          ${lines}${currentLine}
          ${renderedResponse ? `<div class="dialogue"><div class="speaker">${CHARACTER_NAME}</div><div class="dialogue-content"><p>${escapeHtml(renderedResponse.reply)}</p></div></div>` : ""}
        </div>
        <div data-error></div>
        ${options.length ? `<div class="options" aria-label="可选行动">${options.map((option) => `<button class="option-btn" data-action="option" data-option="${escapeHtml(option.id)}">${escapeHtml(option.text)}</button>`).join("")}</div>` : ""}
      </section>
    </section>`;
}

function renderEnding(response, ending, playerName = "你") {
  const endingDetails = ending
    ? `<div class="ending-id">结局记录 · ${escapeHtml(endingLabel(ending.ending_id))}</div><h2>${escapeHtml(ending.title)}</h2><p>${escapeHtml(ending.summary)}</p>`
    : `<p class="ending-pending">结局说明暂不可用。</p>`;
  const reply = response?.reply || "风停了片刻。接下来要走哪条路，由你自己决定。";
  root.innerHTML = `<section class="result"><div class="scene-head"><span class="eyebrow">旅途记录</span></div><h1>旅途暂告一段落</h1>${endingDetails}<section class="ending-epilogue"><h2>旅途之后</h2><p>${escapeHtml(endingEpilogue(ending?.ending_id, playerName))}</p></section><div class="ending-quote"><span class="speaker">${CHARACTER_NAME}</span><p>${escapeHtml(reply)}</p></div><button class="primary-btn" data-action="restart">重新开始</button></section>`;
}

async function startSession(replayId = appState.selectedReplayId) {
  const nameInput = root.querySelector("[data-player-name]");
  const playerName = normalizePlayerName(nameInput?.value || appState.playerName);
  if (!playerName) {
    if (nameInput) showError("开始旅途前，请先填写你的名字。最多 20 个字。");
    else renderNameGate("story", replayId);
    return;
  }
  appState.playerName = playerName;
  stopVoice(false);
  unlockVoiceFromGesture();
  appState.pendingTurn = null;
  localStorage.setItem("wanderer-player-name", appState.playerName);
  setBusy(true);
  try {
    const session = await request("/api/sessions", { method: "POST", body: JSON.stringify({ mode: "offline", replay_id: replayId, player_name: appState.playerName }) });
    appState.sessionId = session.session_id;
    appState.session = session;
    appState.ending = session.ending || null;
    localStorage.setItem("wanderer-session", session.session_id);
    localStorage.removeItem(DISMISSED_RESUME_SESSION_KEY);
    appState.selectedReplayId = replayId;
    appState.resumePromptDismissed = false;
    appState.resumePromptRequired = false;
    window.location.hash = "#/game";
    const voicePreparation = prepareStoryReplyVoiceIfOngoing(session.state, session.last_response);
    renderGame();
    if (voicePreparation) void playPreparedStoryReply(voicePreparation);
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(false);
  }
}

async function submitTurn(input) {
  if (!appState.sessionId || appState.busy) return;
  stopVoice(false);
  unlockVoiceFromGesture();
  const options = appState.session?.last_response?.next_scene?.options || [];
  const selectedOption = options.find((option) => option.id === input.option_id);
  appState.pendingTurn = {
    playerText: selectedOption?.text || "选择了一个行动",
    startedAt: Date.now(),
  };
  setBusy(true);
  renderGame();
  try {
    const result = await request(`/api/sessions/${appState.sessionId}/turn`, { method: "POST", body: JSON.stringify(input) });
    const voicePreparation = prepareStoryReplyVoiceIfOngoing(result.state, result.response);
    const elapsed = Date.now() - appState.pendingTurn.startedAt;
    const remaining = Math.max(0, STORY_REPLY_PLACEHOLDER_MS - elapsed);
    if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining));
    appState.session.state = result.state;
    appState.session.last_response = result.response;
    appState.ending = result.ending || null;
    appState.pendingTurn = null;
    renderGame();
    if (voicePreparation) void playPreparedStoryReply(voicePreparation);
  } catch (error) {
    appState.pendingTurn = null;
    renderGame();
    showError(error.message);
  } finally {
    appState.busy = false;
    setBusy(false);
  }
}

async function restoreSession() {
  if (!appState.sessionId) return;
  try {
    appState.pendingTurn = null;
    appState.session = await request(`/api/sessions/${appState.sessionId}`);
    appState.ending = appState.session.ending || null;
    const resumeDismissed = localStorage.getItem(DISMISSED_RESUME_SESSION_KEY);
    const isUnfinished = !appState.session.state?.is_finished;
    appState.resumePromptDismissed = isUnfinished && resumeDismissed === appState.sessionId;
    appState.resumePromptRequired = isUnfinished && !appState.resumePromptDismissed;
    if (!isUnfinished || (resumeDismissed && resumeDismissed !== appState.sessionId)) {
      localStorage.removeItem(DISMISSED_RESUME_SESSION_KEY);
    }
    if (!appState.playerName && appState.session.state?.player_name) {
      appState.playerName = appState.session.state.player_name;
      localStorage.setItem("wanderer-player-name", appState.playerName);
    }
    renderRoute();
  } catch {
    localStorage.removeItem("wanderer-session");
    localStorage.removeItem(DISMISSED_RESUME_SESSION_KEY);
    appState.sessionId = null;
    appState.session = null;
    renderRoute();
  }
}

async function restartSession() {
  if (!appState.sessionId) return startSession();
  stopVoice(false);
  setBusy(true);
  try {
    appState.pendingTurn = null;
    const session = await request(`/api/sessions/${appState.sessionId}/restart`, { method: "POST" });
    appState.sessionId = session.session_id;
    appState.session = session;
    appState.ending = session.ending || null;
    localStorage.setItem("wanderer-session", session.session_id);
    localStorage.removeItem(DISMISSED_RESUME_SESSION_KEY);
    window.location.hash = "#/game";
    const voicePreparation = prepareStoryReplyVoiceIfOngoing(session.state, session.last_response);
    renderGame();
    if (voicePreparation) void playPreparedStoryReply(voicePreparation);
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(false);
  }
}

async function startChatSession() {
  if (!appState.playerName) {
    renderNameGate("chat");
    return;
  }
  stopVoice(false);
  appState.pendingChat = null;
  appState.pausedChat = null;
  appState.chatDraft = "";
  setBusy(true);
  try {
    const session = await request("/api/chat/sessions", { method: "POST", body: JSON.stringify({ player_name: appState.playerName || "同行者" }) });
    appState.chatSessionId = session.chat_session_id || session.session_id;
    appState.chatSession = session;
    rememberChatSession(appState.chatSessionId);
    localStorage.setItem("wanderer-chat-session", appState.chatSessionId);
    renderChat();
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(false);
  }
}

async function restoreChatSession(sessionId = appState.chatSessionId) {
  if (!sessionId) return;
  stopVoice(false);
  try {
    appState.chatSession = await request(`/api/chat/sessions/${sessionId}`);
    appState.chatSessionId = appState.chatSession.chat_session_id || appState.chatSession.session_id || sessionId;
    if (!appState.playerName && appState.chatSession.player_name) {
      appState.playerName = appState.chatSession.player_name;
      localStorage.setItem("wanderer-player-name", appState.playerName);
    }
    rememberChatSession(appState.chatSessionId);
    rememberChatTitle(appState.chatSessionId, appState.chatSession.title);
    localStorage.setItem("wanderer-chat-session", appState.chatSessionId);
    appState.pendingChat = null;
    appState.pausedChat = null;
    appState.chatDraft = "";
    renderChat();
  } catch (error) {
    if (isMissingChatSession(error)) {
      forgetChatSession(sessionId);
      renderChat();
      announce("这段历史对话已失效，已从历史列表移除。");
      return;
    }
    if (sessionId === appState.chatSessionId) {
      appState.chatSession = null;
      localStorage.removeItem("wanderer-chat-session");
    }
    showError(error.message);
  }
}

function chatAbortError() {
  const error = new Error("aborted");
  error.name = "AbortError";
  return error;
}

function releaseStreamingChatText(text, requestToken, sessionId) {
  if (requestToken !== appState.chatRequestToken || sessionId !== appState.chatSessionId) return;
  const pending = appState.pendingChat;
  if (!pending?.streaming) return;
  pending.reply = text;
  if (!pending.streamingStarted) {
    if (!text) return;
    pending.streamingStarted = true;
    pending.streamingReveal = true;
    renderChat();
    pending.streamingReveal = false;
    return;
  }
  const replyNode = root.querySelector("[data-streaming-reply]");
  if (replyNode) replyNode.textContent = text;
}

async function consumeChatEvents(events, { message, signal, requestToken, sessionId, streamId }) {
  const currentPending = appState.pendingChat;
  if (signal.aborted
    || requestToken !== appState.chatRequestToken
    || sessionId !== appState.chatSessionId
    || currentPending?.streamId !== streamId) {
    throw chatAbortError();
  }
  let completed = null;
  appState.pendingChat = {
    ...currentPending,
    message,
    streaming: true,
    streamingStarted: false,
    streamingReveal: false,
    bufferedReply: appState.pendingChat?.reply || "",
  };
  const releaseText = (text) => releaseStreamingChatText(text, requestToken, sessionId);
  const hostedVoice = appState.voiceMode === "trained" && appState.remoteVoiceTimeoutMs > 0;
  const makeVoiceQueue = () => hostedVoice
    ? createStreamingVoiceQueue(signal, () => {}, 1)
    : createStreamingVoiceQueue(signal, releaseText);
  let voiceQueue = makeVoiceQueue();
  try {
    for await (const event of events) {
      if (signal.aborted || requestToken !== appState.chatRequestToken || sessionId !== appState.chatSessionId) {
        throw chatAbortError();
      }
      if (event?.type === "text" && typeof event.delta === "string" && event.delta) {
        const bufferedReply = `${appState.pendingChat?.bufferedReply || ""}${event.delta}`;
        appState.pendingChat.bufferedReply = bufferedReply;
        if (hostedVoice) releaseText(bufferedReply);
        else voiceQueue.enqueue(event.delta, bufferedReply);
      } else if (event?.type === "reset") {
        voiceQueue.cancel();
        voiceQueue = makeVoiceQueue();
        appState.pendingChat.bufferedReply = "";
        releaseText("");
      } else if (event?.type === "error") {
        throw new ApiError({ code: event.code || "MODEL_PROVIDER_ERROR", message: event.message || "模型服务暂时无法完成回复，请稍后重试。", details: event.details || {} });
      } else if (event?.type === "done") {
        completed = event;
        break;
      }
    }
    if (!completed) throw new Error("流式回复意外中断，请重试。");
    if (hostedVoice) {
      const reply = completed.response?.reply || appState.pendingChat.bufferedReply;
      for (const segment of hostedVoiceSegments(reply)) voiceQueue.enqueue(segment, reply);
    }
    voiceQueue.close();
    await voiceQueue.done;
    if (signal.aborted || requestToken !== appState.chatRequestToken || sessionId !== appState.chatSessionId) {
      throw chatAbortError();
    }
    return completed;
  } catch (error) {
    voiceQueue.cancel();
    throw error;
  } finally {
    voiceQueue.close();
  }
}

async function submitChat(message) {
  if (!appState.chatSessionId || appState.busy) return;
  const sessionId = appState.chatSessionId;
  const cancellation = appState.chatCancellation?.sessionId === sessionId ? appState.chatCancellation : null;
  if (cancellation) {
    const waitToken = ++appState.chatRequestToken;
    appState.chatDraft = message;
    setBusy(true);
    try {
      const result = await cancellation.request();
      if (!result.confirmed) {
        if (waitToken === appState.chatRequestToken && sessionId === appState.chatSessionId) {
          showError(result.error?.message || "服务端未确认本轮已暂停，请检查当前对话后重试。");
        }
        return;
      }
    } finally {
      if (waitToken === appState.chatRequestToken && sessionId === appState.chatSessionId) setBusy(false);
    }
    if (waitToken !== appState.chatRequestToken || sessionId !== appState.chatSessionId) return;
    if (appState.chatCancellation === cancellation) appState.chatCancellation = null;
    return submitChat(message);
  }
  const requestToken = ++appState.chatRequestToken;
  stopVoice(false);
  unlockVoiceFromGesture();
    appState.chatDraft = "";
  const streamId = createChatStreamId(sessionId, requestToken);
  appState.pendingChat = {
    message,
    streamId,
    previousMessageCount: appState.chatSession?.messages?.length || 0,
  };
  appState.pausedChat = null;
  const controller = new AbortController();
  appState.chatAbortController = controller;
  renderChat();
  setBusy(true);
  try {
    const signal = controller.signal;
    const reply = await requestChatReply(
      `/api/chat/sessions/${sessionId}/messages`,
      message,
      signal,
      streamId,
    );
    const result = reply.events
      ? await consumeChatEvents(reply.events, { message, signal, requestToken, sessionId, streamId })
      : reply.result;
    if (requestToken !== appState.chatRequestToken || sessionId !== appState.chatSessionId) return;
    const title = result.title || result.response?.title || appState.chatSession.title;
    const nextChatSession = { ...appState.chatSession, ...result, title, session_id: result.session_id || appState.chatSessionId };
    appState.chatSession = nextChatSession;
    rememberChatTitle(appState.chatSessionId, title);
    appState.pendingChat = null;
    appState.pausedChat = null;
    appState.revealChatReply = !reply.events;
    renderChat();
    if (!reply.events && result.response?.reply) void playVoice(result.response.reply, { automatic: true });
    window.setTimeout(() => { appState.revealChatReply = false; }, 700);
  } catch (error) {
    if (requestToken !== appState.chatRequestToken || sessionId !== appState.chatSessionId) return;
    if (error?.name === "AbortError" || appState.chatAbortController?.signal.aborted) {
      appState.pausedChat = { message, draft: appState.chatDraft || message, streamId };
      appState.pendingChat = null;
      renderChat();
      return;
    }
    appState.pendingChat = null;
    appState.chatDraft = message;
    renderChat();
    showActionableError(error, () => submitChat(message));
  } finally {
    if (requestToken === appState.chatRequestToken) {
      appState.chatAbortController = null;
      appState.busy = false;
      setBusy(false);
    }
  }
}

function pauseChat() {
  const pending = appState.pendingChat;
  const controller = appState.chatAbortController;
  const sessionId = appState.chatSessionId;
  if (!pending || !controller || !sessionId || !pending.streamId) return;
  const draft = appState.chatDraft || pending.message;
  controller.abort();
  appState.chatRequestToken += 1;
  appState.chatAbortController = null;
  appState.pendingChat = null;
  appState.pausedChat = { message: pending.message, draft, streamId: pending.streamId };
  appState.chatDraft = draft;
  appState.busy = false;
  setBusy(false);
  stopVoice(false);
  renderChat();

  const cancellation = {
    sessionId,
    streamId: pending.streamId,
    message: pending.message,
    previousMessageCount: pending.previousMessageCount || 0,
    controller: new AbortController(),
    promise: null,
  };
  const requestCancellation = () => {
    if (cancellation.promise) return cancellation.promise;
    const attempt = (async () => {
      try {
        const response = await fetch(`/api/chat/sessions/${sessionId}/cancel`, {
          method: "POST",
          headers: { "X-Chat-Stream-ID": pending.streamId },
          keepalive: true,
          signal: cancellation.controller.signal,
        });
        if (!response.ok) throw await responseError(response);
        const body = await response.json();
        if (body?.data?.cancelled === true) return { confirmed: true };

        // A false result can mean the server committed just before pause won
        // the network race. Preserve that completed turn, but never resend
        // until the authoritative session confirms it is in history.
        const completedSession = await request(`/api/chat/sessions/${sessionId}`, { signal: cancellation.controller.signal });
        const newMessages = completedSession.messages?.slice(cancellation.previousMessageCount) || [];
        const committed = newMessages.some((item) => item.message === cancellation.message);
        if (committed) return { confirmed: true, completedSession };
        throw new Error("服务端未确认本轮已暂停，请检查当前对话后重试。");
      } catch (error) {
        return { confirmed: false, error };
      }
    })();
    cancellation.promise = attempt;
    attempt.then((result) => {
      if (cancellation.promise === attempt) cancellation.promise = null;
      if (result.confirmed && result.completedSession && appState.chatSessionId === sessionId) {
        appState.chatSession = result.completedSession;
        appState.pausedChat = null;
        renderChat();
      }
    });
    return attempt;
  };
  cancellation.request = requestCancellation;
  const initialCancellation = requestCancellation();
  appState.chatCancellation = cancellation;
  initialCancellation.then((result) => {
    if (appState.chatCancellation !== cancellation) return;
    if (result.confirmed) {
      appState.chatCancellation = null;
      return;
    }
    if (appState.chatSessionId === sessionId && appState.pausedChat?.streamId === pending.streamId) {
      showError(result.error?.message || "服务端未确认本轮已暂停，请检查当前对话后重试。");
    }
  });
}

async function deleteChatSession(sessionId) {
  if (!sessionId || !window.confirm("删除这段历史对话？删除后无法恢复。")) return;
  const isCurrentSession = sessionId === appState.chatSessionId;
  const cancelledPending = isCurrentSession ? appState.pendingChat : null;
  if (isCurrentSession) {
    appState.chatRequestToken += 1;
    appState.chatAbortController?.abort();
    appState.chatAbortController = null;
    stopVoice(false);
  }
  setBusy(true);
  try {
    let alreadyMissing = false;
    try {
      await request(`/api/chat/sessions/${sessionId}`, { method: "DELETE" });
    } catch (error) {
      if (!isMissingChatSession(error)) throw error;
      alreadyMissing = true;
    }
    forgetChatSession(sessionId);
    renderChat();
    announce(alreadyMissing ? "这段历史对话已失效，已从列表移除。" : "这段对话已删除");
  } catch (error) {
    if (isCurrentSession && cancelledPending && sessionId === appState.chatSessionId) {
      appState.pendingChat = null;
      appState.pausedChat = { message: cancelledPending.message, draft: appState.chatDraft };
      renderChat();
    }
    showError(error.message);
  } finally {
    appState.busy = false;
    root.querySelectorAll("button,input").forEach((control) => { control.disabled = false; });
  }
}

async function writeClipboard(text) {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    if (typeof document !== "undefined" && typeof document.createElement === "function" && document.body) {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = typeof document.execCommand === "function" ? document.execCommand("copy") : false;
      document.body.removeChild(area);
      return Boolean(copied);
    }
  } catch {
    return false;
  }
  return false;
}

async function copyReply(index) {
  const messages = appState.chatSession?.messages || [];
  const text = messages[index]?.reply;
  if (!text) return;
  const copied = await writeClipboard(text);
  announce(copied ? `已复制${CHARACTER_NAME}的回复` : "复制失败，请重试");
}

async function regenerateReply() {
  if (!appState.chatSessionId || appState.busy) return;
  stopVoice(false);
  unlockVoiceFromGesture();
  appState.regeneratingChat = true;
  const controller = new AbortController();
  appState.modelOperationAbortController?.abort();
  appState.modelOperationAbortController = controller;
  renderChat();
  setBusy(true);
  try {
    const result = await request(`/api/chat/sessions/${appState.chatSessionId}/regenerate`, { method: "POST", body: JSON.stringify({ model: modelRequestPayload() }), signal: controller.signal });
    if (appState.modelOperationAbortController !== controller) return;
    const nextChatSession = { ...appState.chatSession, ...result, session_id: result.session_id || appState.chatSessionId };
    appState.chatSession = nextChatSession;
    appState.regeneratingChat = false;
    appState.revealChatReply = true;
    renderChat();
    if (result.response?.reply) void playVoice(result.response.reply, { automatic: true });
    window.setTimeout(() => { appState.revealChatReply = false; }, 700);
  } catch (error) {
    if (controller.signal.aborted || error?.name === "AbortError") return;
    appState.regeneratingChat = false;
    renderChat();
    showActionableError(error, () => regenerateReply());
  } finally {
    if (appState.modelOperationAbortController === controller) {
      appState.modelOperationAbortController = null;
      appState.busy = false;
      root.querySelectorAll("button,input").forEach((control) => { control.disabled = false; });
    }
  }
}

root.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "pause-chat") {
    pauseChat();
    return;
  }
  if (button.dataset.action === "pause-voice") {
    pauseVoice();
    return;
  }
  if (button.dataset.action === "delete-chat") {
    deleteChatSession(button.dataset.chatSession);
    return;
  }
  if (button.dataset.action === "clear-model-settings") {
    clearModelSettings();
    return;
  }
  if (button.dataset.action === "set-voice-mode") {
    setVoiceMode(button.dataset.voiceMode);
    return;
  }
  if (appState.busy) return;
  if (button.dataset.action === "retry-voice-status") void loadVoiceStatus();
  if (button.dataset.action === "start") startSession();
  if (button.dataset.action === "select-story") selectStory(button.dataset.replayId);
  if (button.dataset.action === "resume-journey" && appState.session && !appState.session.state?.is_finished) {
    appState.resumePromptRequired = false;
    appState.resumePromptDismissed = true;
    localStorage.removeItem(DISMISSED_RESUME_SESSION_KEY);
    playStoryReplyIfOngoing(appState.session.state, appState.session.last_response);
    window.location.hash = "#/game";
    renderGame();
  }
  if (button.dataset.action === "dismiss-resume") dismissResumePrompt();
  if (button.dataset.action === "restart") restartSession();
  if (button.dataset.action === "option") submitTurn({ option_id: button.dataset.option });
  if (button.dataset.action === "start-chat") startChatSession();
  if (button.dataset.action === "restore-chat") restoreChatSession(button.dataset.chatSession);
  if (button.dataset.action === "copy-reply") copyReply(Number(button.dataset.index));
  if (button.dataset.action === "regenerate-reply") regenerateReply();
  if (button.dataset.action === "test-model") {
    if (window.location.hash !== "#/settings/model") {
      window.location.hash = "#/settings/model";
      renderRoute();
    }
    testModelConnection();
  }
  if (button.dataset.action === "open-model-settings" || button.dataset.action === "edit-model-settings") {
    window.location.hash = "#/settings/model";
    renderRoute();
  }
  if (button.dataset.action === "retry-chat" && appState.actionableRetry) appState.actionableRetry();
  if (button.dataset.action === "wait-retry") {
    const wait = Number(appState.retryAfterSeconds || 0);
    if (wait > 0) {
      appState.retryAfterSeconds = wait;
      appState.retryWaitTimer = window.setTimeout(() => {
        appState.retryWaitTimer = null;
        appState.retryAfterSeconds = null;
        if (appState.actionableRetry) appState.actionableRetry();
    }, Math.min(wait * 1000, 86400000));
    } else if (appState.actionableRetry) appState.actionableRetry();
  }
});

let lastRenderedRoute = null;

function renderRoute() {
  const route = window.location.hash || "#home";
  lastRenderedRoute = route;
  applyBackground(route);
  if (route === "#/intro") renderRoleIntro();
  else if (route === "#/stories") renderStoryDirectory();
  else if (route === "#/game") {
    if (appState.session) renderGame();
    else renderHome();
  }
  else if (route === "#/chat") {
    renderChat();
    if (!appState.chatSession && appState.chatSessionId) restoreChatSession();
  }
  else if (route === "#/settings/model") renderModelSettings();
  else if (route === "#/settings/voice") renderVoiceSettings();
  else renderHome();
  if (appState.resumePromptRequired && appState.session && !appState.session.state?.is_finished && !appState.resumePromptDismissed) {
    root.innerHTML += showResumeDialog();
  }
}

window.addEventListener("hashchange", () => {
  const nextRoute = window.location.hash || "#home";
  const leavingVoiceRoute = (lastRenderedRoute === "#/game" || lastRenderedRoute === "#/chat") && nextRoute !== lastRenderedRoute;
  if (leavingVoiceRoute) stopVoice(false);
  renderRoute();
});

root.addEventListener("input", (event) => {
  if (event.target.matches("[data-player-name]")) {
    appState.playerName = normalizePlayerName(event.target.value);
    localStorage.setItem("wanderer-player-name", appState.playerName);
    return;
  }
  if (event.target.matches("[data-chat-input]")) {
    appState.chatDraft = String(event.target.value || "").slice(0, 1000);
  }
  if (event.target.matches("[name=endpoint], [name=model], [name=api_key]")) {
    appState.modelSettings = { ...(appState.modelSettings || defaultModelSettings()), [event.target.name]: String(event.target.value || "") };
    if (appState.modelSettingsRemembered) saveModelSettings(true);
  }
});

root.addEventListener("change", (event) => {
  if (event.target.matches("[data-model-preset]")) {
    const preset = appState.modelProviders.find((item) => item.id === event.target.value);
    if (!preset) return;
    appState.modelSettings = { ...(appState.modelSettings || defaultModelSettings()), provider: preset.id, endpoint: preset.endpoint, model: preset.default_model };
    renderModelSettings();
  }
  if (event.target.matches('[name="remember"]')) {
    appState.modelSettingsRemembered = Boolean(event.target.checked);
    saveModelSettings(appState.modelSettingsRemembered);
  }
});

root.addEventListener("submit", (event) => {
  if (event.target.matches('[data-form="player-name"]')) {
    event.preventDefault();
    const input = event.target.querySelector("[data-player-name]");
    const name = normalizePlayerName(input.value);
    if (!name) return showError("请填写名字后再继续。");
    appState.playerName = name;
    localStorage.setItem("wanderer-player-name", appState.playerName);
    if (event.target.dataset.startTarget === "chat") startChatSession();
    else startSession(event.target.dataset.replayId || appState.selectedReplayId);
    return;
  }
  if (event.target.matches('[data-form="model-settings"]')) {
    event.preventDefault();
    const endpoint = event.target.querySelector('[name="endpoint"]')?.value || "";
    const model = event.target.querySelector('[name="model"]')?.value || "";
    const apiKey = event.target.querySelector('[name="api_key"]')?.value || "";
    const provider = event.target.querySelector('[name="provider"]')?.value || "";
    const remember = Boolean(event.target.querySelector('[name="remember"]')?.checked);
    appState.modelSettings = { provider, endpoint, model, api_key: apiKey };
    saveModelSettings(remember);
    renderModelSettings();
    announce("模型设置已保存");
    return;
  }
  if (event.target.matches('[data-form="voice-settings"]')) {
    event.preventDefault();
    saveVoiceModeSettings();
    renderVoiceSettings();
    announce("语音设置已保存");
    return;
  }
  if (!event.target.matches('[data-form="chat"]')) return;
  event.preventDefault();
  const input = event.target.querySelector("input");
  if (!input.value.trim()) return showError(`先输入一句话，再发送给${CHARACTER_NAME}。`);
  submitChat(input.value.trim());
});

window.addEventListener("storage", (event) => modelSettingsWereCleared(event));
if (modelSettingsChannel) modelSettingsChannel.onmessage = (event) => {
  if (event?.data?.type === "clear") modelSettingsWereCleared();
};

appState.voiceMode = loadVoiceModeSettings();
appState.voiceModeSelected = localStorage.getItem(VOICE_SETTINGS_STORAGE_KEY) !== null;
renderRoute();
restoreSession();
loadVoiceStatus();
