// The audio chain, shared by the extension and the offline test.
//  in -> mid/side split: mid (centre, where films put voices) gets the speech EQ and a lift,
//        side (wide music and effects) is turned down
//     -> bass cut -> compressor -> makeup -> limiter -> out (wet)
//  in -> out (dry, for A/B)
function buildChain(ctx, input, output) {
  const split = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 });
  const merge = new ChannelMergerNode(ctx, { numberOfInputs: 2 });
  const g = (gain) => new GainNode(ctx, { gain });
  const mid = g(1), side = g(1);
  input.connect(split);
  split.connect(g(0.5), 0).connect(mid); split.connect(g(0.5), 1).connect(mid);
  split.connect(g(0.5), 0).connect(side); split.connect(g(-0.5), 1).connect(side);

  const speech = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 2500, Q: 0.8 });
  const midGain = g(1), sideGain = g(1);
  mid.connect(speech).connect(midGain);
  side.connect(sideGain);
  // L = mid + side, R = mid - side
  midGain.connect(merge, 0, 0); midGain.connect(merge, 0, 1);
  sideGain.connect(merge, 0, 0); sideGain.connect(g(-1)).connect(merge, 0, 1);

  const highPass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 50, Q: 0.7 });
  const lowShelf = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 160 });
  const comp = new DynamicsCompressorNode(ctx, { knee: 10, attack: 0.005, release: 0.3 });
  const makeup = g(1);
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -2, knee: 0, ratio: 20, attack: 0.001, release: 0.1 });
  const wet = g(1), dry = g(0);
  merge.connect(highPass).connect(lowShelf).connect(comp).connect(makeup).connect(limiter).connect(wet).connect(output);
  input.connect(dry).connect(output);

  // Meters: level going in, level coming out of the processed path.
  const before = new AnalyserNode(ctx, { fftSize: 2048 }), after = new AnalyserNode(ctx, { fftSize: 2048 });
  input.connect(before); limiter.connect(after);
  // Route the meters into a silent sink so Chrome always keeps them running.
  const sink = new GainNode(ctx, { gain: 0 }); before.connect(sink); after.connect(sink); sink.connect(output);
  const buf = new Float32Array(2048);
  const level = (an) => { an.getFloatTimeDomainData(buf); let x = 0; for (const v of buf) x += v * v;
    return Math.max(-60, 20 * Math.log10(Math.sqrt(x / buf.length) || 1e-6)); };

  const ramp = (param, v) => param.setTargetAtTime(v, ctx.currentTime, 0.05);
  return {
    strength: 0, bypass: false,
    tune(k) {
      k = Math.min(1, Math.max(0, k));
      ramp(sideGain.gain, 1 - 0.5 * k);                 // wide music/effects down, up to -6 dB
      ramp(speech.gain, 2 + 5 * k);                     // voice band on the centre only
      ramp(midGain.gain, Math.pow(10, (2 * k) / 20));   // centre up, up to +2 dB
      ramp(lowShelf.gain, -6 * k);                      // booms and rumble down
      ramp(comp.threshold, -20 - 16 * k);
      ramp(comp.ratio, 2 + 4 * k);
      ramp(makeup.gain, Math.pow(10, (-4 * k) / 20));   // the compressor adds its own makeup; pull some back
      this.strength = k;
    },
    setBypass(b) {
      ramp(wet.gain, b ? 0 : 1); ramp(dry.gain, b ? 1 : 0);
      this.bypass = b;
    },
    reduction: () => comp.reduction,
    levels: () => ({ before: level(before), after: level(after) }),
  };
}
