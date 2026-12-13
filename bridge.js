const GameBridge = {
  soundEnabled: true,
  hapticsEnabled: true,
  audioCtx: null,

  init() {
    const saved = JSON.parse(localStorage.getItem('rb3d_settings') || '{}');
    if (typeof saved.sound === 'boolean') this.soundEnabled = saved.sound;
    if (typeof saved.haptics === 'boolean') this.hapticsEnabled = saved.haptics;
  },

  saveSettings() {
    localStorage.setItem('rb3d_settings', JSON.stringify({
      sound: this.soundEnabled,
      haptics: this.hapticsEnabled
    }));
  },

  ensureAudio() {
    if (!this.audioCtx && this.soundEnabled) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  },

  playTone(type) {
    if (!this.soundEnabled) return;
    this.ensureAudio();
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);

    if (type === 'launch') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.26);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.start(now); osc.stop(now + 0.27);
    } else if (type === 'impact') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now); osc.stop(now + 0.16);
    } else if (type === 'tnt') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(105, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.44);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now); osc.stop(now + 0.45);
    } else if (type === 'bounce') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(820, now + 0.19);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now); osc.stop(now + 0.2);
    } else if (type === 'coin') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.setValueAtTime(1240, now + 0.08);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now); osc.stop(now + 0.22);
    }
  },

  vibrate(ms = 30) {
    if (!this.hapticsEnabled) return;
    if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === 'function') {
      window.AndroidBridge.vibrate(ms);
    } else if (navigator.vibrate) {
      navigator.vibrate(ms);
    }
  },

  requestRewardedBonus(placement, onReward) {
    if (window.AndroidBridge && typeof window.AndroidBridge.showRewardedAd === 'function') {
      window._pendingRewardCallback = onReward;
      window.AndroidBridge.showRewardedAd(placement);
    } else {
      onReward(true);
    }
  },

  notifyRunCompleted(runCount) {
    if (window.AndroidBridge && typeof window.AndroidBridge.onRunCompleted === 'function') {
      window.AndroidBridge.onRunCompleted(runCount);
    }
  },

  openPrivacyPolicy() {
    window.location.href = 'privacy.html';
  }
};

window.onNativeRewardGranted = function() {
  if (typeof window._pendingRewardCallback === 'function') {
    window._pendingRewardCallback(false);
    window._pendingRewardCallback = null;
  }
};
