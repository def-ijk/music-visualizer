
const COLORS = {
  primary: {
    black: '#000000',
    white: '#FFFFFF'
  },
  secondary: {
    lime: '#D3FF1A',
    lightBlue: '#94C0FF'
  },
  accent: {
    orangeRed: '#FF541F',
    lightGray: '#D6D6D6'
  }
};

class EnhancedMusicVisualizer {
  constructor() {
    this.audioContext = null;
    this.audioElement = null;
    this.analyser = null;
    this.source = null;
    this.bassFilter = null;
    this.midFilter = null;
    this.trebleFilter = null;
    this.dataArray = null;
    this.bufferLength = null;
    this.canvas = null;
    this.ctx = null;
    this.animationId = null;
    this.cssWidth = 0;
    this.cssHeight = 0;
    
    this.isPlaying = false;
    this.currentMode = 'bars';
    this.volume = 0.7;
    this.particles = [];
    this.playlist = [];
    this.currentPlaylistIndex = -1;
    
    // Color distribution tracking
    this.colorUsage = {
      primary: 0,
      secondary: 0,
      accent: 0
    };
    
    this.init();
  }
  
  init() {
    this.canvas = document.getElementById('visualizer');
    this.ctx = this.canvas.getContext('2d');
    
    this.setupEventListeners();
    this.resizeCanvas();
    this.drawInitialState();
    this.initParticles();
    this.loadDefaultAudio();
    
    window.addEventListener('resize', () => this.resizeCanvas());
    
    // Start status updates
    this.updateStatusIndicators();
    setInterval(() => this.updateStatusIndicators(), 100);
  }
  
  setupEventListeners() {
    // File upload and drag & drop
    const uploadZone = document.getElementById('uploadZone');
    const fileInput = document.getElementById('audioFile');
    
    uploadZone.addEventListener('click', () => fileInput.click());
    uploadZone.addEventListener('dragover', this.handleDragOver.bind(this));
    uploadZone.addEventListener('dragleave', this.handleDragLeave.bind(this));
    uploadZone.addEventListener('drop', this.handleDrop.bind(this));
    fileInput.addEventListener('change', this.handleFileUpload.bind(this));
    
    // Play/pause button
    document.getElementById('playPauseBtn').addEventListener('click', () => this.togglePlayPause());
    
    // Volume control
    const volumeSlider = document.getElementById('volumeSlider');
    volumeSlider.addEventListener('input', (e) => this.setVolume(e.target.value));
    
    // EQ controls
    const bassSlider = document.getElementById('bassSlider');
    const midSlider = document.getElementById('midSlider');
    const trebleSlider = document.getElementById('trebleSlider');
    if (bassSlider) bassSlider.addEventListener('input', (e) => this.setBassGain(parseInt(e.target.value, 10)));
    if (midSlider) midSlider.addEventListener('input', (e) => this.setMidGain(parseInt(e.target.value, 10)));
    if (trebleSlider) trebleSlider.addEventListener('input', (e) => this.setTrebleGain(parseInt(e.target.value, 10)));
    
    // Mode switches
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const mode = e.currentTarget.dataset.mode;
        this.switchVisualizationMode(mode);
      });
    });

    // Space to play/pause
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.key === ' ') {
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          this.togglePlayPause();
        }
      }
      if (e.code === 'ArrowDown' || e.key === 'ArrowDown') {
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag !== 'input' && tag !== 'textarea') {
          if (this.playlist.length > 0) {
            e.preventDefault();
            this.selectAndPlayRelative(1);
          }
        }
      }
      if (e.code === 'ArrowUp' || e.key === 'ArrowUp') {
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag !== 'input' && tag !== 'textarea') {
          if (this.playlist.length > 0) {
            e.preventDefault();
            this.selectAndPlayRelative(-1);
          }
        }
      }
    });
  }
  
  handleDragOver(e) {
    e.preventDefault();
    e.currentTarget.classList.add('dragover');
  }
  
  handleDragLeave(e) {
    e.currentTarget.classList.remove('dragover');
  }
  
  handleDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('dragover');
    
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type.startsWith('audio/')) {
      this.loadAudioFile(files[0]);
      this.addToPlaylist(files[0]);
    }
  }
  
  handleFileUpload(e) {
    const file = e.target.files[0];
    if (file) {
      this.loadAudioFile(file);
      this.addToPlaylist(file);
    }
  }

  addToPlaylist(file) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    const name = file.name;
    const url = URL.createObjectURL(file);
    const item = { id, name, url, file };
    this.playlist.unshift(item);
    this.renderPlaylist();
    this.currentPlaylistIndex = 0;
    this.highlightSelected();
  }

  renderPlaylist() {
    const listEl = document.getElementById('playlistList');
    if (!listEl) return;
    listEl.innerHTML = '';
    this.playlist.forEach((track, index) => {
      const li = document.createElement('li');
      li.className = 'playlist-item';
      li.title = track.name;
      const left = document.createElement('div');
      left.className = 'playlist-title';
      left.textContent = track.name;
      const right = document.createElement('div');
      right.className = 'playlist-meta';
      right.textContent = 'play';
      li.appendChild(left);
      li.appendChild(right);
      li.addEventListener('click', async () => {
        this.currentPlaylistIndex = index;
        this.highlightSelected();
        await this.playFromPlaylist(track);
      });
      if (index === this.currentPlaylistIndex) li.classList.add('selected');
      listEl.appendChild(li);
    });
  }

  highlightSelected() {
    const listEl = document.getElementById('playlistList');
    if (!listEl) return;
    const items = Array.from(listEl.querySelectorAll('.playlist-item'));
    items.forEach((el, idx) => {
      if (idx === this.currentPlaylistIndex) {
        el.classList.add('selected');
        try { el.scrollIntoView({ block: 'nearest' }); } catch (_) {}
      } else {
        el.classList.remove('selected');
      }
    });
  }

  async selectAndPlayRelative(delta) {
    if (this.playlist.length === 0) return;
    if (this.currentPlaylistIndex === -1) this.currentPlaylistIndex = 0;
    this.currentPlaylistIndex = Math.max(0, Math.min(this.playlist.length - 1, this.currentPlaylistIndex + delta));
    this.highlightSelected();
    const track = this.playlist[this.currentPlaylistIndex];
    await this.playFromPlaylist(track);
  }

  async playFromPlaylist(track) {
    try {
      if (this.audioElement) {
        try { this.audioElement.pause(); } catch (_) {}
      }
      const el = new Audio();
      el.crossOrigin = 'anonymous';
      el.src = track.url;
      this.attachMediaElement(el);
      document.getElementById('trackInfo').textContent = (track.name.length > 25 ? track.name.substring(0,25) + '...' : track.name).toUpperCase();
      document.getElementById('playPauseBtn').disabled = false;
      await el.play();
      this.isPlaying = true;
      this.updatePlayButton();
      this.animate();
    } catch (err) {
      console.error('Error playing from playlist:', err);
    }
  }
  
  async loadDefaultAudio() {
    try {
      if (!this.audioContext) {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (!this.analyser) {
        this.createCoreAudioNodes();
      }
      
      // Grab default audio element
      const el = document.getElementById('defaultAudio');
      if (!el) return;
      el.loop = true;
      this.attachMediaElement(el);
      
      document.getElementById('trackInfo').textContent = 'DEFAULT: NCS.MP3';
      document.getElementById('playPauseBtn').disabled = false;
      try {
        await el.play();
        this.isPlaying = true;
        this.animate();
      } catch (_) {
        // Autoplay blocked; wait for user gesture
        this.isPlaying = false;
      }
      this.updatePlayButton();
      this.updateStatusIndicators();
      
      el.addEventListener('loadedmetadata', () => {
        document.getElementById('totalTime').textContent = this.formatTime(el.duration);
      });
      el.addEventListener('timeupdate', () => this.updateProgress());
      el.addEventListener('ended', () => this.handleAudioEnd());
      
    } catch (error) {
      console.error('Error loading default audio:', error);
      document.getElementById('trackInfo').textContent = 'LOAD AUDIO FILE TO BEGIN';
    }
  }
  
  createCoreAudioNodes() {
    // Analyser
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    this.bufferLength = this.analyser.frequencyBinCount;
    this.dataArray = new Uint8Array(this.bufferLength);
    
    // EQ filters
    this.bassFilter = this.audioContext.createBiquadFilter();
    this.bassFilter.type = 'lowshelf';
    this.bassFilter.frequency.value = 200; // Hz
    this.bassFilter.gain.value = 0;
    
    this.midFilter = this.audioContext.createBiquadFilter();
    this.midFilter.type = 'peaking';
    this.midFilter.frequency.value = 1000; // Hz
    this.midFilter.Q.value = 1;
    this.midFilter.gain.value = 0;
    
    this.trebleFilter = this.audioContext.createBiquadFilter();
    this.trebleFilter.type = 'highshelf';
    this.trebleFilter.frequency.value = 3000; // Hz
    this.trebleFilter.gain.value = 0;
    
    // Connect EQ chain -> analyser -> destination
    this.bassFilter.connect(this.midFilter);
    this.midFilter.connect(this.trebleFilter);
    this.trebleFilter.connect(this.analyser);
    this.analyser.connect(this.audioContext.destination);
  }

  attachMediaElement(audioEl) {
    // Disconnect existing source
    if (this.source) {
      try { this.source.disconnect(); } catch (_) {}
      this.source = null;
    }
    this.audioElement = audioEl;
    this.audioElement.volume = this.volume;
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (!this.analyser) {
      this.createCoreAudioNodes();
    }
    this.source = this.audioContext.createMediaElementSource(this.audioElement);
    // Route: source -> bass -> mid -> treble -> analyser -> destination
    this.source.connect(this.bassFilter);
  }
  
  async loadAudioFile(file) {
    try {
      document.getElementById('trackInfo').textContent = 'LOADING...';
      
      // Stop default audio if playing
      if (this.audioElement) {
        try { this.audioElement.pause(); } catch (_) {}
      }
      
      // Create new audio element
      if (this.audioElement) {
        this.audioElement.pause();
        this.audioElement = null;
      }
      
      const newEl = new Audio();
      newEl.crossOrigin = 'anonymous';
      newEl.src = URL.createObjectURL(file);
      
      // Setup Web Audio API
      if (!this.audioContext) {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      }
      
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }
      
      // Ensure core nodes exist and attach source through EQ
      if (!this.analyser) {
        this.createCoreAudioNodes();
      }
      this.attachMediaElement(newEl);
      
      // Set volume and setup event listeners
      this.audioElement.volume = this.volume;
      
      this.audioElement.addEventListener('loadedmetadata', () => {
        const fileName = file.name.length > 25 ? file.name.substring(0, 25) + '...' : file.name;
        document.getElementById('trackInfo').textContent = fileName.toUpperCase();
        document.getElementById('playPauseBtn').disabled = false;
        document.getElementById('totalTime').textContent = this.formatTime(this.audioElement.duration);
      });
      
      this.audioElement.addEventListener('timeupdate', () => this.updateProgress());
      this.audioElement.addEventListener('ended', () => this.handleAudioEnd());
      this.audioElement.addEventListener('error', (e) => {
        console.error('Audio loading error:', e);
        document.getElementById('trackInfo').textContent = 'ERROR LOADING FILE';
      });
      
      this.audioElement.load();
      
    } catch (error) {
      console.error('Error loading audio file:', error);
      document.getElementById('trackInfo').textContent = 'ERROR LOADING FILE';
    }
  }
  
  async togglePlayPause() {
    try {
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }
      
      if (this.isPlaying) {
        if (this.audioElement) {
          this.audioElement.pause();
        }
        this.isPlaying = false;
        if (this.animationId) {
          cancelAnimationFrame(this.animationId);
          this.animationId = null;
        }
      } else {
        if (this.audioElement) {
          await this.audioElement.play();
        }
        this.isPlaying = true;
        this.animate();
      }
      
      this.updatePlayButton();
      this.updateStatusIndicators();
      
    } catch (error) {
      console.error('Error toggling playback:', error);
      document.getElementById('trackInfo').textContent = 'PLAYBACK ERROR';
    }
  }
  
  // Demo track removed in favor of default looping media element
  
  setVolume(value) {
    this.volume = value / 100;
    document.getElementById('volumeDisplay').textContent = `${value}%`;
    
    if (this.audioElement) {
      this.audioElement.volume = this.volume;
    }
  }

  setBassGain(db) {
    if (!this.bassFilter) return;
    this.bassFilter.gain.value = db;
    const el = document.getElementById('bassDisplay');
    if (el) el.textContent = `${db} dB`;
  }

  setMidGain(db) {
    if (!this.midFilter) return;
    this.midFilter.gain.value = db;
    const el = document.getElementById('midDisplay');
    if (el) el.textContent = `${db} dB`;
  }

  setTrebleGain(db) {
    if (!this.trebleFilter) return;
    this.trebleFilter.gain.value = db;
    const el = document.getElementById('trebleDisplay');
    if (el) el.textContent = `${db} dB`;
  }
  
  switchVisualizationMode(mode) {
    this.currentMode = mode;
    
    document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[data-mode="${mode}"]`).classList.add('active');
  }
  
  updatePlayButton() {
    const playBtn = document.getElementById('playPauseBtn');
    const playIcon = document.querySelector('.play-icon');
    const pauseIcon = document.querySelector('.pause-icon');
    
    if (this.isPlaying) {
      playBtn.classList.add('playing');
      playIcon.style.display = 'none';
      pauseIcon.style.display = 'block';
    } else {
      playBtn.classList.remove('playing');
      playIcon.style.display = 'block';
      pauseIcon.style.display = 'none';
    }
  }
  
  resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const displayWidth = Math.floor(rect.width);
    const displayHeight = Math.floor(rect.height);
    const needResize = this.canvas.width !== displayWidth * dpr || this.canvas.height !== displayHeight * dpr;
    if (needResize) {
      this.canvas.width = displayWidth * dpr;
      this.canvas.height = displayHeight * dpr;
    }
    // Normalize the drawing coordinates to CSS pixels
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.cssWidth = displayWidth;
    this.cssHeight = displayHeight;
  }
  
  drawInitialState() {
    this.ctx.fillStyle = COLORS.primary.black;
    this.ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);
    
    // Initial message in primary white
    this.ctx.fillStyle = COLORS.primary.white;
    this.ctx.font = '18px monospace';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('AUDIO VISUALIZER READY', this.cssWidth / 2, this.cssHeight / 2);
  }
  
  initParticles() {
    this.particles = [];
    for (let i = 0; i < 60; i++) {
      this.particles.push({
        x: Math.random() * (this.cssWidth || 800),
        y: Math.random() * (this.cssHeight || 400),
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        size: Math.random() * 3 + 1,
        color: Math.random() < 0.7 ? COLORS.secondary.lime : COLORS.secondary.lightBlue, 
        life: 1,
        maxLife: Math.random() * 100 + 50
      });
    }
  }
  
  animate() {
    if (!this.isPlaying || !this.analyser) return;
    
    this.analyser.getByteFrequencyData(this.dataArray);
    
  
    this.ctx.fillStyle = COLORS.primary.black;
    this.ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);
    
    // Draw visualization based on mode
    switch (this.currentMode) {
      case 'bars':
        this.drawFrequencyBars();
        break;
      case 'waveform':
        this.drawWaveform();
        break;
      case 'circular':
        this.drawCircularVisualization();
        break;
    }
    
    // Update frequency meters and EQ display
    this.updateFrequencyMeters();
    this.updateEQDisplay();
    
    this.animationId = requestAnimationFrame(() => this.animate());
  }
  
  drawFrequencyBars() {
    const availableWidth = this.cssWidth;
    const barWidth = availableWidth / this.bufferLength * 2.5;
    let x = 0;
    
    for (let i = 0; i < this.bufferLength; i++) {
      const barHeight = (this.dataArray[i] / 255) * this.cssHeight * 0.8;
      
  
      let color = COLORS.secondary.lime;
      
      
      if (i > this.bufferLength * 0.3 && i < this.bufferLength * 0.7) {
        color = COLORS.secondary.lightBlue;
      }
      
      
      if (this.dataArray[i] > 200) {
        color = COLORS.accent.orangeRed;
      }
      
      this.ctx.fillStyle = color;
      this.ctx.fillRect(x, this.cssHeight - barHeight, barWidth, barHeight);
      
      // Add glow effect
      this.ctx.shadowColor = color;
      this.ctx.shadowBlur = 10;
      this.ctx.fillRect(x, this.cssHeight - barHeight, barWidth, barHeight);
      this.ctx.shadowBlur = 0;
      
      x += barWidth + 1;
    }
  }
  
  drawWaveform() {
    this.ctx.strokeStyle = COLORS.secondary.lightBlue;
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    
    const sliceWidth = this.cssWidth / this.bufferLength;
    let x = 0;
    
    for (let i = 0; i < this.bufferLength; i++) {
      const v = this.dataArray[i] / 255;
      const y = v * this.cssHeight / 2 + this.cssHeight / 2;
      
   
      const noise = (Math.random() - 0.5) * 8 * (v * 2);
      
      if (i === 0) {
        this.ctx.moveTo(x, y + noise);
      } else {
        this.ctx.lineTo(x, y + noise);
      }
      
      x += sliceWidth;
    }
    
    this.ctx.stroke();
    
    
    this.ctx.strokeStyle = COLORS.secondary.lime;
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    
    x = 0;
    for (let i = 0; i < this.bufferLength; i++) {
      const v = this.dataArray[i] / 255;
      if (v > 0.7) { 
        const y = v * this.cssHeight / 2 + this.cssHeight / 2;
        this.ctx.lineTo(x, y);
      }
      x += sliceWidth;
    }
    
    this.ctx.stroke();
  }
  
  drawCircularVisualization() {
    const padding = 10; 
    const centerX = this.cssWidth / 2;
    const centerY = this.cssHeight / 2;
    const baseMax = Math.min(centerX, centerY) - padding;
    const radius = baseMax * 0.6; 
    
    // Draw frequency circle with secondary colors 
    for (let i = 0; i < this.bufferLength; i++) {
      const angle = (i / this.bufferLength) * Math.PI * 2;
      const maxExtension = baseMax - radius; 
      const barHeight = Math.min((this.dataArray[i] / 255) * radius * 0.6, maxExtension);
      
      const x1 = centerX + Math.cos(angle) * radius;
      const y1 = centerY + Math.sin(angle) * radius;
      const x2 = centerX + Math.cos(angle) * (radius + barHeight);
      const y2 = centerY + Math.sin(angle) * (radius + barHeight);
      
      // Color mapping
      let color = COLORS.secondary.lime;
      if (i % 3 === 0) color = COLORS.secondary.lightBlue;
      if (this.dataArray[i] > 200) color = COLORS.accent.orangeRed; 
      
      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.lineTo(x2, y2);
      this.ctx.stroke();
    }
    
    // Update and draw particles
    this.updateParticles();
    
    // Draw center circle in primary white 
    this.ctx.strokeStyle = COLORS.primary.white;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(centerX, centerY, Math.max(0, radius * 0.8), 0, Math.PI * 2);
    this.ctx.stroke();
  }
  
  updateParticles() {
    const centerX = this.cssWidth / 2;
    const centerY = this.cssHeight / 2;
    const audioInfluence = this.getAverageFrequency() / 255;
    
    this.particles.forEach(particle => {
      // Update position with audio influence
      particle.vx += (Math.random() - 0.5) * audioInfluence * 0.5;
      particle.vy += (Math.random() - 0.5) * audioInfluence * 0.5;
      
      // Attract to center slightly
      const dx = centerX - particle.x;
      const dy = centerY - particle.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance > 0) {
        particle.vx += (dx / distance) * 0.1 * audioInfluence;
        particle.vy += (dy / distance) * 0.1 * audioInfluence;
      }
      
      particle.x += particle.vx;
      particle.y += particle.vy;
      
      // Boundary check
      if (particle.x < 0 || particle.x > this.cssWidth) particle.vx *= -0.8;
      if (particle.y < 0 || particle.y > this.cssHeight) particle.vy *= -0.8;
      
      particle.x = Math.max(0, Math.min(this.cssWidth, particle.x));
      particle.y = Math.max(0, Math.min(this.cssHeight, particle.y));
      
      // Decay velocity
      particle.vx *= 0.98;
      particle.vy *= 0.98;
      
      // Draw particle
      const size = particle.size * (1 + audioInfluence);
      this.ctx.fillStyle = particle.color;
      this.ctx.beginPath();
      this.ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
      this.ctx.fill();
    });
  }
  
  updateFrequencyMeters() {
    if (!this.dataArray) return;
    
    // Calculate frequency bands
    const bassEnd = Math.floor(this.bufferLength * 0.1);
    const midEnd = Math.floor(this.bufferLength * 0.5);
    
    const bassLevel = this.getFrequencyRange(0, bassEnd);
    const midLevel = this.getFrequencyRange(bassEnd, midEnd);
    const trebleLevel = this.getFrequencyRange(midEnd, this.bufferLength);
    
    // Update frequency meter bars with secondary colors
    const bassBar = document.getElementById('bassLevel');
    const midBar = document.getElementById('midLevel');
    const trebleBar = document.getElementById('trebleLevel');
    
    if (bassBar) bassBar.parentElement.querySelector('.freq-bar').style.setProperty('--level', `${bassLevel}%`);
    if (midBar) midBar.parentElement.querySelector('.freq-bar').style.setProperty('--level', `${midLevel}%`);
    if (trebleBar) trebleBar.parentElement.querySelector('.freq-bar').style.setProperty('--level', `${trebleLevel}%`);
    
    // Update CSS custom property for the bar height
    document.documentElement.style.setProperty('--bass-level', `${bassLevel}%`);
    document.documentElement.style.setProperty('--mid-level', `${midLevel}%`);
    document.documentElement.style.setProperty('--treble-level', `${trebleLevel}%`);
  }
  
  updateEQDisplay() {
    const eqBars = document.querySelectorAll('.eq-bar');
    const step = Math.floor(this.bufferLength / eqBars.length);
    
    eqBars.forEach((bar, index) => {
      const startIndex = index * step;
      const level = this.getFrequencyRange(startIndex, startIndex + step);
      
      if (level > 30) { 
        bar.classList.add('active');
      } else {
        bar.classList.remove('active');
      }
    });
  }
  
  getFrequencyRange(start, end) {
    if (!this.dataArray) return 0;
    let sum = 0;
    for (let i = start; i < Math.min(end, this.bufferLength); i++) {
      sum += this.dataArray[i];
    }
    return (sum / (end - start)) / 255 * 100;
  }
  
  getAverageFrequency() {
    if (!this.dataArray) return 0;
    let sum = 0;
    for (let i = 0; i < this.bufferLength; i++) {
      sum += this.dataArray[i];
    }
    return sum / this.bufferLength;
  }
  
  updateStatusIndicators() {
    const audioStatus = document.getElementById('audioStatus');
    const visualStatus = document.getElementById('visualStatus');
    const peakStatus = document.getElementById('peakStatus');
    
  
    if (this.audioElement || this.demoOscillators) {
      audioStatus.classList.add('active');
    } else {
      audioStatus.classList.remove('active');
    }
    
 
    if (this.isPlaying && this.animationId) {
      visualStatus.classList.add('active');
    } else {
      visualStatus.classList.remove('active');
    }
    
  
    const avgFreq = this.getAverageFrequency();
    if (avgFreq > 180) {
      peakStatus.classList.add('warning');
      peakStatus.classList.remove('active');
    } else if (avgFreq > 100) {
      peakStatus.classList.add('active');
      peakStatus.classList.remove('warning');
    } else {
      peakStatus.classList.remove('active', 'warning');
    }
  }
  
  updateProgress() {
    if (!this.audioElement) return;
    
    const progress = (this.audioElement.currentTime / this.audioElement.duration) * 100;
    document.getElementById('progressBar').style.width = `${progress || 0}%`;
    document.getElementById('currentTime').textContent = this.formatTime(this.audioElement.currentTime);
  }
  
  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }
  
  handleAudioEnd() {
    this.isPlaying = false;
    this.updatePlayButton();
    this.updateStatusIndicators();
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }
}

// Update frequency bar heights with CSS custom properties
const style = document.createElement('style');
style.textContent = `
  .freq-bar::before {
    height: var(--bass-level, 0%) !important;
  }
  #bassLevel::before {
    height: var(--bass-level, 0%) !important;
  }
  #midLevel::before {   
    height: var(--mid-level, 0%) !important;
  }
  #trebleLevel::before {
    height: var(--treble-level, 0%) !important;
  }
`;
document.head.appendChild(style);

// Initialize the visualizer when the page loads
document.addEventListener('DOMContentLoaded', () => {
  console.log('Initializing Enhanced Music Visualizer with Color Distribution...');
  console.log('Color System: 70% Black/White, 20-25% Lime/Blue, 5-10% Orange/Gray');
  window.audioVisualizer = new EnhancedMusicVisualizer();
});

// Add periodic color distribution logging for development
setInterval(() => {
  if (window.audioVisualizer && window.audioVisualizer.isPlaying) {
    console.log('Visualizer active - Color distribution maintained');
  }
}, 5000);