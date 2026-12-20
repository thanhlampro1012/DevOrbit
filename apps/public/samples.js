// Không tải WAV hay tạo AudioContext cho đến khi người xem chọn một mẫu.
(() => {
  const player = document.querySelector('.sample-player');
  if (!player) return;
  const w = (vi, en) => document.documentElement.lang === 'en' ? en : vi;
  const note = player.querySelector('[role="status"]');
  const voice = new URL('assets/clips/voice-example.wav', document.currentScript.src);
  let current;

  function playRain(context) {
    const rate = 22050;
    const buffer = context.createBuffer(1, rate * 5, rate);
    const samples = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < samples.length; i++) {
      const noise = Math.random() * 2 - 1;
      low = .94 * low + .06 * noise;
      const fade = Math.min(1, i / 5000, (samples.length - i) / 8000);
      samples[i] = fade * (low * .35 + noise * .014);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => { if (context === current?.context) stop(); };
    source.start();
  }

  function stop() {
    if (!current) return;
    const { context, button, audio, tail } = current;
    current = null;
    clearTimeout(tail);
    if (audio) audio.pause();
    if (context) context.close().catch(() => {});
    button.setAttribute('aria-pressed', 'false');
    note.textContent = w('Đã dừng.', 'Stopped.');
  }

  async function listen(button) {
    const toggleOff = current?.button === button;
    stop();
    if (toggleOff) return;
    const session = { button };
    current = session;
    try {
      button.setAttribute('aria-pressed', 'true');
      note.textContent = w('Bấm lại để dừng.', 'Press again to stop.');
      const kind = button.dataset.sound;
      if (kind === 'rain') {
        const context = session.context = new AudioContext();
        if (context.state === 'suspended') await context.resume();
        if (session === current) playRain(context);
        return;
      }
      const audio = session.audio = new Audio(voice.href);
      audio.volume = .8;
      const echo = kind === 'echo';
      if (echo) {
        const context = session.context = new AudioContext();
        const source = context.createMediaElementSource(audio);
        const delay = context.createDelay();
        const wet = context.createGain();
        const master = context.createGain();
        delay.delayTime.value = .24;
        wet.gain.value = .32;
        master.gain.value = .9;
        source.connect(master);
        source.connect(delay).connect(wet).connect(master);
        master.connect(context.destination);
        if (context.state === 'suspended') await context.resume();
        if (session !== current) return;
      }
      audio.onended = () => {
        if (session === current) session.tail = setTimeout(stop, echo ? 270 : 0);
      };
      await audio.play();
    } catch {
      if (session !== current) return;
      stop();
      note.textContent = w('Chưa phát được âm thanh. Kiểm tra cài đặt trình duyệt rồi thử lại.', 'Audio unavailable. Check your browser settings and try again.');
    }
  }

  const buttons = player.querySelectorAll('[data-sound]');
  for (const button of buttons) {
    if (!window.AudioContext && button.dataset.sound !== 'dry') button.hidden = true;
    else button.onclick = () => listen(button);
  }
  if (!player.querySelector('[data-sound]:not([hidden])')) return;
  player.querySelector('div').hidden = false;
  note.textContent = window.AudioContext ? w('Chọn âm mẫu để nghe.', 'Choose a sound to play.')
    : w('Trình duyệt chỉ hỗ trợ bản gốc.', 'Only the original is available in this browser.');
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
})();
