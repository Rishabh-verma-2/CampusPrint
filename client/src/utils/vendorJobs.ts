import type { PrintJob } from '../types';

export function filterAndDedupeVendorJobs(jobs: PrintJob[], searchTerm: string): PrintJob[] {
  const uniqueJobs = jobs.filter(
    (job, idx, arr) => arr.findIndex((j) => j._id === job._id) === idx
  );

  if (!searchTerm.trim()) return uniqueJobs;

  const s = searchTerm.trim().toLowerCase();
  return uniqueJobs.filter((job) => {
    const token = job.publicToken?.toLowerCase() || '';
    const studentObj = typeof job.studentId === 'object' ? (job.studentId as any) : null;
    const name = (job.customerName || studentObj?.name || '').toLowerCase();
    const identifier = (
      job.customerIdentifier ||
      studentObj?.enrollmentNumber ||
      studentObj?.phone ||
      ''
    ).toLowerCase();
    const primaryDoc =
      job.documentId && typeof job.documentId === 'object'
        ? ((job.documentId as any)?.originalName || '').toLowerCase()
        : '';
    const extraDocs = Array.isArray(job.documentIds)
      ? (job.documentIds as any[])
          .map((d) => (typeof d === 'object' ? (d?.originalName || '').toLowerCase() : ''))
          .join(' ')
      : '';

    return (
      token.includes(s) ||
      name.includes(s) ||
      identifier.includes(s) ||
      primaryDoc.includes(s) ||
      extraDocs.includes(s)
    );
  });
}

export function playVendorAlertChime(audioCtxRef: { current: AudioContext | null }): void {
  try {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, ctx.currentTime);
    oscillator.frequency.setValueAtTime(1100, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.4);
  } catch {
    // Graceful no-op when audio is blocked or unsupported
  }
}
