const API_BASE = "https://healthmate-1-xga2.onrender.com/api";
const NOTIF_STORAGE_KEY = "arogya_notifications";

let currentUser = localStorage.getItem("arogya_logged_user") || null;
let activeAlarms = JSON.parse(localStorage.getItem("arogya_alarms")) || [];
let sleepTicker = null;
let alarmSoundLoop = null;
let activeAudioCtx = null;
let unreadCount = 0;
const triggeredWaterSlots = new Set();

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// 1. AUTHENTICATION & SESSION MANAGEMENT

function switchAuthTab(type) {
  const loginTab = document.getElementById("tab-login");
  const signupTab = document.getElementById("tab-signup");
  const loginForm = document.getElementById("form-login");
  const signupForm = document.getElementById("form-signup");

  if (loginTab) loginTab.classList.toggle("active", type === "login");
  if (signupTab) signupTab.classList.toggle("active", type === "signup");
  if (loginForm) loginForm.classList.toggle("hidden", type !== "login");
  if (signupForm) signupForm.classList.toggle("hidden", type !== "signup");
}

function handleAuthSubmit(event, type) {
  event.preventDefault();
  let username = "";

  if (type === "login") {
    username = document.getElementById("login-username")?.value.trim() || "Annu";
    alert(`Welcome back, ${username}! 👋`);
  } else if (type === "signup") {
    const fullName = document.getElementById("signup-username")?.value.trim() || "Annu";
    const pass = document.getElementById("signup-password")?.value || "";
    const confirmPass = document.getElementById("signup-confirm-password")?.value || "";

    if (pass !== confirmPass) {
      alert("⚠️ Passwords do not match!\nPlease make sure both passwords are same.");
      return;
    }

    username = fullName;
    alert(`🎉 Account Created Successfully!\n\nWelcome to Arogya, ${username}!`);
  }

  currentUser = username;
  localStorage.setItem("arogya_logged_user", currentUser);
  showDashboardView();
}

function showDashboardView() {
  const authWrapper = document.getElementById("auth-container");
  const dashboard = document.querySelector(".dashboard-container");

  if (authWrapper) authWrapper.style.display = "none";
  if (dashboard) dashboard.style.display = "flex";

  document.querySelectorAll(".username, #user-display").forEach((el) => {
    el.innerText = currentUser;
  });
}

function logoutUser() {
  localStorage.removeItem("arogya_logged_user");
  location.reload();
}


// 2. INITIALIZATION & NAVIGATION


document.addEventListener("DOMContentLoaded", () => {
  if (currentUser) {
    showDashboardView();
  }

  loadSavedRecords();
  loadSavedNotifications();
  checkActiveSleepState();
  renderMedicationList();

  if ("Notification" in window && Notification.permission !== "granted") {
    Notification.requestPermission().catch(() => {});
  }

  document.body.addEventListener(
    "click",
    () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(""));
      }
    },
    { once: true }
  );

  const navItems = document.querySelectorAll(".nav-menu .nav-item");
  const sections = document.querySelectorAll(".dashboard-section");

  navItems.forEach((item) => {
    item.addEventListener("click", (e) => {
      const targetId = item.getAttribute("data-target");
      if (!targetId) return;

      e.preventDefault();
      navItems.forEach((nav) => nav.classList.remove("active"));
      item.classList.add("active");

      sections.forEach((sec) => sec.classList.add("hidden"));
      const targetSection = document.getElementById(targetId);
      if (targetSection) {
        targetSection.classList.remove("hidden");
      }

      if (targetId === "section-medications") {
        renderMedicationList();
      } else if (targetId === "section-emergency") {
        findNearbyHospitals();
      }
    });
  });

  const recordForm = document.getElementById("recordForm");
  if (recordForm) {
    recordForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = document.getElementById("recordTitle")?.value.trim() || "";
      const category = document.getElementById("recordCategory")?.value || "General";
      const doctor = document.getElementById("doctorName")?.value.trim() || "Self Logged";
      if (!title) return;

      addRecordToTable({
        date: new Date().toISOString().split("T")[0],
        title,
        category,
        doctor,
        status: "Verified Log"
      });

      document.getElementById("recordTitle").value = "";
      document.getElementById("doctorName").value = "";
    });
  }
});

function calculateHealthScore() {
  const checkboxes = document.querySelectorAll(".health-habit");
  const points = [15, 20, 20, 20, 15, 10];
  let totalScore = 0;

  checkboxes.forEach((cb, index) => {
    if (cb.checked) totalScore += points[index] || 0;
  });

  const scoreDisplay = document.getElementById("healthScoreDisplay");
  const badge = document.getElementById("healthScoreBadge");
  const overviewStatusText = document.getElementById("overviewStatusText");

  if (scoreDisplay) scoreDisplay.innerHTML = `${totalScore} <small>/100</small>`;

  let label = "Poor";
  let badgeClass = "badge badge-warning";
  let bg = "";
  let color = "";
  let overviewLabel = "Poor";

  if (totalScore >= 90) {
    label = "Excellent 🌟";
    badgeClass = "badge badge-success";
    bg = "#bbf7d0";
    color = "#15803d";
    overviewLabel = "Optimal";
  } else if (totalScore >= 70) {
    label = "Good";
    badgeClass = "badge badge-success";
    overviewLabel = "Good";
  } else if (totalScore >= 40) {
    label = "Fair";
    badgeClass = "badge";
    bg = "#fef08a";
    color = "#a16207";
    overviewLabel = "Fair";
  }

  if (badge) {
    badge.innerText = label;
    badge.className = badgeClass;
    badge.style.background = bg;
    badge.style.color = color;
  }

  if (overviewStatusText) {
    overviewStatusText.innerText = overviewLabel;
  }
}


// 3. LIVE SLEEP TRACKER ENGINE


function checkActiveSleepState() {
  const startTimeStr = localStorage.getItem("arogya_sleep_start");
  if (!startTimeStr) return;

  runLiveSleepClock();
  const statusText = document.getElementById("sleepStatusText");
  if (statusText) {
    statusText.innerText = "😴 Sleep Tracking Active...";
    statusText.style.color = "#0d9488";
  }
}

function startSleep() {
  if (localStorage.getItem("arogya_sleep_start")) {
    alert("😴 Sleep timer is already running!\nClick 'Wake Up 🌅' when you wake up.");
    return;
  }

  localStorage.setItem("arogya_sleep_start", String(Date.now()));
  runLiveSleepClock();

  const statusText = document.getElementById("sleepStatusText");
  if (statusText) {
    statusText.innerText = "😴 Sleep Tracking Active...";
    statusText.style.color = "#0d9488";
  }
  alert("🌙 Sleep timer started! Good night.");
}

function stopSleep() {
  const startTimeStr = localStorage.getItem("arogya_sleep_start");
  if (!startTimeStr) {
    alert("☀️ No active sleep session found!\nClick 'Sleep Now 😴' first to start tracking.");
    return;
  }

  const diffMs = Date.now() - parseInt(startTimeStr, 10);
  clearInterval(sleepTicker);
  sleepTicker = null;
  localStorage.removeItem("arogya_sleep_start");

  const totalSecs = Math.max(0, Math.floor(diffMs / 1000));
  const hours = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  const decimalHours = hours + mins / 60 + secs / 3600;

  let rating = "Poor 🔴";
  let advice = "Insufficient sleep. Try to complete 7-8 hours for recovery.";
  if (decimalHours >= 7 && decimalHours <= 9) {
    rating = "Excellent 🟢";
    advice = "Optimal sleep duration.";
  } else if (decimalHours >= 6 && decimalHours < 7) {
    rating = "Good 🟡";
    advice = "Try adding 30-60 minutes tonight.";
  } else if (decimalHours > 9) {
    rating = "Over-sleeping 🟡";
    advice = "Aim closer to 7.5-8 hours.";
  }

  const timerDisplay = document.getElementById("sleepTimerDisplay");
  const statusText = document.getElementById("sleepStatusText");
  const formattedDuration = `${hours}h ${mins}m ${secs}s`;

  if (timerDisplay) timerDisplay.innerText = "00h 00m 00s";
  if (statusText) {
    statusText.innerText = `Last Logged: ${formattedDuration} (${rating})`;
    statusText.style.color = "#64748b";
  }

  addRecordToTable({
    date: new Date().toISOString().split("T")[0],
    title: `Sleep Log: ${formattedDuration} (${rating})`,
    category: "Sleep Tracker",
    doctor: "Arogya Auto System",
    status: "Completed"
  });
  pushNotification("🌙", "Sleep Session Saved", `Logged ${formattedDuration} (${rating}).`);

  alert(`☀️ Good Morning!\n\n⏱️ Total Sleep Duration: ${formattedDuration}\n📊 Sleep Quality: ${rating}\n\n💡 ${advice}`);
}

function runLiveSleepClock() {
  if (sleepTicker) clearInterval(sleepTicker);
  updateClockDisplay();
  sleepTicker = setInterval(updateClockDisplay, 1000);
}

function updateClockDisplay() {
  const startTimeStr = localStorage.getItem("arogya_sleep_start");
  if (!startTimeStr) {
    clearInterval(sleepTicker);
    return;
  }

  const totalSecs = Math.max(0, Math.floor((Date.now() - parseInt(startTimeStr, 10)) / 1000));
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;

  const timerDisplay = document.getElementById("sleepTimerDisplay");
  if (timerDisplay) {
    timerDisplay.innerText = `${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }
}

// 4. MEDICATION ALARM SYSTEM

function saveAlarm(medName, formattedTime) {
  activeAlarms = JSON.parse(localStorage.getItem("arogya_alarms")) || [];
  activeAlarms.push({ name: medName, time: formattedTime, triggered: false });
  localStorage.setItem("arogya_alarms", JSON.stringify(activeAlarms));
  renderMedicationList();
}

function addMedicationAlarm() {
  const medName = prompt("Enter Medicine Name (e.g. Paracetamol):");
  if (!medName) return;

  const timeInput = prompt("Enter Time in HH:MM 24-Hour Format (e.g. 14:30):");
  if (!timeInput || !timeInput.includes(":")) {
    alert("Invalid time format! Use HH:MM.");
    return;
  }

  const [h, m] = timeInput.trim().split(":");
  const formattedTime = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

  saveAlarm(medName.trim(), formattedTime);
  addRecordToTable({
    date: new Date().toISOString().split("T")[0],
    title: `Medicine Alarm: ${medName.trim()} at ${formattedTime}`,
    category: "Prescription",
    doctor: "User Alarm",
    status: "Alarm Active ⏰"
  });
  pushNotification("💊", "Medicine Alarm Scheduled", `Alarm set for "${medName.trim()}" at ${formattedTime}`);

  alert(`⏰ Alarm set for ${medName.trim()} at ${formattedTime}. Keep this tab open.`);
}

function addMedFromTab() {
  const nameInput = document.getElementById("medNameInput");
  const timeInput = document.getElementById("medTimeInput");
  const medName = nameInput?.value.trim() || "";
  const medTime = timeInput?.value.trim() || "";

  if (!medName || !medTime) {
    alert("Please enter both medicine name and time!");
    return;
  }

  saveAlarm(medName, medTime);
  pushNotification("💊", "Medicine Alarm Scheduled", `Alarm set for "${medName}" at ${medTime}`);

  nameInput.value = "";
  timeInput.value = "";
}

function deleteMedAlarm(index) {
  activeAlarms = JSON.parse(localStorage.getItem("arogya_alarms")) || [];
  activeAlarms.splice(index, 1);
  localStorage.setItem("arogya_alarms", JSON.stringify(activeAlarms));
  renderMedicationList();
}

function renderMedicationList() {
  activeAlarms = JSON.parse(localStorage.getItem("arogya_alarms")) || [];
  const listContainer = document.getElementById("medListContainer");
  const dashContainer = document.getElementById("dashboardMedReminders");

  if (listContainer) {
    if (!activeAlarms.length) {
      listContainer.innerHTML = `<p class="sub-text text-muted">No active medicine alarms set.</p>`;
    } else {
      listContainer.innerHTML = activeAlarms
        .map(
          (alarm, idx) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:8px;">
            <div>
              <strong>💊 ${escapeHtml(alarm.name)}</strong>
              <div style="font-size:0.75rem;color:#64748b;">Scheduled Time: ⏰ ${escapeHtml(alarm.time)}</div>
            </div>
            <button class="btn btn-danger" style="padding:4px 8px;font-size:0.75rem;" onclick="deleteMedAlarm(${idx})">Remove</button>
          </div>`
        )
        .join("");
    }
  }

  if (dashContainer) {
    renderReminderCards(
      activeAlarms.map((a) => ({ medicineName: a.name, scheduledTime: a.time }))
    );
  }
}

setInterval(() => {
  const now = new Date();
  const currentTimeString = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  activeAlarms = JSON.parse(localStorage.getItem("arogya_alarms")) || [];
  let changed = false;

  activeAlarms.forEach((alarm) => {
    if (alarm.time === currentTimeString && !alarm.triggered) {
      alarm.triggered = true;
      changed = true;

      startAlarmBeepLoop();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const speech = new SpeechSynthesisUtterance(`Time to take your medicine, ${alarm.name}`);
        speech.rate = 0.9;
        window.speechSynthesis.speak(speech);
      }

      triggerAlarmBanner(alarm.name, alarm.time);
      showReminderBanner(`⏰ Time for ${alarm.name} (${alarm.time})`);
      pushNotification("⏰", "Medication Alert", `Time to take ${alarm.name} (${alarm.time}).`);

      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("⏰ Medicine Reminder!", { body: `Take ${alarm.name}` });
      }
    }
  });

  if (changed) {
    localStorage.setItem("arogya_alarms", JSON.stringify(activeAlarms));
  }
}, 1000);

function playAlarmBeepSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!activeAudioCtx || activeAudioCtx.state === "closed") {
      activeAudioCtx = new AudioCtx();
    }
    if (activeAudioCtx.state === "suspended") {
      activeAudioCtx.resume().catch(() => {});
    }
    const osc = activeAudioCtx.createOscillator();
    const gain = activeAudioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, activeAudioCtx.currentTime);
    gain.gain.setValueAtTime(0.35, activeAudioCtx.currentTime);
    osc.connect(gain);
    gain.connect(activeAudioCtx.destination);
    osc.start();
    osc.stop(activeAudioCtx.currentTime + 0.6);
  } catch (e) {
    console.log("Audio blocked:", e);
  }
}

function startAlarmBeepLoop() {
  clearInterval(alarmSoundLoop);
  playAlarmBeepSound();
  alarmSoundLoop = setInterval(playAlarmBeepSound, 2200);
}

function triggerAlarmBanner(medName, time) {
  let alertBox = document.getElementById("arogyaLiveAlarmBox");
  if (!alertBox) {
    alertBox = document.createElement("div");
    alertBox.id = "arogyaLiveAlarmBox";
    alertBox.style.cssText =
      "position:fixed;top:30px;left:50%;transform:translateX(-50%);z-index:9999999;background:#dc2626;color:#fff;padding:20px 24px;border-radius:16px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);font-family:sans-serif;text-align:center;min-width:300px;";
    document.body.appendChild(alertBox);
  }

  alertBox.innerHTML = `
    <div style="font-size:2rem;margin-bottom:5px;">🔔 ⏰</div>
    <strong style="font-size:1.2rem;display:block;margin-bottom:4px;">MEDICINE REMINDER (${escapeHtml(time)})</strong>
    <span>Time to take your medicine: <u>${escapeHtml(medName)}</u></span><br>
    <button onclick="this.parentElement.remove();stopActiveAlarm();" style="margin-top:15px;background:#fff;color:#dc2626;border:none;padding:8px 18px;border-radius:8px;cursor:pointer;font-weight:bold;">
      Dismiss / Done ✅
    </button>
  `;
}

function renderReminderCards(meds) {
  const targets = [
    document.getElementById("medListContainer"),
    document.getElementById("dashboardMedReminders")
  ].filter(Boolean);
  if (!targets.length) return;

  const html = !meds.length
    ? `<p class="sub-text text-muted">No active medicine alarms set.</p>`
    : meds
        .map(
          (m) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:8px;">
            <strong>💊 ${escapeHtml(m.medicineName || "")}</strong>
            <span style="font-size:0.82rem;color:#0d9488;">⏰ ${escapeHtml(String(m.scheduledTime || ""))}</span>
          </div>`
        )
        .join("");

  targets.forEach((el) => {
    el.innerHTML = html;
  });
}

function stopActiveAlarm() {
  clearInterval(alarmSoundLoop);
  alarmSoundLoop = null;
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  document.getElementById("arogyaLiveAlarmBox")?.remove();
  document.getElementById("dashboardReminderBanner")?.classList.add("hidden");
}

function showReminderBanner(msg) {
  const banner = document.getElementById("dashboardReminderBanner");
  const text = document.getElementById("dashboardReminderText");
  if (banner && text) {
    text.textContent = msg;
    banner.classList.remove("hidden");
  }
}

// 5. LIVE AI SYMPTOM EVALUATOR & CHATBOT (BACKEND :8080)

let backendWarmupStarted = false;
function warmUpAIBackend() {
  if (backendWarmupStarted) return;
  backendWarmupStarted = true;
  fetch(`${API_BASE}/health`, { method: "GET", cache: "no-store" }).catch(() => {});
}
document.addEventListener("DOMContentLoaded", warmUpAIBackend);

async function callBackendAI(endpoint, payload) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.response || data.error || `HTTP ${res.status}`);
  }
  return data.response || "Empty response from backend.";
}

async function streamBackendAI(endpoint, payload, onChunk) {
  let receivedAny = false;
  try {
    const res = await fetch(`${API_BASE}${endpoint}/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(payload)
    });
    const contentType = res.headers.get("content-type") || "";
    if (!res.ok || !res.body || !contentType.includes("text/event-stream")) {
      throw new Error(`Stream unavailable (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() || "";

      for (const block of blocks) {
        let eventName = "message";
        const dataLines = [];
        for (const line of block.split(/\r?\n/)) {
          if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trimStart());
          }
        }
        if (eventName === "done" || !dataLines.length) continue;

        const rawData = dataLines.join("\n");
        let chunk = rawData;
        try {
          const parsed = JSON.parse(rawData);
          if (typeof parsed === "string") {
            chunk = parsed;
          } else if (parsed && typeof parsed.chunk === "string") {
            chunk = parsed.chunk;
          }
        } catch (_) {}

        if (chunk) {
          receivedAny = true;
          fullText += chunk;
          if (onChunk) onChunk(fullText);
        }
      }
    }

    if (receivedAny) {
      return fullText;
    }
  } catch (err) {
    if (receivedAny) throw err;
  }

  const reply = await callBackendAI(endpoint, payload);
  if (onChunk) onChunk(reply);
  return reply;
}

async function handleAnalyze() {
  const inputEl = document.getElementById("symptomInput");
  const resultBox = document.getElementById("symptomResult");
  const symptoms = inputEl?.value.trim() || "";

  if (!symptoms) {
    alert("Kripya koi symptom enter karein!");
    return;
  }

  resultBox.classList.remove("hidden");
  resultBox.innerHTML = `<p class="sub-text">🤖 Live AI analysis chal raha hai...</p>`;
  let textEl = null;

  try {
    await streamBackendAI("/ai/analyze", { symptoms }, (fullText) => {
      if (!textEl) {
        resultBox.innerHTML = `
          <div id="symptomResultText" style="padding:14px;border-radius:12px;margin-top:12px;background:#f8fafc;border:1px solid #cbd5e1;white-space:pre-line;font-size:0.85rem;line-height:1.5;"></div>
          <div style="margin-top:10px;text-align:center;">
            <button onclick="openAIChatWithSymptom('${escapeHtml(symptoms)}')" class="btn btn-teal full-width" style="font-size:0.8rem;padding:8px;">
              💬 Continue in Arogya AI Chat
            </button>
          </div>
        `;
        textEl = document.getElementById("symptomResultText");
      }
      if (textEl) textEl.textContent = fullText;
    });
  } catch (err) {
    resultBox.innerHTML = `
      <div style="padding:12px;border-radius:10px;margin-top:12px;background:#fef2f2;color:#991b1b;border:1px solid #fca5a5;font-size:0.85rem;">
        ⚠️ Backend AI Error: ${escapeHtml(err.message)}
      </div>
    `;
  }
}

function appendSymptom(text) {
  const input = document.getElementById("symptomInputTab");
  if (!input) return;
  input.value = input.value ? `${input.value}, ${text}` : text;
}

async function analyzeSymptomsFromTab() {
  const input = document.getElementById("symptomInputTab");
  const resultBox = document.getElementById("symptomTabResult");
  const symptoms = input?.value.trim() || "";

  if (!symptoms) {
    alert("Please enter or select a symptom.");
    return;
  }

  resultBox.classList.remove("hidden");
  resultBox.innerHTML = `<p class="sub-text">🤖 Analyzing via Gemini backend...</p>`;
  let textEl = null;

  try {
    await streamBackendAI("/ai/analyze", { symptoms }, (fullText) => {
      if (!textEl) {
        resultBox.innerHTML = `
          <div id="symptomTabResultText" style="padding:15px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;white-space:pre-line;font-size:0.85rem;line-height:1.5;"></div>
        `;
        textEl = document.getElementById("symptomTabResultText");
      }
      if (textEl) textEl.textContent = fullText;
    });
    addRecordToTable({
      date: new Date().toISOString().split("T")[0],
      title: `Symptom Check: ${symptoms.slice(0, 60)}`,
      category: "Symptom Checkup",
      doctor: "Arogya AI",
      status: "Analyzed"
    });
  } catch (err) {
    resultBox.innerHTML = `<p style="color:#dc2626;font-size:0.85rem;">⚠️ ${escapeHtml(err.message)}</p>`;
  }
}

function openArogyaAIChat(symptomText = "") {
  const modal = document.getElementById("aiChatModal");
  if (!modal) return;
  warmUpAIBackend();
  modal.classList.remove("hidden");
  modal.scrollIntoView({ behavior: "smooth", block: "center" });

  if (symptomText) {
    const inputEl = document.getElementById("aiChatInput");
    if (inputEl) {
      inputEl.value = symptomText;
      sendUserChatMessage();
    }
  }
}

function openAIChatWithSymptom(symptomText) {
  openArogyaAIChat(`I am experiencing ${symptomText}. Give detailed guidance and red flags.`);
}

function closeAIChat() {
  document.getElementById("aiChatModal")?.classList.add("hidden");
}

async function sendUserChatMessage() {
  const chatInput = document.getElementById("aiChatInput");
  const chatHistory = document.getElementById("chatHistory");
  if (!chatInput || !chatHistory) return;

  const userText = chatInput.value.trim();
  if (!userText) return;

  const userMsgDiv = document.createElement("div");
  userMsgDiv.style.cssText =
    "background:#0d9488;color:#fff;padding:8px 12px;border-radius:8px;align-self:flex-end;max-width:85%;font-size:0.85rem;";
  userMsgDiv.textContent = userText;
  chatHistory.appendChild(userMsgDiv);

  chatInput.value = "";
  chatHistory.scrollTop = chatHistory.scrollHeight;

  const botDiv = document.createElement("div");
  botDiv.style.cssText =
    "background:#e2e8f0;color:#1e293b;padding:8px 12px;border-radius:8px;align-self:flex-start;max-width:85%;font-size:0.85rem;white-space:pre-line;";
  botDiv.textContent = "🤖 Thinking...";
  chatHistory.appendChild(botDiv);
  chatHistory.scrollTop = chatHistory.scrollHeight;

  try {
    await streamBackendAI(
      "/ai/chat",
      { message: userText, context: `User: ${currentUser || "Guest"}` },
      (fullText) => {
        botDiv.textContent = fullText;
        chatHistory.scrollTop = chatHistory.scrollHeight;
      }
    );
  } catch (err) {
    botDiv.style.background = "#fef2f2";
    botDiv.style.color = "#991b1b";
    botDiv.textContent = `⚠️ Backend AI Error: ${err.message}`;
  }
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

// 6. DISTANCE-SORTED LIVE GPS HOSPITAL FINDER


const FALLBACK_HOSPITAL_COORDS = {
  lat: 26.4018,
  lon: 75.8648,
  label: "Vanasthali / Niwai default area"
};

function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchHospitalsNear(lat, lon) {
  const query = `[out:json][timeout:15];(node["amenity"~"hospital|clinic"](around:10000,${lat},${lon});way["amenity"~"hospital|clinic"](around:10000,${lat},${lon}););out center 25;`;
  const mirrors = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];

  for (const url of mirrors) {
    try {
      const res = await fetch(url, { method: "POST", body: query });
      if (!res.ok) continue;
      const data = await res.json();
      const items = (data.elements || [])
        .map((el) => {
          const hLat = el.lat ?? el.center?.lat;
          const hLon = el.lon ?? el.center?.lon;
          if (hLat == null || hLon == null) return null;
          return {
            name: el.tags?.name || (el.tags?.amenity === "clinic" ? "Clinic" : "Hospital"),
            lat: hLat,
            lon: hLon,
            km: distanceKm(lat, lon, hLat, hLon)
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.km - b.km);
      if (items.length) return items.slice(0, 10);
    } catch (_) {}
  }

  const d = 0.08;
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=hospital&bounded=1&viewbox=${lon - d},${lat + d},${lon + d},${lat - d}&limit=10`;
  const r = await fetch(nomUrl);
  const rows = r.ok ? await r.json() : [];
  return rows
    .map((x) => ({
      name: x.display_name?.split(",")[0] || "Hospital",
      lat: Number(x.lat),
      lon: Number(x.lon),
      km: distanceKm(lat, lon, Number(x.lat), Number(x.lon))
    }))
    .sort((a, b) => a.km - b.km);
}

async function renderHospitalsAtLocation(lat, lon, statusNote, showRetry = false) {
  const out = document.getElementById("hospitalResults");
  if (!out) return;

  const gmaps = `https://www.google.com/maps/search/hospitals+near+me/@${lat},${lon},14z`;
  const topLink = `<a href="${gmaps}" target="_blank" rel="noopener noreferrer" class="btn btn-teal full-width" style="display:block;text-align:center;text-decoration:none;margin-bottom:10px;">Open Google Maps Near Me ↗</a>`;
  const retryBtn = showRetry
    ? `<button type="button" class="btn" style="background:#e2e8f0;margin-bottom:10px;" onclick="findNearbyHospitals()">🔄 Retry GPS Location</button>`
    : "";
  const noteHtml = `<p class="sub-text" style="color:#92400e;margin-bottom:8px;">${escapeHtml(statusNote)}</p>`;

  try {
    const list = await fetchHospitalsNear(lat, lon);
    if (!list.length) {
      out.innerHTML = `${noteHtml}${retryBtn}${topLink}<p class="sub-text">No OSM facilities returned for (${lat.toFixed(4)}, ${lon.toFixed(4)}).</p>`;
      return;
    }

    out.innerHTML =
      noteHtml +
      retryBtn +
      topLink +
      `<ul style="list-style:none;display:grid;gap:8px;">` +
      list
        .map(
          (h) => `
          <li style="padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;display:flex;justify-content:space-between;gap:8px;">
            <span><strong>${escapeHtml(h.name)}</strong> (${h.km.toFixed(1)} km)</span>
            <a href="https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lon}" target="_blank" rel="noopener noreferrer">Directions</a>
          </li>`
        )
        .join("") +
      `</ul>`;
  } catch (err) {
    out.innerHTML = `${noteHtml}${retryBtn}${topLink}<p class="sub-text" style="color:#dc2626;">Map lookup failed: ${escapeHtml(err.message)}</p>`;
  }
}

function findNearbyHospitals() {
  const out = document.getElementById("hospitalResults");
  if (!out) return;

  if (!navigator.geolocation) {
    renderHospitalsAtLocation(
      FALLBACK_HOSPITAL_COORDS.lat,
      FALLBACK_HOSPITAL_COORDS.lon,
      `Geolocation unsupported. Showing ${FALLBACK_HOSPITAL_COORDS.label}.`
    );
    return;
  }

  out.innerHTML = `<p class="sub-text">📡 Fetching GPS location...</p>`;

  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      await renderHospitalsAtLocation(
        coords.latitude,
        coords.longitude,
        "Using your live GPS location."
      );
    },
    async (err) => {
      const reason =
        err.code === 1
          ? "Browser location permission is blocked/denied (enable Location in site settings for exact GPS)."
          : err.code === 2
          ? "GPS signal unavailable."
          : "Location request timed out.";

      await renderHospitalsAtLocation(
        FALLBACK_HOSPITAL_COORDS.lat,
        FALLBACK_HOSPITAL_COORDS.lon,
        `${reason} Showing ${FALLBACK_HOSPITAL_COORDS.label}.`,
        true
      );
    },
    { enableHighAccuracy: true, timeout: 12000 }
  );
}

// 7. HEALTH RECORDS DATABASE ENGINE

function addRecordToTable(record) {
  const tableBody = document.getElementById("recordsTableBody");
  document.getElementById("emptyRow")?.remove();

  const row = document.createElement("tr");
  row.innerHTML = `
    <td>${escapeHtml(record.date)}</td>
    <td><strong>${escapeHtml(record.title)}</strong></td>
    <td><span class="badge badge-warning">${escapeHtml(record.category)}</span></td>
    <td>${escapeHtml(record.doctor)}</td>
    <td><span style="color:#16a34a;">● ${escapeHtml(record.status)}</span></td>
    <td><button class="btn btn-danger" style="padding:4px 8px;font-size:0.7rem;" onclick="deleteRecord(this)">Delete</button></td>
  `;

  if (tableBody) tableBody.prepend(row);
  saveRecordsToStorage();
}

function deleteRecord(btn) {
  btn.closest("tr")?.remove();
  saveRecordsToStorage();
}

function saveRecordsToStorage() {
  const rows = document.querySelectorAll("#recordsTableBody tr");
  const records = [];
  rows.forEach((row) => {
    if (row.id === "emptyRow") return;
    const cols = row.querySelectorAll("td");
    if (cols.length >= 5) {
      records.push({
        date: cols[0].innerText,
        title: cols[1].innerText,
        category: cols[2].innerText,
        doctor: cols[3].innerText,
        status: cols[4].innerText.replace(/^●\s*/, "")
      });
    }
  });
  localStorage.setItem("arogya_records", JSON.stringify(records));
}

function loadSavedRecords() {
  const saved = localStorage.getItem("arogya_records");
  if (!saved) return;
  const records = JSON.parse(saved);
  records.slice().reverse().forEach((rec) => addRecordToTable(rec));
}


// 8. BACKGROUND SLIDER & REAL NOTIFICATION SYSTEM


const backgroundImages = [
  "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=1920&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?q=80&w=1920&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?q=80&w=1920&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1505751172876-fa1923c5c528?q=80&w=1920&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?q=80&w=1920&auto=format&fit=crop"
];
let currentBgIndex = 0;

setInterval(() => {
  currentBgIndex = (currentBgIndex + 1) % backgroundImages.length;
  document.body.style.backgroundImage = `linear-gradient(135deg, rgba(15, 23, 42, 0.82) 0%, rgba(13, 148, 136, 0.75) 100%), url('${backgroundImages[currentBgIndex]}')`;
}, 5000);

function renderNotificationList(items) {
  const notifList = document.getElementById("notifList");
  const badge = document.getElementById("notifBadge");
  if (!notifList) return;

  if (!items.length) {
    notifList.innerHTML = `
      <li id="emptyNotifMsg" class="notif-item">
        <span class="notif-icon">ℹ️</span>
        <div>
          <strong>No alerts yet</strong>
          <p>Live medication alarms, hydration reminders, and updates will appear here.</p>
        </div>
      </li>`;
    unreadCount = 0;
    if (badge) {
      badge.innerText = "0";
      badge.classList.add("hidden");
    }
    return;
  }

  notifList.innerHTML = items
    .map(
      (n) => `
      <li class="notif-item ${n.unread ? "unread" : ""}">
        <span class="notif-icon">${escapeHtml(n.icon)}</span>
        <div>
          <strong>${escapeHtml(n.title)}</strong>
          <p>${escapeHtml(n.message)}</p>
          <small>${escapeHtml(n.time)}</small>
        </div>
      </li>`
    )
    .join("");

  unreadCount = items.filter((n) => n.unread).length;
  if (badge) {
    badge.innerText = String(unreadCount);
    badge.classList.toggle("hidden", unreadCount === 0);
  }
}

function loadSavedNotifications() {
  const saved = JSON.parse(localStorage.getItem(NOTIF_STORAGE_KEY) || "[]");
  renderNotificationList(saved);
}

function pushNotification(icon, title, message) {
  const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const saved = JSON.parse(localStorage.getItem(NOTIF_STORAGE_KEY) || "[]");
  saved.unshift({ icon, title, message, time: timeStr, unread: true });
  const trimmed = saved.slice(0, 25);
  localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(trimmed));

  let container = document.getElementById("toastContainer");
  if (!container) {
    container = document.createElement("div");
    container.id = "toastContainer";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = "toast-popup";
  toast.innerHTML = `
    <div class="toast-icon">${escapeHtml(icon)}</div>
    <div class="toast-content">
      <strong>${escapeHtml(title)}</strong>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
  container.appendChild(toast);
  setTimeout(() => toast.classList.add("show"), 50);

  const bellBtn = document.getElementById("notificationBtn");
  if (bellBtn) {
    bellBtn.classList.add("bell-ring");
    setTimeout(() => bellBtn.classList.remove("bell-ring"), 600);
  }

  renderNotificationList(trimmed);

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

function clearNotifBadge() {
  const saved = JSON.parse(localStorage.getItem(NOTIF_STORAGE_KEY) || "[]").map((n) => ({
    ...n,
    unread: false
  }));
  localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(saved));
  renderNotificationList(saved);
}

function toggleNotifications() {
  document.getElementById("notifDropdown")?.classList.toggle("hidden");
}

setInterval(() => {
  const now = new Date();
  const timeKey = `${now.getHours()}:${now.getMinutes()}`;
  if (triggeredWaterSlots.has(timeKey)) return;

  if (now.getHours() === 8 && now.getMinutes() === 0) {
    triggeredWaterSlots.add(timeKey);
    pushNotification("🥛", "Morning Hydration Alert", "Drink 500ml of warm water.");
  } else if (now.getHours() === 15 && now.getMinutes() === 0) {
    triggeredWaterSlots.add(timeKey);
    pushNotification("💧", "Afternoon Water Intake", "Drink a full glass of water.");
  } else if (now.getHours() === 19 && now.getMinutes() === 0) {
    triggeredWaterSlots.add(timeKey);
    pushNotification("🌙", "Evening Hydration Reminder", "Finish your daily water goal.");
  }
}, 30000);

// Sync Dashboard summary cards from localStorage
function refreshDashboardOverview() {
  const medBox = document.getElementById("dashboardMedSummary");
  const recBox = document.getElementById("dashboardRecordSummary");

  if (medBox) {
    const meds = JSON.parse(localStorage.getItem("arogya_meds") || localStorage.getItem("medications") || "[]");
    medBox.innerHTML = meds.length
      ? meds.slice(0, 3).map(m => `<div>• <strong>${escapeHtml(m.name || m.medicineName || "Medicine")}</strong> — ${escapeHtml(m.time || m.scheduledTime || "")}</div>`).join("")
      : "No active alarms scheduled.";
  }

  if (recBox) {
    const recs = JSON.parse(localStorage.getItem("arogya_records") || localStorage.getItem("healthRecords") || "[]");
    recBox.innerHTML = recs.length
      ? recs.slice(0, 3).map(r => `<div>• <strong>${escapeHtml(r.title || "Record")}</strong> (${escapeHtml(r.date || r.recordDate || "Recent")})</div>`).join("")
      : "No health records added yet.";
  }
}
document.addEventListener("DOMContentLoaded", refreshDashboardOverview);

function renderMarkdownLite(text = "") {
  const safe = String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return safe
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/^\s*[-*]\s+(.*)$/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>)/gs, "<ul style='margin:6px 0 6px 18px;'>$1</ul>")
    .replace(/\n/g, "<br>");
}

async function pingBackendStatus(elId = "backendStatusPill") {
  const el = document.getElementById(elId);
  if (!el) return;
  try {
    const res = await fetch("https://healthmate-1-xga2.onrender.com/api/ai/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symptoms: "ping" })
    });
    el.textContent = res.ok ? "AI API: Online" : "AI API: Check Key";
  } catch {
    el.textContent = "AI API: Offline";
  }
}