// ==========================================================================
// AROGYA HEALTH DASHBOARD SYSTEM - MAIN ENGINE
// ==========================================================================

// Global App State Variables
let currentUser = localStorage.getItem('arogya_logged_user') || null;
let activeAlarms = JSON.parse(localStorage.getItem('arogya_alarms')) || [];
let sleepTicker = null;

// ==========================================================================
// 1. AUTHENTICATION & SESSION MANAGEMENT
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    if (currentUser) {
        showDashboardView();
    }
});

function switchAuthTab(type) {
    const loginTab = document.getElementById('tab-login');
    const signupTab = document.getElementById('tab-signup');
    const loginForm = document.getElementById('form-login');
    const signupForm = document.getElementById('form-signup');

    if (loginTab) loginTab.classList.toggle('active', type === 'login');
    if (signupTab) signupTab.classList.toggle('active', type === 'signup');
    if (loginForm) loginForm.classList.toggle('hidden', type !== 'login');
    if (signupForm) signupForm.classList.toggle('hidden', type !== 'signup');
}

function handleAuthSubmit(event, type) {
    event.preventDefault();
    let username = "";

    if (type === 'login') {
        username = document.getElementById('login-username').value.trim();
        if (!username) username = "Annu";
        alert(`Welcome back, ${username}! 👋`);
    } 
    else if (type === 'signup') {
        const fullName = document.getElementById('signup-username').value.trim();
        const pass = document.getElementById('signup-password').value;
        const confirmPass = document.getElementById('signup-confirm-password').value;

        // Strict Password Match Check
        if (pass !== confirmPass) {
            alert("⚠️ Passwords do not match!\nPlease make sure both passwords are same.");
            return; // Stops account creation
        }

        username = fullName || "Annu";
        alert(`🎉 Account Created Successfully!\n\nWelcome to Arogya, ${username}!`);
    }

    // Save user state in local storage
    currentUser = username;
    localStorage.setItem('arogya_logged_user', currentUser);

    showDashboardView();
}

function showDashboardView() {
    const authWrapper = document.getElementById('auth-container');
    const dashboard = document.querySelector('.dashboard-container');

    if (authWrapper) authWrapper.style.display = "none";
    if (dashboard) dashboard.style.display = "flex";

    // Update profile displays
    document.querySelectorAll('.username, #user-display').forEach(el => {
        el.innerText = currentUser;
    });
}

function logoutUser() {
    localStorage.removeItem('arogya_logged_user');
    location.reload();
}

// ==========================================================================
// 2. CORE DASHBOARD & HABIT SCORE ENGINE
// ==========================================================================

document.addEventListener("DOMContentLoaded", function () {
  loadSavedRecords();
  checkActiveSleepState();

  // Request Browser Notification Permission on Load
  if ("Notification" in window && Notification.permission !== "granted") {
    Notification.requestPermission();
  }

  // Enable Speech Audio Permission on First Interaction
  document.body.addEventListener('click', function() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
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

// ==========================================================================
// 3. LIVE SLEEP TRACKER ENGINE
// ==========================================================================

function checkActiveSleepState() {
    const startTimeStr = localStorage.getItem('arogya_sleep_start');
    
    if (startTimeStr) {
        runLiveSleepClock();
        const statusText = document.getElementById('sleepStatusText');
        if (statusText) {
            statusText.innerText = "😴 Sleep Tracking Active...";
            statusText.style.color = "#0d9488";
        }
    }
}

function startSleep() {
    const existingSession = localStorage.getItem('arogya_sleep_start');
    
    if (existingSession) {
        alert("😴 Sleep timer is already running!\nClick 'Wake Up 🌅' when you wake up.");
        return;
    }

    const now = new Date().getTime();
    localStorage.setItem('arogya_sleep_start', now.toString());
    
    runLiveSleepClock();

    const statusText = document.getElementById('sleepStatusText');
    if (statusText) {
        statusText.innerText = "😴 Sleep Tracking Active...";
        statusText.style.color = "#0d9488";
    }

    alert("🌙 Sleep timer started! Good night.");
}

function stopSleep() {
    const startTimeStr = localStorage.getItem('arogya_sleep_start');
    
    if (!startTimeStr) {
        alert("☀️ No active sleep session found!\nClick 'Sleep Now 😴' first to start tracking.");
        return;
    }

    const startTimestamp = parseInt(startTimeStr, 10);
    const endTimestamp = new Date().getTime();
    
    clearInterval(sleepTicker);
    sleepTicker = null;
    localStorage.removeItem('arogya_sleep_start');

    const diffInMs = endTimestamp - startTimestamp;
    const totalSeconds = Math.floor(diffInMs / 1000);
    const totalMinutes = Math.floor(totalSeconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const secs = totalSeconds % 60;

    const decimalHours = parseFloat((hours + (mins / 60) + (secs / 3600)).toFixed(2));

    let rating = "Poor 🔴";
    let advice = "Insufficient sleep. Try to complete 7-8 hours for muscle & neural recovery.";
    
    if (decimalHours >= 7 && decimalHours <= 9) {
        rating = "Excellent 🟢";
        advice = "Perfect sleep duration! Your biological recovery and circadian rhythm are optimal.";
    } else if (decimalHours >= 6 && decimalHours < 7) {
        rating = "Good 🟡";
        advice = "Fair sleep amount. Try getting 30-60 mins more sleep tonight.";
    } else if (decimalHours > 9) {
        rating = "Over-sleeping 🟡";
        advice = "Slightly elevated sleep duration. Aim for around 7.5 to 8 hours.";
    }

    const timerDisplay = document.getElementById('sleepTimerDisplay');
    const statusText = document.getElementById('sleepStatusText');

    if (timerDisplay) timerDisplay.innerText = "00h 00m 00s";
    
    const formattedDuration = `${hours}h ${mins}m ${secs}s`;
    if (statusText) {
        statusText.innerText = `Last Logged: ${formattedDuration} (${rating})`;
        statusText.style.color = "#64748b";
    }

    // Auto-Save Record (Fixed function name)
    addRecordToTable({
        date: new Date().toISOString().split('T')[0],
        title: `Sleep Log: ${formattedDuration} (${rating})`,
        category: "Sleep Tracker",
        doctor: "Arogya Auto System",
        status: "Completed"
    });

    alert(`☀️ Good Morning!\n\n⏱️ Total Sleep Duration: ${formattedDuration}\n📊 Sleep Quality: ${rating}\n\n💡 Health Tip: ${advice}`);
}

function runLiveSleepClock() {
    if (sleepTicker) clearInterval(sleepTicker);
    updateClockDisplay();
    sleepTicker = setInterval(updateClockDisplay, 1000);
}

function updateClockDisplay() {
    const startTimeStr = localStorage.getItem('arogya_sleep_start');
    if (!startTimeStr) {
        clearInterval(sleepTicker);
        return;
    }

    const startTimestamp = parseInt(startTimeStr, 10);
    const currentTimestamp = new Date().getTime();
    
    const diffMs = currentTimestamp - startTimestamp;
    const totalSecs = Math.floor(diffMs / 1000);

    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    const formattedTime = `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;

    const timerDisplay = document.getElementById('sleepTimerDisplay');
    if (timerDisplay) {
        timerDisplay.innerText = formattedTime;
    }
}

// ==========================================================================
// 4. MEDICATION ALARM SYSTEM
// ==========================================================================

function addMedicationAlarm() {
  const medName = prompt("Enter Medicine Name (e.g. Paracetamol):");
  if (!medName) return;

  let timeInput = prompt("Enter Time in HH:MM 24-Hour Format (e.g. 14:30 for 2:30 PM):");
  if (!timeInput || !timeInput.includes(":")) {
    alert("Invalid time format! Please enter in HH:MM format (e.g., 20:30).");
    return;
  }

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
      
      playAlarmBeepSound();

      const messageText = `Attention! It is time to take your medicine, ${alarm.name}!`;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const speech = new SpeechSynthesisUtterance(messageText);
        speech.rate = 0.9;
        window.speechSynthesis.speak(speech);
      }

      triggerAlarmBanner(alarm.name, alarm.time);

      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("⏰ Medicine Reminder!", {
          body: `Time to take your medicine: ${alarm.name}`,
          icon: "https://cdn-icons-png.flaticon.com/512/883/883407.png"
        });
      }
    }
  });
}, 1000);

function playAlarmBeepSound() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 1.5);
  } catch (e) {
    console.log("Audio play blocked by browser Policy:", e);
  }
}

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
    document.body.appendChild(alertBox);
  }

  alertBox.innerHTML = `
    <div style="font-size: 2rem; margin-bottom: 5px;">🔔 ⏰</div>
    <strong style="font-size: 1.2rem; display: block; margin-bottom: 4px;">MEDICINE REMINDER (${time})</strong>
    <span style="font-size: 1rem;">Time to take your medicine: <u>${medName}</u></span><br>
    <button onclick="this.parentElement.remove()" style="margin-top:15px; background:#ffffff; color:#dc2626; border:none; padding:8px 18px; border-radius:8px; cursor:pointer; font-weight:bold; font-size: 0.9rem;">
      Dismiss / Done ✅
    </button>
  `;
}

// ==========================================================================
// 5. SYMPTOM EVALUATOR ENGINE
// ==========================================================================

// Enhanced Symptom Analyzer Engine with Direct AI Bot Trigger
function handleAnalyze() {
  const input = document.getElementById('symptomInput').value.trim();
  const resultBox = document.getElementById('symptomResult');

  if (!input) {
    alert("Kripya koi symptom enter karein!");
    return;
  }

  const query = input.toLowerCase();
  let severity = "";
  let severityClass = "";
  let reasons = [];
  let advice = "";

  // Emergency / High Risk Symptoms
  if (query.includes('chest pain') || query.includes('breath') || query.includes('heart') || query.includes('faint') || query.includes('paralysis')) {
    severity = "🔴 CRITICAL / HIGH DANGER LEVEL";
    severityClass = "background: #fee2e2; color: #991b1b; border: 1px solid #f87171;";
    reasons = [
      "Cardiovascular Emergency (Heart Strain / Attack)",
      "Acute Respiratory Distress (Severe Lung Condition)",
      "Neurological Impairment (Sudden Blood Pressure Drop / Stroke Risk)"
    ];
    advice = "🚨 <strong>Immediate Action Required:</strong> Kripya bina der kiye turant nearest Hospital ya Emergency Duty Doctor se contact karein!";
  } 
  // Moderate Symptoms
  else if (query.includes('fever') || query.includes('cough') || query.includes('vomit') || query.includes('diarrhea') || query.includes('headache')) {
    severity = "🟡 MODERATE RISK LEVEL";
    severityClass = "background: #fef3c7; color: #92400e; border: 1px solid #fcd34d;";
    reasons = [
      "Viral / Bacterial Infection (Flu, Typhoid, Dengue)",
      "Dehydration, Fatigue, ya Extreme Stress",
      "Seasonal Exposure / Gastric Upset"
    ];
    advice = "💊 <strong>Next Step:</strong> Rest karein, ORS/Paani jyada piyein. Agar 24-48 ghante me aaram na mile to Physician ko dikhayein.";
  } 
  // Mild Symptoms
  else {
    severity = "🟢 LOW RISK / MILD DANGER";
    severityClass = "background: #dcfce7; color: #166534; border: 1px solid #86efac;";
    reasons = [
      "Minor Physical Fatigue / Muscle Strain",
      "Mild Lack of Sleep ya Hydration Issue",
      "Normal Body Reaction"
    ];
    advice = "🌿 <strong>Next Step:</strong> Sufficient sleep lein, hydrated rahein aur light diet follow karein.";
  }

  // Display Result UI with AI Bot CTA Button
  resultBox.classList.remove('hidden');
  resultBox.innerHTML = `
    <div style="padding: 14px; border-radius: 12px; margin-top: 12px; ${severityClass}">
      <strong style="font-size: 0.95rem; display: block; margin-bottom: 6px;">${severity}</strong>
      
      <p style="margin: 6px 0; font-weight: 600; font-size: 0.85rem;">🤔 Primary Probable Reasons:</p>
      <ul style="margin-left: 18px; font-size: 0.8rem; line-height: 1.4;">
        ${reasons.map(r => `<li>${r}</li>`).join('')}
      </ul>
      
      <div style="margin-top: 10px; font-size: 0.8rem; padding-top: 8px; border-top: 1px dashed rgba(0,0,0,0.15);">
        ${advice}
      </div>
    </div>

    <!-- 🤖 DYNAMIC AI BOT CTA LINK -->
    <div style="margin-top: 12px; padding: 10px; background: rgba(13, 148, 136, 0.1); border: 1px dashed #0d9488; border-radius: 10px; text-align: center;">
      <p style="font-size: 0.8rem; color: #0f766e; margin-bottom: 6px; font-weight: 600;">
        🤖 Need deep medical advice or customized diet & home remedies?
      </p>
      <button onclick="openAIChatWithSymptom('${input.replace(/'/g, "\\'")}')" class="btn btn-teal full-width" style="font-size: 0.8rem; padding: 8px;">
        💬 Chat with Arogya AI Bot for More Details
      </button>
    </div>
  `;
}

// Helper Function to Open AI Chatbot and Auto-Fill User Query
function openAIChatWithSymptom(symptomText) {
  // Open Modal
  const modal = document.getElementById('aiChatModal');
  if (modal) {
    modal.classList.remove('hidden');
  }

  // Focus and Fill Input Field
  const chatInput = document.getElementById('aiChatInput');
  if (chatInput) {
    chatInput.value = `I am experiencing ${symptomText}. Can you give me more detailed health guidance and precautions?`;
    chatInput.focus();
  }
}

// ==========================================================================
// 6. LIVE GPS HOSPITAL FINDER
// ==========================================================================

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
              <div style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; margin-bottom: 8px; background: #ffffff;">
                <strong style="color: #0d9488; font-size: 0.9rem;">🏥 ${name}</strong><br>
                <small class="sub-text" style="display:block; color:#64748b; margin: 3px 0;">📍 ${address || 'Location detected near your GPS'}</small>
                <a href="${googleMapUrl}" target="_blank" style="color: #0284c7; font-size: 0.78rem; font-weight: 600; text-decoration: none;">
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

// ==========================================================================
// 7. HEALTH RECORDS DATABASE ENGINE
// ==========================================================================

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

// ==========================================================================
// 8. AROGYA AI CHATBOT CONSULTANT ENGINE
// ==========================================================================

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

// AI Chatbot Logic - Generates Structured, Reassuring English Advice
function sendUserChatMessage() {
  const chatInput = document.getElementById('aiChatInput');
  const chatHistory = document.getElementById('chatHistory');

  if (!chatInput || !chatHistory) return;

  const userText = chatInput.value.trim();
  if (!userText) return;

  // 1. Append User Message
  const userMsgDiv = document.createElement('div');
  userMsgDiv.style.cssText = "background: #0d9488; color: white; padding: 8px 12px; border-radius: 8px; align-self: flex-end; max-width: 85%; font-size: 0.85rem;";
  userMsgDiv.innerText = userText;
  chatHistory.appendChild(userMsgDiv);

  // Clear Input
  chatInput.value = '';
  chatHistory.scrollTop = chatHistory.scrollHeight;

  // 2. Simulate AI Thinking...
  const botLoadingDiv = document.createElement('div');
  botLoadingDiv.style.cssText = "background: #e2e8f0; color: #334155; padding: 8px 12px; border-radius: 8px; align-self: flex-start; max-width: 85%; font-size: 0.85rem;";
  botLoadingDiv.innerText = "🤖 Analyzing your symptoms...";
  chatHistory.appendChild(botLoadingDiv);
  chatHistory.scrollTop = chatHistory.scrollHeight;

  // 3. Generate Reassuring Bot Reply
  setTimeout(() => {
    botLoadingDiv.innerHTML = `
      <div style="font-family: sans-serif; line-height: 1.4; color: #1e293b;">
        <p style="font-weight: 700; color: #0d9488; margin-bottom: 6px;">
          💚 Don't worry! You will be completely fine very soon.
        </p>

        <p style="margin-bottom: 6px;">
          <strong>🗓️ Recovery Time:</strong> Common health issues usually resolve in <strong>3 to 5 days</strong> with proper rest and care.
        </p>

        <p style="margin-bottom: 4px;"><strong>🤔 Possible Causes:</strong></p>
        <ul style="margin-left: 16px; margin-bottom: 8px; font-size: 0.8rem;">
          <li>Weather / Temperature Changes (AC to heat, sudden cold drinks)</li>
          <li>Low Hydration & Muscle Fatigue</li>
          <li>Lack of Sleep or Stress</li>
        </ul>

        <p style="margin-bottom: 4px;"><strong>🥗 Diet Rules:</strong></p>
        <ul style="margin-left: 16px; margin-bottom: 8px; font-size: 0.8rem;">
          <li>❌ <strong>Avoid:</strong> Oily, spicy, fried food, cold drinks & junk food.</li>
          <li>✅ <strong>Eat:</strong> Light khichdi, soups, warm water, coconut water & fresh fruits.</li>
        </ul>

        <p style="margin-bottom: 4px;"><strong>☕ Quick Home Remedies:</strong></p>
        <ul style="margin-left: 16px; margin-bottom: 8px; font-size: 0.8rem;">
          <li>Drink <strong>Ginger-Tulsi Tea</strong> or warm water.</li>
          <li>Do <strong>warm saltwater gargles</strong> if you have throat soreness.</li>
          <li>Take <strong>steam</strong> for congestion or headaches.</li>
          <li>Get <strong>7-8 hours of solid sleep</strong>.</li>
        </ul>

        <p style="margin-bottom: 6px; font-size: 0.8rem; background: #fef3c7; padding: 6px; border-radius: 6px; border-left: 3px solid #f59e0b;">
          💊 <strong>Medication Note:</strong> You can take mild OTC tablets like <em>Paracetamol</em> for fever or body aches if needed. Avoid heavy antibiotics without consulting a doctor.
        </p>

        <p style="font-size: 0.8rem; color: #0f766e; font-weight: 600; margin-top: 4px;">
          ✨ Stay relaxed, drink plenty of fluids, and give your body some rest!
        </p>
      </div>
    `;
    chatHistory.scrollTop = chatHistory.scrollHeight;
  }, 800);
}
// ==========================================================================
// SIDEBAR TAB SWITCHING LOGIC (Only Show Active Tab Content)
// ==========================================================================

document.addEventListener("DOMContentLoaded", function () {
  const navItems = document.querySelectorAll('.nav-menu .nav-item');
  const sections = document.querySelectorAll('.dashboard-section');

  navItems.forEach(item => {
    item.addEventListener('click', function (e) {
      e.preventDefault(); // Page scroll/refresh hone se rokne ke liye

      // 1. Sabhi buttons se 'active' class hatayein aur clicked button par lagayein
      navItems.forEach(nav => nav.classList.remove('active'));
      this.classList.add('active');

      // 2. Sabhi sections ko chhupa (hide) dein
      sections.forEach(sec => sec.classList.add('hidden'));

      // 3. Jis button par click hua, uske target ID wale section ko dikhayein
      const targetId = this.getAttribute('data-target');
      const targetSection = document.getElementById(targetId);

      if (targetSection) {
        targetSection.classList.remove('hidden');
      }

      // Agar Emergency Tab click hua toh GPS Hospital Finder auto-run kare
      if (targetId === 'section-emergency' && typeof findNearbyHospitals === 'function') {
        findNearbyHospitals();
      }
    });
  });
});
// ==========================================================================
// SIDEBAR NAVIGATION & TAB SWITCHING SYSTEM
// ==========================================================================
document.addEventListener("DOMContentLoaded", function () {
  const navItems = document.querySelectorAll('.nav-menu .nav-item');
  const sections = document.querySelectorAll('.dashboard-section');

  navItems.forEach(item => {
    item.addEventListener('click', function (e) {
      e.preventDefault();

      // Active state highlight
      navItems.forEach(nav => nav.classList.remove('active'));
      this.classList.add('active');

      // Hide all sections
      sections.forEach(sec => sec.classList.add('hidden'));

      // Show target section
      const targetId = this.getAttribute('data-target');
      const targetSection = document.getElementById(targetId);

      if (targetSection) {
        targetSection.classList.remove('hidden');
      }

      // Refresh section-specific UI if required
      if (targetId === 'section-medications') {
        renderMedicationList();
      }
    });
  });
});

// Helper: Add quick symptom text
function appendSymptom(text) {
  const input = document.getElementById('symptomInputTab');
  if (input) {
    if (input.value) input.value += ", " + text;
    else input.value = text;
  }
}

// Symptom Analysis from Tab
function analyzeSymptomsFromTab() {
  const input = document.getElementById('symptomInputTab').value.trim();
  const resultBox = document.getElementById('symptomTabResult');
  if (!input) {
    alert("Please enter or select a symptom.");
    return;
  }

  let condition = "Mild Physiological Strain / General Fatigue";
  let severity = "Low Risk";
  let badgeClass = "badge-success";

  if (input.toLowerCase().includes("chest pain")) {
    condition = "Potential Cardiovascular Issue";
    severity = "High Risk 🚨 (Emergency)";
    badgeClass = "badge-danger";
  } else if (input.toLowerCase().includes("fever") || input.toLowerCase().includes("cough")) {
    condition = "Viral / Respiratory Response";
    severity = "Moderate Risk";
    badgeClass = "badge-warning";
  }

  resultBox.classList.remove('hidden');
  resultBox.innerHTML = `
    <div style="padding: 15px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
      <h4 style="margin-bottom: 6px; color: #0f172a;">AI Diagnostics Result:</h4>
      <p><strong>Identified Condition:</strong> ${condition}</p>
      <p style="margin-top: 4px;"><strong>Severity Assessment:</strong> <span class="badge ${badgeClass}">${severity}</span></p>
      <p style="margin-top: 8px; font-size:0.8rem; color:#64748b;"><strong>Recommended Action:</strong> Rest well, stay hydrated, and consult a doctor if symptoms persist.</p>
    </div>
  `;

  // Auto-Save into Health Records
  addRecordToTable({
    date: new Date().toISOString().split('T')[0],
    title: `Symptom Profile: ${condition}`,
    category: "Symptom Checkup",
    doctor: "AI Engine",
    status: severity
  });
}

// Medicine Alarm Management from Tab
function addMedFromTab() {
  const medName = document.getElementById('medNameInput').value.trim();
  const timeInput = document.getElementById('medTimeInput').value;

  if (!medName || !timeInput) {
    alert("Please enter both medicine name and time!");
    return;
  }

  const alarmObj = { name: medName, time: timeInput, triggered: false };
  activeAlarms = JSON.parse(localStorage.getItem('arogya_alarms')) || [];
  activeAlarms.push(alarmObj);
  localStorage.setItem('arogya_alarms', JSON.stringify(activeAlarms));

  document.getElementById('medNameInput').value = '';
  document.getElementById('medTimeInput').value = '';

  renderMedicationList();
  alert(`⏰ Medication set for ${medName} at ${timeInput}`);
}

function renderMedicationList() {
  const container = document.getElementById('medListContainer');
  if (!container) return;

  activeAlarms = JSON.parse(localStorage.getItem('arogya_alarms')) || [];

  if (activeAlarms.length === 0) {
    container.innerHTML = `<p class="sub-text text-muted">No active medicine alarms set.</p>`;
    return;
  }

  container.innerHTML = '';
  activeAlarms.forEach((alarm, index) => {
    const item = document.createElement('div');
    item.style.cssText = "display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px;";
    item.innerHTML = `
      <div>
        <strong>💊 ${alarm.name}</strong>
        <div style="font-size: 0.75rem; color: #64748b;">Scheduled Time: ⏰ ${alarm.time}</div>
      </div>
      <button class="btn btn-danger" style="padding: 4px 8px; font-size: 0.75rem;" onclick="deleteMedAlarm(${index})">Remove</button>
    `;
    container.appendChild(item);
  });
}

function deleteMedAlarm(index) {
  activeAlarms.splice(index, 1);
  localStorage.setItem('arogya_alarms', JSON.stringify(activeAlarms));
  renderMedicationList();
}
// Dynamic Background Slider (Har 5 second me background badlega)
const backgroundImages = [
  'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=1920&auto=format&fit=crop', // Doctor
  'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?q=80&w=1920&auto=format&fit=crop', // Fitness
  'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?q=80&w=1920&auto=format&fit=crop', // Clinic
  'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?q=80&w=1920&auto=format&fit=crop', // Consult
  'https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?q=80&w=1920&auto=format&fit=crop'  // Lab
];

let currentBgIndex = 0;

setInterval(() => {
  currentBgIndex = (currentBgIndex + 1) % backgroundImages.length;
  document.body.style.backgroundImage = `linear-gradient(135deg, rgba(15, 23, 42, 0.82) 0%, rgba(13, 148, 136, 0.75) 100%), url('${backgroundImages[currentBgIndex]}')`;
}, 5000);
let unreadCount = 0;
let triggeredWaterSlots = new Set(); // To avoid duplicate alerts in same minute

// 1. Core Dynamic Notification Push System
function pushNotification(icon, title, message) {
  // Hide empty list message if present
  const emptyMsg = document.getElementById('emptyNotifMsg');
  if (emptyMsg) emptyMsg.remove();

  // Create Toast Container
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    document.body.appendChild(container);
  }

  // Create Toast Popup Card
  const toast = document.createElement('div');
  toast.className = 'toast-popup';
  toast.innerHTML = `
    <div class="toast-icon">${icon}</div>
    <div class="toast-content">
      <strong>${title}</strong>
      <p>${message}</p>
    </div>
  `;
  container.appendChild(toast);

  // Trigger Pop-in animation
  setTimeout(() => toast.classList.add('show'), 50);

  // Shake Bell Icon
  const bellBtn = document.getElementById('notificationBtn');
  if (bellBtn) {
    bellBtn.classList.add('bell-ring');
    setTimeout(() => bellBtn.classList.remove('bell-ring'), 600);
  }

  // Update Badge Counter Dynamically
  unreadCount++;
  const badge = document.getElementById('notifBadge');
  if (badge) {
    badge.innerText = unreadCount;
    badge.classList.remove('hidden');
  }

  // Append to Dropdown List (Top Priority)
  const notifList = document.getElementById('notifList');
  if (notifList) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    const newItem = document.createElement('li');
    newItem.className = 'notif-item unread';
    newItem.innerHTML = `
      <span class="notif-icon">${icon}</span>
      <div>
        <strong>${title}</strong>
        <p>${message}</p>
        <small>${timeStr}</small>
      </div>
    `;
    notifList.insertBefore(newItem, notifList.firstChild);
  }

  // Remove Toast Card after 4 seconds
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// 2. Clear Badge Action
function clearNotifBadge() {
  unreadCount = 0;
  const badge = document.getElementById('notifBadge');
  if (badge) badge.classList.add('hidden');
  
  const unreadItems = document.querySelectorAll('.notif-item.unread');
  unreadItems.forEach(item => item.classList.remove('unread'));
}

// 3. Toggle Dropdown
function toggleNotifications() {
  const dropdown = document.getElementById('notifDropdown');
  if (dropdown) dropdown.classList.toggle('hidden');
}

// 4. ⏰ WATER INTAKE AUTO SCHEDULER (Checks every 30 seconds)
setInterval(() => {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const timeKey = `${hours}:${minutes}`;

  // 8:00 AM Morning Reminder
  if (hours === 8 && minutes === 0 && !triggeredWaterSlots.has(timeKey)) {
    triggeredWaterSlots.add(timeKey);
    pushNotification('🥛', 'Morning Hydration Alert', 'Start your day! Drink 500ml of fresh warm water.');
  }

  // 3:00 PM Afternoon Reminder
  if (hours === 15 && minutes === 0 && !triggeredWaterSlots.has(timeKey)) {
    triggeredWaterSlots.add(timeKey);
    pushNotification('💧', 'Afternoon Water Intake', 'Stay energized! Time to drink a full glass of water.');
  }

  // 7:00 PM Evening Reminder
  if (hours === 19 && minutes === 0 && !triggeredWaterSlots.has(timeKey)) {
    triggeredWaterSlots.add(timeKey);
    pushNotification('🌙', 'Evening Hydration Reminder', 'Complete your daily 3L water goal! Have a glass now.');
  }
}, 30000);

// 5. 💊 MEDICATION ALARM CREATION TRIGGER
function addMedFromTab() {
  const nameInput = document.getElementById('medNameInput');
  const timeInput = document.getElementById('medTimeInput');

  if (!nameInput || !nameInput.value.trim() || !timeInput || !timeInput.value) {
    alert('Please enter medicine name and select time!');
    return;
  }

  const medName = nameInput.value.trim();
  const medTime = timeInput.value;

  // Trigger Instant Pop-up Notification & Add to History
  pushNotification('💊', 'Medicine Alarm Scheduled', `Alarm set for "${medName}" at ${medTime}`);

  // Clear inputs
  nameInput.value = '';
  timeInput.value = '';
}