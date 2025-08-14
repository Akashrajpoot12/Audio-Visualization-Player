document.addEventListener('DOMContentLoaded', function() {
    // Initialize Bootstrap tooltips
    const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    tooltipTriggerList.forEach(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));

    // DOM Elements
    const audioFileInput = document.getElementById('audioFileInput');
    const recentAudioFileInput = document.getElementById('recentAudioFileInput');
    const playPauseBtn = document.getElementById('playPauseBtn');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const volumeControl = document.getElementById('volumeControl');
    const progressBar = document.getElementById('progressBar');
    const currentTimeDisplay = document.getElementById('currentTime');
    const durationDisplay = document.getElementById('duration');
    const visualizer = document.getElementById('visualizer');
    const barsBtn = document.getElementById('barsBtn');
    const waveformBtn = document.getElementById('waveformBtn');
    const colorOptions = document.querySelectorAll('.color-option');
    const trackTitle = document.querySelector('.track-title');
    const trackArtist = document.querySelector('.track-artist');
    const trackDuration = document.querySelector('.track-duration');
    const beatIndicator = document.getElementById('beatIndicator');
    const backgroundCanvas = document.getElementById('backgroundCanvas');
    const beatDetectionToggle = document.getElementById('beatDetectionToggle');
    const backgroundEffectsToggle = document.getElementById('backgroundEffectsToggle');
    const pulseEffectToggle = document.getElementById('pulseEffectToggle');
    const beatThresholdControl = document.getElementById('beatThresholdControl');
    const thresholdValue = document.getElementById('thresholdValue');
    const beatDetectionToggleSettings = document.getElementById('beatDetectionToggleSettings');
    const backgroundEffectsToggleSettings = document.getElementById('backgroundEffectsToggleSettings');
    const pulseEffectToggleSettings = document.getElementById('pulseEffectToggleSettings');
    const beatThresholdControlSettings = document.getElementById('beatThresholdControlSettings');
    const thresholdValueSettings = document.getElementById('thresholdValueSettings');
    const themeToggle = document.getElementById('themeToggle');
    const recentlyPlayedList = document.getElementById('recently-played-list');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');
    const menuItems = document.querySelectorAll('.sidebar-menu-item');
    const contentSections = document.querySelectorAll('.content-section');
    
    // Canvas setup
    const canvas = visualizer;
    const ctx = canvas.getContext('2d');
    const bgCtx = backgroundCanvas.getContext('2d');
    
    // Set canvas dimensions
    function resizeCanvas() {
        canvas.width = canvas.clientWidth * window.devicePixelRatio;
        canvas.height = canvas.clientHeight * window.devicePixelRatio;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        
        backgroundCanvas.width = window.innerWidth * window.devicePixelRatio;
        backgroundCanvas.height = window.innerHeight * window.devicePixelRatio;
        bgCtx.scale(window.devicePixelRatio, window.devicePixelRatio);
    }
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Audio context and nodes
    let audioContext;
    let audioSource;
    let analyser;
    let beatAnalyser;
    let audioElement = new Audio();
    let isPlaying = false;
    let visualizationType = 'bars';
    let visualizationColor = '#8c52ff';
    let animationId;
    let lastBeatTime = 0;
    let beatThreshold = 0.5;
    let isBeatDetected = false;
    let particles = [];
    let pulseSize = 1;
    let beatHistory = [];
    let audioDataArray;
    let recentlyPlayed = JSON.parse(localStorage.getItem('recentlyPlayed')) || [];
    let playlist = [...recentlyPlayed];
    let currentTrackIndex = -1;
    let isRepeat = 'off'; // off, one, all
    let isShuffle = false;
    
    // Initialize audio context
    function initAudio() {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioContext.createAnalyser();
            analyser.fftSize = 2048;
            beatAnalyser = audioContext.createAnalyser();
            beatAnalyser.fftSize = 512;
            audioSource = audioContext.createMediaElementSource(audioElement);
            audioSource.connect(analyser);
            audioSource.connect(beatAnalyser);
            audioSource.connect(audioContext.destination);
            audioDataArray = new Uint8Array(beatAnalyser.frequencyBinCount);
        }
    }

    // Format time in minutes and seconds
    function formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
    }

    // Sanitize strings for HTML
    function sanitizeHTML(str) {
        if (!str || typeof str !== 'string') return 'Unknown';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // Update current track details
    function updateCurrentTrackDetails() {
        if (currentTrackIndex >= 0 && currentTrackIndex < playlist.length) {
            const track = playlist[currentTrackIndex];
            trackTitle.textContent = sanitizeHTML(track.name);
            trackArtist.textContent = sanitizeHTML(track.artist);
            trackDuration.textContent = sanitizeHTML(track.duration);
        } else {
            trackTitle.textContent = 'No track playing';
            trackArtist.textContent = 'N/A';
            trackDuration.textContent = '0:00';
        }
    }

    // Update progress bar and time displays
    function updateProgress() {
        if (audioElement.duration) {
            const progress = (audioElement.currentTime / audioElement.duration) * 100;
            progressBar.style.width = `${progress}%`;
            currentTimeDisplay.textContent = formatTime(audioElement.currentTime);
            durationDisplay.textContent = formatTime(audioElement.duration);
        }
    }

    // Beat detection function
    function detectBeat() {
        if (!beatDetectionToggle.checked || !audioContext || audioContext.state === 'suspended') return false;

        beatAnalyser.getByteFrequencyData(audioDataArray);

        let sum = 0;
        for (let i = 0; i < audioDataArray.length; i++) {
            sum += audioDataArray[i];
        }
        const average = sum / audioDataArray.length;
        const normalizedAverage = average / 255;

        beatHistory.push(normalizedAverage);
        if (beatHistory.length > 10) beatHistory.shift();

        const smoothedValue = beatHistory.reduce((a, b) => a + b, 0) / beatHistory.length;
        const now = audioContext.currentTime;
        const timeSinceLastBeat = now - lastBeatTime;

        if (smoothedValue > beatThreshold && timeSinceLastBeat > 0.1) {
            lastBeatTime = now;
            return true;
        }
        return false;
    }

    // Create particles for background effects
    function createParticles(count) {
        for (let i = 0; i < count; i++) {
            particles.push({
                x: Math.random() * (backgroundCanvas.width / window.devicePixelRatio),
                y: Math.random() * (backgroundCanvas.height / window.devicePixelRatio),
                size: Math.random() * 5 + 2,
                speedX: (Math.random() - 0.5) * 2,
                speedY: (Math.random() - 0.5) * 2,
                color: visualizationColor,
                opacity: Math.random() * 0.5 + 0.3
            });
        }
    }

    // Update and draw particles
    function updateParticles() {
        if (!backgroundEffectsToggle.checked || !audioContext) return;

        if (isBeatDetected) createParticles(15);

        particles = particles.filter(p => p.opacity > 0);

        bgCtx.clearRect(0, 0, backgroundCanvas.width / window.devicePixelRatio, backgroundCanvas.height / window.devicePixelRatio);

        const gradient = bgCtx.createRadialGradient(
            backgroundCanvas.width / (2 * window.devicePixelRatio),
            backgroundCanvas.height / (2 * window.devicePixelRatio),
            0,
            backgroundCanvas.width / (2 * window.devicePixelRatio),
            backgroundCanvas.height / (2 * window.devicePixelRatio),
            Math.max(backgroundCanvas.width, backgroundCanvas.height) / window.devicePixelRatio
        );
        gradient.addColorStop(0, document.body.classList.contains('light-theme') ? '#f5f5f5' : '#121212');
        gradient.addColorStop(1, document.body.classList.contains('light-theme') ? '#e0e0e0' : '#1e1e1e');

        bgCtx.fillStyle = gradient;
        bgCtx.fillRect(0, 0, backgroundCanvas.width / window.devicePixelRatio, backgroundCanvas.height / window.devicePixelRatio);

        particles.forEach((particle, index) => {
            particle.x += particle.speedX;
            particle.y += particle.speedY;
            particle.opacity -= 0.01;

            if (particle.x < 0 || particle.x > backgroundCanvas.width / window.devicePixelRatio ||
                particle.y < 0 || particle.y > backgroundCanvas.height / window.devicePixelRatio) {
                particles.splice(index, 1);
                return;
            }

            bgCtx.beginPath();
            bgCtx.arc(particle.x, particle.y, particle.size * pulseSize, 0, Math.PI * 2);
            bgCtx.fillStyle = `${particle.color}${Math.floor(particle.opacity * 255).toString(16).padStart(2, '0')}`;
            bgCtx.fill();
        });
    }

    // Draw bar visualization
    function drawBars() {
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(dataArray);

        const width = canvas.width / window.devicePixelRatio;
        const height = canvas.height / window.devicePixelRatio;

        ctx.clearRect(0, 0, width, height);

        const barWidth = width / (bufferLength / 4);
        let x = 0;

        for (let i = 0; i < bufferLength; i += 4) {
            const barHeight = (dataArray[i] / 255) * height;

            const gradient = ctx.createLinearGradient(0, height, 0, height - barHeight);
            gradient.addColorStop(0, visualizationColor + '88');
            gradient.addColorStop(1, visualizationColor);

            ctx.fillStyle = gradient;
            ctx.fillRect(x, height - barHeight, barWidth - 1, barHeight);

            x += barWidth;
        }
    }

    // Draw waveform visualization
    function drawWaveform() {
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteTimeDomainData(dataArray);

        const width = canvas.width / window.devicePixelRatio;
        const height = canvas.height / window.devicePixelRatio;

        ctx.clearRect(0, 0, width, height);

        ctx.lineWidth = 2;
        ctx.strokeStyle = visualizationColor;
        ctx.beginPath();

        const sliceWidth = width * 1.0 / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            const v = dataArray[i] / 128.0;
            const y = v * height / 2;

            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }

            x += sliceWidth;
        }

        ctx.lineTo(width, height / 2);
        ctx.stroke();
    }

    // Animation loop
    function visualize() {
        if (!audioContext || audioContext.state === 'suspended') return;

        isBeatDetected = detectBeat();

        if (isBeatDetected) {
            beatIndicator.classList.add('active');
            setTimeout(() => beatIndicator.classList.remove('active'), 200);
            pulseSize = 1.5;
        }

        updateParticles();

        if (visualizationType === 'bars') {
            drawBars();
        } else {
            drawWaveform();
        }

        updateProgress();
        animationId = requestAnimationFrame(visualize);
    }

    // Play/pause toggle
    function togglePlayPause() {
        if (!audioContext) initAudio();

        if (audioElement.src) {
            if (isPlaying) {
                audioElement.pause();
                playPauseBtn.innerHTML = '<i class="bi bi-play-fill"></i>';
                cancelAnimationFrame(animationId);
            } else {
                audioElement.play().then(() => {
                    if (audioContext.state === 'suspended') audioContext.resume();
                    playPauseBtn.innerHTML = '<i class="bi bi-pause-fill"></i>';
                    visualize();
                }).catch(error => {
                    console.error('Playback failed:', error);
                    trackArtist.textContent = 'Error: Unable to play track';
                });
            }
            isPlaying = !isPlaying;
        }
    }

    // Save track to recently played
    function saveToRecentlyPlayed(fileName, duration) {
        const track = {
            name: fileName.replace(/\.[^/.]+$/, ""),
            artist: 'Local File',
            timestamp: new Date().toISOString(),
            duration: duration || '0:00'
        };
        recentlyPlayed = recentlyPlayed.filter(t => t.name !== track.name);
        recentlyPlayed.unshift(track);
        if (recentlyPlayed.length > 10) recentlyPlayed.pop();
        localStorage.setItem('recentlyPlayed', JSON.stringify(recentlyPlayed));
        playlist = [...recentlyPlayed];
        updateRecentlyPlayedList();
        updateCurrentTrackDetails();
        prevBtn.disabled = playlist.length === 0;
        nextBtn.disabled = playlist.length === 0;
    }

    // Update recently played list UI with play/pause controls
    function updateRecentlyPlayedList() {
        recentlyPlayedList.innerHTML = '';
        recentlyPlayed.forEach((track, index) => {
            const li = document.createElement('li');
            li.className = 'recently-played-item';
            li.dataset.index = index;
            li.innerHTML = `
                <img src="https://via.placeholder.com/50" alt="Track Art">
                <div class="track-info">
                    <strong>${sanitizeHTML(track.name)}</strong><br>
                    <span>${sanitizeHTML(track.artist)} - ${sanitizeHTML(track.duration)}</span><br>
                    <small>Played: ${new Date(track.timestamp).toLocaleString()}</small>
                </div>
                <div class="controls">
                    <button class="play-pause-btn" data-index="${index}"><i class="bi bi-play-fill"></i></button>
                    <button class="remove-btn" data-index="${index}"><i class="bi bi-trash"></i></button>
                </div>
            `;
            recentlyPlayedList.appendChild(li);
        });

        // Add event listeners for play/pause and remove buttons
        document.querySelectorAll('.play-pause-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const index = parseInt(this.dataset.index);
                if (currentTrackIndex === index && isPlaying) {
                    togglePlayPause(); // Pause if already playing
                    this.innerHTML = '<i class="bi bi-play-fill"></i>';
                } else {
                    currentTrackIndex = index;
                    loadAndPlayRecentTrack();
                    this.innerHTML = '<i class="bi bi-pause-fill"></i>';
                }
            });
        });

        document.querySelectorAll('.remove-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const index = parseInt(this.dataset.index);
                removeTrack(index);
            });
        });
    }

    // Load and play a recent track
    function loadAndPlayRecentTrack() {
        if (currentTrackIndex >= 0 && currentTrackIndex < playlist.length) {
            const track = playlist[currentTrackIndex];
            recentAudioFileInput.value = '';
            recentAudioFileInput.click();
        }
    }

    // Remove a track from recently played
    function removeTrack(index) {
        if (index >= 0 && index < recentlyPlayed.length) {
            recentlyPlayed.splice(index, 1);
            playlist = [...recentlyPlayed];
            localStorage.setItem('recentlyPlayed', JSON.stringify(recentlyPlayed));
            updateRecentlyPlayedList();
            if (currentTrackIndex >= index && currentTrackIndex > 0) currentTrackIndex--;
            if (currentTrackIndex >= playlist.length) currentTrackIndex = playlist.length - 1;
            if (playlist.length === 0) {
                currentTrackIndex = -1;
                prevBtn.disabled = true;
                nextBtn.disabled = true;
            } else {
                prevBtn.disabled = currentTrackIndex === 0;
                nextBtn.disabled = currentTrackIndex === playlist.length - 1;
            }
            updateCurrentTrackDetails();
        }
    }

    // Play next track
    function playNextTrack() {
        if (playlist.length === 0) return;
        currentTrackIndex = (currentTrackIndex + 1) % playlist.length;
        loadAndPlayRecentTrack();
        updateCurrentTrackDetails();
        prevBtn.disabled = currentTrackIndex === 0;
        nextBtn.disabled = currentTrackIndex === playlist.length - 1;
    }

    // Play previous track
    function playPreviousTrack() {
        if (playlist.length === 0) return;
        currentTrackIndex = (currentTrackIndex - 1 + playlist.length) % playlist.length;
        loadAndPlayRecentTrack();
        updateCurrentTrackDetails();
        prevBtn.disabled = currentTrackIndex === 0;
        nextBtn.disabled = currentTrackIndex === playlist.length - 1;
    }

    // Event Listeners
    audioFileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            const fileURL = URL.createObjectURL(file);
            audioElement.src = fileURL;
            trackTitle.textContent = sanitizeHTML(file.name.replace(/\.[^/.]+$/, ""));
            trackArtist.textContent = 'Loading...';
            trackDuration.textContent = '0:00';
            playPauseBtn.disabled = false;
            isPlaying = false;
            playPauseBtn.innerHTML = '<i class="bi bi-play-fill"></i>';
            cancelAnimationFrame(animationId);
            durationDisplay.textContent = '0:00';

            audioElement.onloadedmetadata = function() {
                durationDisplay.textContent = formatTime(audioElement.duration);
                trackArtist.textContent = 'Local File';
                trackDuration.textContent = formatTime(audioElement.duration);
                saveToRecentlyPlayed(file.name, formatTime(audioElement.duration));
                currentTrackIndex = 0;
                togglePlayPause();
            };
        }
    });

    recentAudioFileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file && currentTrackIndex >= 0 && currentTrackIndex < playlist.length) {
            const expectedName = playlist[currentTrackIndex].name;
            const fileName = file.name.replace(/\.[^/.]+$/, "");
            if (fileName === expectedName) {
                const fileURL = URL.createObjectURL(file);
                audioElement.src = fileURL;
                trackTitle.textContent = sanitizeHTML(fileName);
                trackArtist.textContent = sanitizeHTML(playlist[currentTrackIndex].artist);
                trackDuration.textContent = sanitizeHTML(playlist[currentTrackIndex].duration);
                playPauseBtn.disabled = false;
                isPlaying = false;
                playPauseBtn.innerHTML = '<i class="bi bi-play-fill"></i>';
                cancelAnimationFrame(animationId);
                durationDisplay.textContent = '0:00';

                audioElement.onloadedmetadata = function() {
                    durationDisplay.textContent = formatTime(audioElement.duration);
                    togglePlayPause();
                };

                document.getElementById('player-section').classList.add('active');
                contentSections.forEach(section => section.classList.remove('active'));
                menuItems.forEach(item => item.classList.remove('active'));
                document.querySelector('[data-section="player"]').classList.add('active');
            } else {
                trackArtist.textContent = 'Error: File name mismatch';
            }
        }
    });

    playPauseBtn.addEventListener('click', togglePlayPause);
    volumeControl.addEventListener('input', function() {
        audioElement.volume = this.value;
    });
    progressBar.parentElement.addEventListener('click', function(e) {
        if (audioElement.src && audioElement.duration) {
            const rect = this.getBoundingClientRect();
            const pos = (e.clientX - rect.left) / rect.width;
            audioElement.currentTime = pos * audioElement.duration;
        }
    });
    barsBtn.addEventListener('click', function() {
        visualizationType = 'bars';
        barsBtn.classList.add('active');
        waveformBtn.classList.remove('active');
    });
    waveformBtn.addEventListener('click', function() {
        visualizationType = 'waveform';
        waveformBtn.classList.add('active');
        barsBtn.classList.remove('active');
    });
    colorOptions.forEach(option => {
        option.addEventListener('click', function() {
            colorOptions.forEach(opt => opt.classList.remove('active'));
            this.classList.add('active');
            visualizationColor = this.getAttribute('data-color');
        });
    });
    beatThresholdControl.addEventListener('input', function() {
        beatThreshold = parseFloat(this.value);
        thresholdValue.textContent = beatThreshold.toFixed(2);
        beatThresholdControlSettings.value = this.value;
        thresholdValueSettings.textContent = this.value;
    });
    beatThresholdControlSettings.addEventListener('input', function() {
        beatThreshold = parseFloat(this.value);
        thresholdValueSettings.textContent = this.value.toFixed(2);
        beatThresholdControl.value = this.value;
        thresholdValue.textContent = this.value.toFixed(2);
    });
    beatDetectionToggle.addEventListener('change', function() {
        beatDetectionToggleSettings.checked = this.checked;
    });
    beatDetectionToggleSettings.addEventListener('change', function() {
        beatDetectionToggle.checked = this.checked;
    });
    backgroundEffectsToggle.addEventListener('change', function() {
        backgroundEffectsToggleSettings.checked = this.checked;
    });
    backgroundEffectsToggleSettings.addEventListener('change', function() {
        backgroundEffectsToggle.checked = this.checked;
    });
    pulseEffectToggle.addEventListener('change', function() {
        pulseEffectToggleSettings.checked = this.checked;
    });
    pulseEffectToggleSettings.addEventListener('change', function() {
        pulseEffectToggle.checked = this.checked;
    });
    themeToggle.addEventListener('change', function() {
        document.body.classList.toggle('light-theme', this.checked);
    });
    clearHistoryBtn.addEventListener('click', function() {
        recentlyPlayed = [];
        playlist = [];
        localStorage.setItem('recentlyPlayed', JSON.stringify(recentlyPlayed));
        updateRecentlyPlayedList();
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        currentTrackIndex = -1;
        updateCurrentTrackDetails();
    });
    audioElement.addEventListener('ended', function() {
        isPlaying = false;
        playPauseBtn.innerHTML = '<i class="bi bi-play-fill"></i>';
        cancelAnimationFrame(animationId);
        if (isRepeat === 'one') {
            audioElement.currentTime = 0;
            togglePlayPause();
        } else if (isRepeat === 'all' && playlist.length > 0) {
            playNextTrack();
        }
    });
    prevBtn.addEventListener('click', playPreviousTrack);
    nextBtn.addEventListener('click', playNextTrack);

    document.querySelector('[data-section="repeat"]').addEventListener('click', function() {
        menuItems.forEach(i => i.classList.remove('active'));
        this.classList.add('active');
        if (isRepeat === 'off') {
            isRepeat = 'one';
            audioElement.loop = true;
            this.innerHTML = '<i class="bi bi-repeat-1"></i><span>Repeat One</span>';
            this.style.color = '#8c52ff';
        } else if (isRepeat === 'one') {
            isRepeat = 'all';
            audioElement.loop = false;
            this.innerHTML = '<i class="bi bi-repeat"></i><span>Repeat All</span>';
            this.style.color = '#8c52ff';
        } else {
            isRepeat = 'off';
            audioElement.loop = false;
            this.innerHTML = '<i class="bi bi-repeat"></i><span>Repeat</span>';
            this.style.color = '';
        }
    });

    document.querySelector('[data-section="shuffle"]').addEventListener('click', function() {
        menuItems.forEach(i => i.classList.remove('active'));
        this.classList.add('active');
        isShuffle = !isShuffle;
        this.innerHTML = `<i class="bi bi-shuffle"></i><span>Shuffle ${isShuffle ? 'On' : 'Off'}</span>`;
        this.style.color = isShuffle ? '#8c52ff' : '';
    });

    audioElement.volume = volumeControl.value;
    menuItems.forEach(item => {
        item.addEventListener('click', function() {
            if (this.dataset.section !== 'repeat' && this.dataset.section !== 'shuffle') {
                menuItems.forEach(i => i.classList.remove('active'));
                this.classList.add('active');
                contentSections.forEach(section => section.classList.remove('active'));
                document.getElementById(`${this.dataset.section}-section`).classList.add('active');
            }
        });
    });

    document.querySelector('.about-container .btn-primary').addEventListener('click', function() {
        menuItems.forEach(i => i.classList.remove('active'));
        document.querySelector('[data-section="player"]').classList.add('active');
        contentSections.forEach(section => section.classList.remove('active'));
        document.getElementById('player-section').classList.add('active');
    });

    // Initialize player section with empty state
    trackTitle.textContent = 'No track playing';
    trackArtist.textContent = 'N/A';
    trackDuration.textContent = '0:00';
    playPauseBtn.disabled = true;
    prevBtn.disabled = true;
    nextBtn.disabled = true;
    updateRecentlyPlayedList();
});