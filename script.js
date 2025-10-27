// ------------------------------------
// 1. Your Teachable Machine URL is INCLUDED
// ------------------------------------
const URL = "https://teachablemachine.withgoogle.com/models/nHA2Rq3kw/";
// ------------------------------------

// --- "Driver's Tip" / Written Quote Dictionary ---
const SIGN_MESSAGES = {
    "Stop Sign": "Safety Tip: Always come to a full and complete stop.",
    "Yield Sign": "Safety Tip: Be prepared to stop and yield to other traffic.",
    "Speed Limit 50": "Info: The maximum speed for this area is 50 km/h.",
    "School Crossing": "Caution: Slow down and watch for pedestrians.",
    // --- ADD YOUR OTHER 26 SIGN MESSAGES HERE ---
    "default": "Info: Sign detected. Follow posted instruction."
};

// --- Spoken Phrase Dictionary (OPTIONAL - Not used for speech) ---
const SIGN_SPEECH_QUOTES = {
    "Stop Sign": "STOP! Full stop mandatory!",
    "Yield Sign": "Yield! Check traffic and proceed with caution!",
    // ...
    "Nothing": "Clear.",
    "default": "Sign detected. Please observe."
};


let model, webcam, maxPredictions;
let lastPrediction = ""; // Store the last detection to avoid log spam
let isAppInitialized = false; // Prevents multiple runs

// --- HTML Element References ---
const launchButton = document.getElementById('launch-demo-btn');
const videoContainer = document.getElementById('video-container');
const webcamStatus = document.getElementById('webcam-status');
const labelContainer = document.getElementById('label-container');
const logContainer = document.getElementById('log-container');
const predictionOutput = document.getElementById('prediction-output');
const predictionStatus = document.getElementById('prediction-status');
const detectionCard = document.getElementById('detection-card');
const predictionTip = document.getElementById('prediction-tip');

// --- 1. DARK MODE LOGIC ---
const themeToggle = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');

function setIcon(isDark) {
    themeIcon.textContent = isDark ? '☀️' : '🌙';
}

function toggleDarkMode() {
    const isDark = document.body.classList.toggle('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    setIcon(isDark);
}

// Apply theme on load
(function initTheme() {
    const savedTheme = localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark');
        setIcon(true);
    } else {
        setIcon(false);
    }

    // --- ADDED: Speak welcome message AFTER 1 SECOND delay ---
    setTimeout(() => {
        speak("Hello! Welcome to Suji Sharon's Real Time Traffic Alert System.");
    }, 1000); // 1000 milliseconds = 1 second

})(); // End of initTheme IIFE

themeToggle.addEventListener('click', toggleDarkMode);


// --- 2. AI & DASHBOARD LOGIC ---
launchButton.addEventListener('click', (e) => {
    e.preventDefault();
    if (!isAppInitialized) {
        isAppInitialized = true;
        launchButton.innerHTML = "Starting AI...";
        launchButton.classList.add('opacity-50', 'cursor-not-allowed');
        speak("Initializing AI System.");
        init(); // Start the AI
    }
});

async function init() {
    const modelURL = URL + "model.json";
    const metadataURL = URL + "metadata.json";
    addLog("Initializing AI Model...", "info");
    webcamStatus.innerHTML = "Loading Model...";

    try {
        model = await tmImage.load(modelURL, metadataURL);
        maxPredictions = model.getTotalClasses();
        addLog("AI Model loaded successfully.", "success");

        webcamStatus.innerHTML = "Requesting webcam access...";
        const flip = true;
        webcam = new tmImage.Webcam(500, 450, flip);
        await webcam.setup();
        await webcam.play();

        videoContainer.innerHTML = "";
        videoContainer.classList.remove("flex", "items-center", "justify-center");
        videoContainer.appendChild(webcam.canvas);

        labelContainer.innerHTML = "";
        for (let i = 0; i < maxPredictions; i++) {
            const div = document.createElement("div");
            div.innerHTML = `
                <div>
                    <div class="flex justify-between items-center mb-1">
                        <span class="text-sm font-medium text-gray-400">Loading...</span>
                        <span class="text-sm font-medium text-gray-500">0%</span>
                    </div>
                    <div class="prediction-bar-bg">
                        <div class="prediction-bar-fill" style="width: 0%"></div>
                    </div>
                </div>`;
            labelContainer.appendChild(div);
        }

        addLog("Webcam activated. System is LIVE.", "success");
        launchButton.innerHTML = "System Active";
        predictionTip.textContent = "Point camera at a sign.";
        speak("System online. Awaiting detection.");
        window.requestAnimationFrame(loop);

    } catch (e) {
        console.error("Initialization Error:", e);
        addLog(`Failed to load model or webcam: ${e.message}`, "error");
        if (webcamStatus) webcamStatus.innerHTML = "Error: Could not start webcam or AI.";
        if (launchButton) launchButton.innerHTML = "Launch Failed";
        speak("Error: System failed to initialize.");
    }
}

async function loop() {
    if (!model || !webcam || !webcam.canvas) {
        window.requestAnimationFrame(loop);
        return;
    }
    webcam.update();
    await predict();
    window.requestAnimationFrame(loop);
}

function speak(text) {
    if (!text) return;
    if (speechSynthesis.speaking) {
         speechSynthesis.cancel();
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 1.1;
    speechSynthesis.speak(utterance);
}

async function predict() {
    if (!model || !webcam || !webcam.canvas) {
        console.warn("Predict called before model/webcam ready.");
        return;
    }

    let prediction;
    try {
        prediction = await model.predict(webcam.canvas);
    } catch (e) {
        console.error("Prediction Error:", e);
        addLog(`Prediction failed: ${e.message}`, "error");
        return;
    }

    const sortedPredictions = prediction.sort((a, b) => b.probability - a.probability);
    let bestPrediction = "";
    let bestScore = 0;

    // Update Confidence Bars
    for (let i = 0; i < maxPredictions; i++) {
        if (!labelContainer.childNodes[i]) {
            console.error(`Label container missing child node at index ${i}`);
            while (labelContainer.childNodes.length <= i) {
                const div = document.createElement("div");
                div.innerHTML = `<div>Loading...</div>`;
                labelContainer.appendChild(div);
            }
        }

        const classPrediction = sortedPredictions[i].className;
        const probability = sortedPredictions[i].probability;
        const percentage = (probability * 100).toFixed(0);

        const barHtml = `
            <div>
                <div class="flex justify-between items-center mb-1">
                    <span class="text-sm font-medium">${classPrediction}</span>
                    <span class="text-sm font-medium text-gray-500">${percentage}%</span>
                </div>
                <div class="prediction-bar-bg">
                    <div class="prediction-bar-fill" style="width: ${percentage}%"></div>
                </div>
            </div>
        `;
        if (labelContainer.childNodes[i]) {
            labelContainer.childNodes[i].innerHTML = barHtml;
        }

        if (i === 0) {
            bestPrediction = classPrediction;
            bestScore = probability;
        }
    }

    // Update Current Detection Panel
    detectionCard.classList.remove('border-red-500', 'border-yellow-500', 'border-green-500', 'border-gray-400');
    predictionTip.style.color = "";

    // --- UPDATED THRESHOLD ---
    if (bestScore > 0.90) { // Confidence threshold is 90%
        predictionOutput.innerHTML = bestPrediction;
        predictionStatus.innerHTML = `CONFIDENCE: ${(bestScore * 100).toFixed(0)}%`;
        const message = SIGN_MESSAGES[bestPrediction] || SIGN_MESSAGES["default"];
        predictionTip.textContent = message;

        if (bestPrediction === "Stop Sign") {
            predictionOutput.className = "text-4xl font-bold text-red-500";
            detectionCard.classList.add('border-red-500');
            predictionTip.style.color = "#ef4444";
        } else if (bestPrediction === "Yield Sign") {
            predictionOutput.className = "text-4xl font-bold text-yellow-500";
            detectionCard.classList.add('border-yellow-500');
            predictionTip.style.color = "#f59e0b";
        } else {
            predictionOutput.className = "text-4xl font-bold text-green-500";
            detectionCard.classList.add('border-green-500');
            predictionTip.style.color = "#22c55e";
        }

        if (bestPrediction !== lastPrediction) {
            lastPrediction = bestPrediction;
            addLog(`High Confidence: ${bestPrediction} detected.`, "success");
            speak(bestPrediction); // Speaks only the sign name
        }

    } else if (bestScore > 0.5) { // Analyzing state
        predictionOutput.innerHTML = "Analyzing...";
        predictionStatus.innerHTML = `CONFIDENCE: ${(bestScore * 100).toFixed(0)}%`;
        predictionOutput.className = "text-4xl font-bold text-yellow-500";
        detectionCard.classList.add('border-yellow-500');
        predictionTip.textContent = "Please hold the sign steady...";
        predictionTip.style.color = "#f59e0b";
        lastPrediction = "Analyzing";

    } else { // Low confidence state
        predictionOutput.innerHTML = "...";
        predictionStatus.innerHTML = "SEARCHING";
        predictionOutput.className = "text-4xl font-bold text-gray-400";
        detectionCard.classList.add('border-gray-400');
        predictionTip.textContent = "Point camera at a sign.";

        if (lastPrediction !== "Searching") {
            if(lastPrediction && lastPrediction !== "Analyzing") {
                 speak(SIGN_SPEECH_QUOTES["Nothing"] || "Clear.");
            }
            lastPrediction = "Searching";
            addLog("No sign detected. Searching...", "info");
        }
    }
}

function addLog(message, type = 'info') {
    if (!logContainer) {
        console.error("Log container not found!");
        return;
    }
    const logTime = new Date().toLocaleTimeString();
    const newLog = document.createElement('p');
    if (type === 'info') newLog.className = 'log-entry-info';
    else if (type === 'success') newLog.className = 'log-entry-success';
    else if (type === 'warn') newLog.className = 'log-entry-warn';
    else if (type === 'error') newLog.className = 'log-entry-error';
    newLog.innerHTML = `<span class="text-gray-500">[${logTime}]</span> ${message}`;
    logContainer.appendChild(newLog);
    if (logContainer.scrollHeight > logContainer.clientHeight) {
        logContainer.scrollTop = logContainer.scrollHeight;
    }
}

document.addEventListener('DOMContentLoaded', () => {
     addLog("System initialized. Waiting for user to launch demo.", "info");
});