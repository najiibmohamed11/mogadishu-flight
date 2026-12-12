// Continuous, filtered airflow and rolling noise. Keep them independent from
// engine power so cutting thrust doesn't silence a gliding aircraft.
export function soundscape(ctx) {
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const samples = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = samples.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  function noise(freq, q) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    source.buffer = samples;
    source.loop = true;
    amp.gain.value = 0;
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    source.connect(filter).connect(amp).connect(master);
    source.start(0, Math.random() * 3);
    return { filter, amp };
  }
  const wind = noise(560, 0.63),
    rumble = noise(60, 1.32),
    turbine = noise(250, 0.72),
    hydraulics = noise(820, 4);
  const motors = [44, 45.1, 91, 184, 395, 403].map((hz, i) => {
    const wave = ctx.createOscillator(),
      amp = ctx.createGain(),
      pan = ctx.createStereoPanner();
    wave.type = "sine";
    amp.gain.value = 0;
    pan.pan.value = i % 2 ? 0.46 : -0.46;
    wave.connect(pan).connect(amp).connect(master);
    wave.start();
    return { wave, amp, hz };
  });
  function pulse(freq, level, decay) {
    const now = ctx.currentTime;
    const wave = ctx.createOscillator(),
      amp = ctx.createGain();
    wave.frequency.value = freq;
    amp.gain.value = level;
    amp.gain.exponentialRampToValueAtTime(0.0001, now + decay);
    wave.connect(amp).connect(master);
    wave.start();
    wave.stop(now + decay);
  }
  let previous,
    ground,
    config,
    warningAt = 0,
    gearWasMoving = false;
  function set(param, value, rate = 0.08) {
    param.setTargetAtTime(value, ctx.currentTime, rate);
  }
  return (f, enabled, inside) => {
    const now = ctx.currentTime,
      speed = Math.min(1.6, Math.abs(f.v) / 110);
    set(master.gain, enabled ? 0.65 : 0, 0.035);
    const power = f.power,
      spool = (f.engine ? 0.2 : 0) + power * 0.8;
    const gearMoving = f.gearPosition > 0 && f.gearPosition < 1;
    const settings = [
      f.parking,
      f.flaps,
      f.gear,
      f.spoilers,
      f.engine,
      f.pushback,
      f.reverse,
    ].join();
    if (previous === f && enabled) {
      if (inside && config !== settings) {
        pulse(475, 0.095, 0.055);
        pulse(1450, 0.045, 0.033);
      }
      if ((gearWasMoving && !gearMoving) || (!ground && f.onGround)) {
        pulse(58, 0.35, 0.46);
        pulse(96, 0.14, 0.3);
      }
      if (inside && f.stall && now > warningAt) {
        pulse(660, 0.105, 0.41);
        warningAt = now + 0.51;
      }
    }
    config = settings;
    previous = f;
    ground = f.onGround;
    gearWasMoving = gearMoving;
    set(hydraulics.amp.gain, gearMoving ? 0.155 : 0);
    set(rumble.amp.gain, f.onGround ? speed * (f.braking ? 1.8 : 0.88) : 0);
    set(rumble.filter.frequency, 50 + speed * 61);
    set(wind.filter.frequency, inside ? 400 + speed * 210 : 745 + speed * 410);
    set(
      wind.amp.gain,
      speed *
        (inside ? 0.17 : 0.23) *
        (1 + 0.28 * f.gearPosition + 0.4 * f.spoilers),
    );
    set(
      turbine.amp.gain,
      (inside ? 0.28 : 0.67) * spool + (f.reverse ? 0.35 : 0),
    );
    set(turbine.filter.frequency, (inside ? 125 : 205) + spool * 215);
    motors.forEach(({ amp, wave, hz }, i) => {
      set(wave.frequency, hz * (0.85 + power * 1.7));
      set(amp.gain, (spool * (inside ? 0.055 : 0.095)) / (1 + i * 0.65));
    });
  };
}
