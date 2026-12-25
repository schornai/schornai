// Log-spaced frequency bands give the speech range room on the live display.
export function createSpectrumReader(analyser: AnalyserNode, bars: number) {
  const bins = new Uint8Array(analyser.frequencyBinCount);
  const edges = Array.from({ length: bars + 1 }, (_, i) =>
    Math.round(Math.pow(bins.length, i / bars)),
  );
  return () => {
    analyser.getByteFrequencyData(bins);
    return Array.from({ length: bars }, (_, band) => {
      const start = edges[band]!;
      const end = Math.max(start + 1, edges[band + 1]!);
      let peak = 0;
      for (let bin = start; bin < end; bin++)
        peak = Math.max(peak, bins[bin] ?? 0);
      return peak / 255;
    });
  };
}
