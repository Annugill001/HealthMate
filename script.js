// ==========================================
// AROGYA CLINICAL HEALTH ENGINE - MAIN SCRIPT
// ==========================================

// Global Alarm State
let activeAlarms = JSON.parse(localStorage.getItem('arogya_alarms')) || [];

document.addEventListener("DOMContentLoaded", function () {
  loadSavedRecords();
  
  // Enable Speech Audio Permission on First Click
  document.body.addEventListener('click', function() {
    if ('speechSynthesis' in window && window.speechSynthesis.speaking === false) {
      const silentUtterance = new SpeechSynthesisUtterance("");
      window.speechSynthesis.speak(silentUtterance);
    }
  }, { once: true });

  // Navigation Click Handlers
  const navItems = document.querySelectorAll('.nav-menu .nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', function(e) {
      e.preventDefault();
      navItems.forEach(nav => nav.classList.remove('active'));
      this.classList.add('active');

      const text = this.innerText.toLowerCase();
      if (text.includes("symptoms") || text.includes("emergency")) {
        openArogyaAIChat();
      }
    });
  });
});

// ==========================================
// 1. HEALTH SCORE CALCULATOR ENGINE
// ==========================================
function calculateHealthScore() {
  const checkboxes = document.querySelectorAll('.health-habit');
  const points = [15, 20, 20, 20, 15, 10];
  let totalScore = 0;

  checkboxes.forEach((cb, index) => {
    if (cb.checked) {
      totalScore += points[index];
    }
  });

  const scoreDisplay = document.getElementById('healthScoreDisplay');
  const badge = document.getElementById('healthScoreBadge');
  const overviewStatusText = document.getElementById('overviewStatusText');

  if (scoreDisplay) scoreDisplay.innerHTML = `${totalScore} <small>/100</small>`;

  if (badge && overviewStatusText) {
    if (totalScore < 40) {
      badge.innerText = "Poor";
      badge.className = "badge badge-warning";
      overviewStatusText.innerText = "Poor";
    } else if (totalScore < 70) {
      badge.innerText = "Fair";
      badge.className = "badge";
      badge.style.background = "#fef08a";
      badge.style.color = "#a16207";
      overviewStatusText.innerText = "Fair";
    } else if (totalScore < 90) {
      badge.innerText = "Good";
      badge.className = "badge badge-success";
      overviewStatusText.innerText = "Good";
    } else {
      badge.innerText = "Excellent 🌟";
      badge.className = "badge badge-success";
      badge.style.background = "#bbf7d0";
      badge.style.color = "#15803d";
      overviewStatusText.innerText = "Optimal";
    }
  }
}

// ==========================================
// 2. SLEEP TRACKER ENGINE
// ==========================================
let sleepStartTime = null;
let sleepInterval = null;

function startSleep() {
  if (sleepInterval) {
    alert("Sleep tracker is already active!");
    return;
  }

  sleepStartTime = new Date();
  const statusEl = document.getElementById('sleepStatusText');
  if (statusEl) statusEl.innerText = "Tracking active... Sleep well 😴";

  sleepInterval = setInterval(() => {
    const now = new Date();
    const diffMs = now - sleepStartTime;

    const secs = Math.floor((diffMs / 1000) % 60);
    const mins = Math.floor((diffMs / (1000 * 60)) % 60);
    const hrs = Math.floor((diffMs / (1000 * 60 * 60)));

    const pad = (num) => String(num).padStart(2, '0');
    const displayEl = document.getElementById('sleepTimerDisplay');
    if (displayEl) displayEl.innerText = `${pad(hrs)}h ${pad(mins)}m ${pad(secs)}s`;
  }, 1000);
}

function stopSleep() {
  if (!sleepStartTime) {
    alert("Please click 'Sleep Now' first before waking up!");
    return;
  }

  clearInterval(sleepInterval);
  sleepInterval = null;

  const timerEl = document.getElementById('sleepTimerDisplay');
  const totalTime = timerEl ? timerEl.innerText : "00h 00m 00s";
  
  const statusEl = document.getElementById('sleepStatusText');
  if (statusEl) statusEl.innerText = `Last Session Logged: ${totalTime}`;
  
  addRecordToTable({
    date: new Date().toISOString().split('T')[0],
    title: `Sleep Session: ${totalTime}`,
    category: "Symptom Checkup",
    doctor: "Arogya Sleep Tracker",
    status: "Verified Log"
  });

  sleepStartTime = null;
  alert(`Good morning! Sleep session saved: ${totalTime}`);
}

// ==========================================
// 3. VOICE, SOUND & POPUP MEDICATION ALARM SYSTEM (FIXED)
// ==========================================

// Request Browser Notification Permission on Load
if ("Notification" in window && Notification.permission !== "granted") {
  Notification.requestPermission();
}

function addMedicationAlarm() {
  const medName = prompt("Enter Medicine Name (e.g. Paracetamol):");
  if (!medName) return;

  let timeInput = prompt("Enter Time in HH:MM 24-Hour Format (e.g. 14:30 for 2:30 PM):");
  if (!timeInput || !timeInput.includes(":")) {
    alert("Invalid time format! Please enter in HH:MM format (e.g., 20:30).");
    return;
  }

  // Format time properly (Ensure HH:MM)
  const parts = timeInput.trim().split(':');
  const formattedTime = `${String(parts[0]).padStart(2, '0')}:${String(parts[1]).padStart(2, '0')}`;

  const alarmObj = { name: medName, time: formattedTime, triggered: false };
  
  activeAlarms = JSON.parse(localStorage.getItem('arogya_alarms')) || [];
  activeAlarms.push(alarmObj);
  localStorage.setItem('arogya_alarms', JSON.stringify(activeAlarms));

  addRecordToTable({
    date: new Date().toISOString().split('T')[0],
    title: `Medicine Alarm: ${medName} at ${formattedTime}`,
    category: "Prescription",
    doctor: "User Alarm",
    status: "Alarm Active ⏰"
  });

  alert(`⏰ Alarm successfully set for ${medName} at ${formattedTime}!\n\nNote: Please keep this tab open for the alarm to trigger.`);
}

// Continuous Alarm Checker (Runs every 1 second)
setInterval(() => {
  const now = new Date();
  const currentHours = String(now.getHours()).padStart(2, '0');
  const currentMinutes = String(now.getMinutes()).padStart(2, '0');
  const currentTimeString = `${currentHours}:${currentMinutes}`;

  activeAlarms = JSON.parse(localStorage.getItem('arogya_alarms')) || [];

  activeAlarms.forEach((alarm) => {
    if (alarm.time === currentTimeString && !alarm.triggered) {
      alarm.triggered = true;
      localStorage.setItem('arogya_alarms', JSON.stringify(activeAlarms));
      
      // 1. Play Beep Sound
      playAlarmBeepSound();

      // 2. Voice Alert
      const messageText = `Attention! It is time to take your medicine, ${alarm.name}!`;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel(); // Reset audio queue
        const speech = new SpeechSynthesisUtterance(messageText);
        speech.rate = 0.9;
        window.speechSynthesis.speak(speech);
      }

      // 3. Visual On-Screen Alert
      triggerAlarmBanner(alarm.name, alarm.time);

      // 4. Desktop System Notification (if allowed)
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("⏰ Medicine Reminder!", {
          body: `Time to take your medicine: ${alarm.name}`,
          icon: "https://cdn-icons-png.flaticon.com/512/883/883407.png"
        });
      }
    }
  });
}, 1000);

// Audio Synthesizer for Alarm Beep
function playAlarmBeepSound() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, audioCtx.currentTime); // 880Hz Beep
    gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 1.5); // Play for 1.5 seconds
  } catch (e) {
    console.log("Audio play blocked by browser Policy:", e);
  }
}

// Visual Alarm Popup Box
function triggerAlarmBanner(medName, time) {
  let alertBox = document.getElementById('arogyaLiveAlarmBox');
  if (!alertBox) {
    alertBox = document.createElement('div');
    alertBox.id = 'arogyaLiveAlarmBox';
    alertBox.style.position = 'fixed';
    alertBox.style.top = '30px';
    alertBox.style.left = '50%';
    alertBox.style.transform = 'translateX(-50%)';
    alertBox.style.zIndex = '9999999';
    alertBox.style.background = '#dc2626';
    alertBox.style.color = '#ffffff';
    alertBox.style.padding = '20px 24px';
    alertBox.style.borderRadius = '16px';
    alertBox.style.boxShadow = '0 25px 50px -12px rgba(0, 0, 0, 0.5)';
    alertBox.style.fontFamily = 'sans-serif';
    alertBox.style.textAlign = 'center';
    alertBox.style.minWidth = '300px';
    alertBox.style.animation = 'bounce 0.5s infinite alternate';
    document.body.appendChild(alertBox);
  }

  alertBox.innerHTML = `
    <div style="font-size: 2rem; margin-bottom: 5px;">🔔 ⏰</div>
    <strong style="font-size: 1.2rem; display: block; margin-bottom: 4px;">MEDICINE REMINDER (${time})</strong>
    <span style="font-size: 1rem;">Time to take your medicine: <u>${medName}</u></span><br>
    <button onclick="this.parentElement.remove()" style="margin-top:15px; background:#ffffff; color:#dc2626; border:none; padding:8px 18px; border-radius:8px; cursor:pointer; font-weight:bold; font-size: 0.9rem; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
      Dismiss / Done ✅
    </button>
  `;
}
// ==========================================
// 4. SYMPTOM EVALUATOR ENGINE
// ==========================================
function handleAnalyze() {
  const inputEl = document.getElementById('symptomInput');
  const input = inputEl ? inputEl.value.trim() : "";
  const resultBox = document.getElementById('symptomResult');

  if (!input) {
    alert("Please enter your symptoms first.");
    return;
  }

  const inputLower = input.toLowerCase();
  let condition = "General Malaise / Daily Fatigue";
  let severity = "Mild Risk";
  let badgeClass = "badge-success";
  let explanation = "Could be caused by mild dehydration, poor sleep quality, or daily exertion.";

  if (inputLower.includes("chest pain") || inputLower.includes("breath")) {
    condition = "Cardiovascular / Respiratory Strain";
    severity = "Severe Risk 🚨";
    badgeClass = "badge-danger";
    explanation = "Critical physiological marker. Requires immediate emergency consultation.";
  } else if (inputLower.includes("fever") || inputLower.includes("chills") || inputLower.includes("cough")) {
    condition = "Viral / Bacterial Defense Trigger";
    severity = "Moderate Risk";
    badgeClass = "badge-warning";
    explanation = "Immune response activated. Temperature regulation and hydration needed.";
  } else if (inputLower.includes("headache") || inputLower.includes("migraine")) {
    condition = "Vascular / Tension Headache";
    severity = "Mild-Moderate";
    badgeClass = "badge-warning";
    explanation = "Linked to ocular stress, dehydration, or stress response.";
  }

  if (resultBox) {
    resultBox.classList.remove('hidden');
    resultBox.style.marginTop = "12px";
    resultBox.style.padding = "12px";
    resultBox.style.background = "#f8fafc";
    resultBox.style.border = "1px solid #cbd5e1";
    resultBox.style.borderRadius = "8px";

    resultBox.innerHTML = `
      <div style="font-size: 0.85rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
          <strong style="color: #0f172a;">🔎 Physiological Profiling</strong>
          <span class="badge ${badgeClass}">${severity}</span>
        </div>
        <p style="margin: 4px 0;"><strong>Possible Underlying Issue:</strong> ${condition}</p>
        <p style="color: #475569; margin-bottom: 10px; font-size:0.8rem;">${explanation}</p>

        <div style="display: flex; gap: 8px;">
          <button class="btn btn-teal" style="flex:1; font-size: 0.75rem; padding: 6px;" onclick="openArogyaAIChat('${input}')">
            💬 Get Home Remedies & AI Guidance
          </button>
          <button class="btn btn-primary" style="flex:1; font-size: 0.75rem; padding: 6px;" onclick="saveSymptomRecord('${condition}', '${severity}')">
            💾 Save to Records
          </button>
        </div>
      </div>
    `;
  }
}

function saveSymptomRecord(condition, severity) {
  addRecordToTable({
    date: new Date().toISOString().split('T')[0],
    title: `Symptom Profile: ${condition}`,
    category: "Symptom Checkup",
    doctor: "Arogya Engine",
    status: severity
  });
  alert("✅ Health assessment saved to database!");
}

// ==========================================
// 5. ANYWHERE DYNAMIC LIVE GPS HOSPITAL FINDER
// ==========================================
async function findNearbyHospitals() {
  const container = document.getElementById('hospitalResults');
  if (!container) return;

  container.innerHTML = "<p class='sub-text'>📡 Fetching your exact GPS Live Location...</p>";

  if (!("geolocation" in navigator)) {
    container.innerHTML = "<p class='sub-text' style='color:#ef4444;'>Geolocation is not supported by your browser.</p>";
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;

      container.innerHTML = "<p class='sub-text'>📍 GPS Lock Acquired! Searching hospitals in your area...</p>";

      try {
        const apiQueryUrl = `https://nominatim.openstreetmap.org/search?format=json&q=hospital&limit=6&bounded=1&viewbox=${lon - 0.15},${lat + 0.15},${lon + 0.15},${lat - 0.15}`;
        
        const response = await fetch(apiQueryUrl);
        const data = await response.json();

        if (data && data.length > 0) {
          let html = '<div style="max-height: 250px; overflow-y: auto; margin-top: 10px;">';
          data.forEach((place, index) => {
            const name = place.display_name.split(',')[0] || `Nearby Medical Center #${index + 1}`;
            const address = place.display_name.split(',').slice(1, 4).join(',');
            const googleMapUrl = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;

            html += `
              <div style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; margin-bottom: 8px; background: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                <strong style="color: #0d9488; font-size: 0.9rem;">🏥 ${name}</strong><br>
                <small class="sub-text" style="display:block; color:#64748b; margin: 3px 0;">📍 ${address || 'Location detected near your GPS'}</small>
                <a href="${googleMapUrl}" target="_blank" style="color: #0284c7; font-size: 0.78rem; font-weight: 600; text-decoration: none; display:inline-block; margin-top:4px;">
                  🧭 Get Live Driving Directions ↗
                </a>
              </div>
            `;
          });
          html += '</div>';
          container.innerHTML = html;
        } else {
          renderFallbackHospitalSearch(container, lat, lon);
        }
      } catch (err) {
        renderFallbackHospitalSearch(container, lat, lon);
      }
    },
    (error) => {
      container.innerHTML = `
        <div style="padding: 10px; background: #fef2f2; border: 1px solid #fca5a5; border-radius: 8px; margin-top:8px;">
          <p class='sub-text' style='color: #991b1b; margin-bottom: 6px;'>⚠️ GPS Location Access Denied.</p>
          <small style="color: #475569;">Please allow location permissions in your browser to detect hospitals near you.</small>
        </div>
      `;
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

function renderFallbackHospitalSearch(container, lat, lon) {
  const directMapsUrl = `https://www.google.com/maps/search/hospitals+near+me/@${lat},${lon},14z`;
  container.innerHTML = `
    <div style="padding: 12px; background: #f0fdf4; border: 1px solid #86efac; border-radius: 8px; margin-top:10px;">
      <p class='sub-text' style='color: #166534; font-weight:600; margin-bottom: 8px;'>📍 Live Location Detected (${lat.toFixed(3)}, ${lon.toFixed(3)})</p>
      <a href="${directMapsUrl}" target="_blank" class="btn btn-teal full-width" style="display:block; text-align:center; text-decoration:none; font-size:0.85rem; padding: 8px;">
        🏥 View All Live Hospitals Near You on Google Maps
      </a>
    </div>
  `;
}

// ==========================================
// 6. HEALTH RECORDS DATABASE ENGINE
// ==========================================
const recordForm = document.getElementById('recordForm');
if (recordForm) {
  recordForm.addEventListener('submit', function(e) {
    e.preventDefault();
    const title = document.getElementById('recordTitle').value;
    const category = document.getElementById('recordCategory').value;
    const doctor = document.getElementById('doctorName').value || "Self Logged";

    addRecordToTable({
      date: new Date().toISOString().split('T')[0],
      title: title,
      category: category,
      doctor: doctor,
      status: "Verified Log"
    });

    document.getElementById('recordTitle').value = '';
    document.getElementById('doctorName').value = '';
  });
}

function addRecordToTable(record) {
  const tableBody = document.getElementById('recordsTableBody');
  const emptyRow = document.getElementById('emptyRow');

  if (emptyRow) emptyRow.remove();

  const row = document.createElement('tr');
  row.innerHTML = `
    <td>${record.date}</td>
    <td><strong>${record.title}</strong></td>
    <td><span class="badge badge-warning">${record.category}</span></td>
    <td>${record.doctor}</td>
    <td><span style="color: #16a34a;">● ${record.status}</span></td>
    <td><button class="btn btn-danger" style="padding: 4px 8px; font-size: 0.7rem;" onclick="deleteRecord(this)">Delete</button></td>
  `;

  if (tableBody) tableBody.prepend(row);
  saveRecordsToStorage();
}

function deleteRecord(btn) {
  btn.closest('tr').remove();
  saveRecordsToStorage();
}

function saveRecordsToStorage() {
  const rows = document.querySelectorAll('#recordsTableBody tr');
  const records = [];
  rows.forEach(row => {
    if (row.id === 'emptyRow') return;
    const cols = row.querySelectorAll('td');
    if (cols.length >= 5) {
      records.push({
        date: cols[0].innerText,
        title: cols[1].innerText,
        category: cols[2].innerText,
        doctor: cols[3].innerText,
        status: cols[4].innerText
      });
    }
  });
  localStorage.setItem('arogya_records', JSON.stringify(records));
}

function loadSavedRecords() {
  const saved = localStorage.getItem('arogya_records');
  if (saved) {
    const records = JSON.parse(saved);
    records.reverse().forEach(rec => addRecordToTable(rec));
  }
}

// ==========================================
// 7. AROGYA AI CHATBOT CONSULTANT ENGINE
// ==========================================
function openArogyaAIChat(symptomText = "") {
  const modal = document.getElementById('aiChatModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.scrollIntoView({ behavior: 'smooth', block: 'center' });

    if (symptomText && typeof symptomText === 'string') {
      const inputEl = document.getElementById('aiChatInput');
      if (inputEl) {
        inputEl.value = symptomText;
        sendUserChatMessage();
      }
    }
  }
}

function closeAIChat() {
  const modal = document.getElementById('aiChatModal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

function sendUserChatMessage() {
  const inputEl = document.getElementById('aiChatInput');
  const chatHistory = document.getElementById('chatHistory');
  if (!inputEl || !chatHistory) return;

  const userMsg = inputEl.value.trim();
  if (!userMsg) return;

  const userDiv = document.createElement('div');
  userDiv.style.alignSelf = "flex-end";
  userDiv.style.background = "#0d9488";
  userDiv.style.color = "#ffffff";
  userDiv.style.padding = "8px 12px";
  userDiv.style.borderRadius = "8px";
  userDiv.style.maxWidth = "85%";
  userDiv.innerText = userMsg;
  chatHistory.appendChild(userDiv);

  inputEl.value = "";
  chatHistory.scrollTop = chatHistory.scrollHeight;

  setTimeout(() => {
    const lower = userMsg.toLowerCase();
    let detailedHTML = "";

    if (lower.includes("fever") || lower.includes("temperature") || lower.includes("bukhar")) {
      detailedHTML = `
        🤖 <strong>Clinical Evaluation & Remedies for Fever:</strong><br><br>
        🌿 <strong>Home Remedies:</strong><br>
        &nbsp;&nbsp;1. <strong>Tulsi Kadha:</strong> Drink warm twice daily.<br>
        &nbsp;&nbsp;2. <strong>Cold Sponge:</strong> Apply on forehead.<br>
        &nbsp;&nbsp;3. <strong>Hydration:</strong> Drink plenty of warm water or ORS.
      `;
    } else if (lower.includes("headache") || lower.includes("migraine") || lower.includes("sir dard")) {
      detailedHTML = `
        🤖 <strong>Clinical Evaluation & Remedies for Headache:</strong><br><br>
        🌿 <strong>Home Remedies:</strong><br>
        &nbsp;&nbsp;1. Drink 2 glasses of water.<br>
        &nbsp;&nbsp;2. Apply cold compress on forehead.<br>
        &nbsp;&nbsp;3. Rest in a dim, silent room.
      `;
    } else {
      detailedHTML = `
        🤖 <strong>Clinical Evaluation for "${userMsg}":</strong><br><br>
        🌿 <strong>Recovery Protocol:</strong><br>
        &nbsp;&nbsp;1. Get proper rest (7-8 hours).<br>
        &nbsp;&nbsp;2. Stay hydrated.<br>
        &nbsp;&nbsp;3. Consult a physician if symptoms persist.
      `;
    }

    const aiDiv = document.createElement('div');
    aiDiv.style.background = "#e2e8f0";
    aiDiv.style.color = "#0f172a";
    aiDiv.style.padding = "10px 12px";
    aiDiv.style.borderRadius = "8px";
    aiDiv.style.maxWidth = "88%";
    aiDiv.style.lineHeight = "1.4";
    aiDiv.innerHTML = detailedHTML;
    chatHistory.appendChild(aiDiv);

    chatHistory.scrollTop = chatHistory.scrollHeight;
  }, 600);
}