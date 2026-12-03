import { useEffect, useRef, useSyncExternalStore } from 'react';

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const subscribeMotion = notify => {
  motionPreference.addEventListener('change', notify);
  return () => motionPreference.removeEventListener('change', notify);
};
const prefersStill = () => motionPreference.matches;
const poster = '/brand/agent-orb-still.jpg';

function speechFrame(scale, tilt, brightness, offset) {
  return {
    transform: `rotate(${tilt}deg) scale(${scale})`,
    filter: `brightness(${brightness})`,
    offset,
  };
}

function speechMotion(words) {
  // Alternate emphasis and leave a little space after punctuation.
  const frames = [speechFrame(1, 0, 1, 0)];
  let time = 0;
  words.forEach((word, i) => {
    const beat = 135 + Math.min(word.length, 12) * 21;
    const stress = Math.min(word.length / 10, 1);
    const tilt = (i % 2 ? -1 : 1) * (3 + stress * 6);
    frames.push(speechFrame(1.07 + stress * 0.09, tilt, 1.15 + stress * .19, time + beat * .45));
    time += beat + (/[.,;:!?]$/.test(word) ? 150 : 0);
    frames.push(speechFrame(1, 0, 1, time));
  });
  return { frames: frames.map(frame => ({ ...frame, offset: frame.offset / time })), duration: time };
}

export default function AgentOrb({ index = 0, color, dialogue, paused = false }) {
  const video = useRef(null);
  const surface = useRef(null);
  const reduced = useSyncExternalStore(subscribeMotion, prefersStill);
  const message = dialogue?.message?.trim();
  const receivedAt = dialogue?.receivedAt;
  const tick = dialogue?.tick;

  useEffect(() => {
    if (reduced || paused || !message || !receivedAt) return;
    const { frames, duration } = speechMotion(message.split(/\s+/u).slice(0, 42));
    const elapsed = Math.max(0, Date.now() - receivedAt);
    if (elapsed >= duration) return;
    const player = video.current;
    const pulse = surface.current.animate(frames, { duration, easing: 'linear' });
    pulse.currentTime = elapsed;
    player.playbackRate = 1.55;
    pulse.onfinish = () => { player.playbackRate = 1; };
    return () => {
      pulse.onfinish = null;
      pulse.cancel();
      player.playbackRate = 1;
    };
  }, [message, receivedAt, tick, paused, reduced]);

  return (
    <span className="agent-orb" aria-hidden="true" style={{ '--orb-hue': `${(index * 137.508) % 360}deg`, '--orb-accent': color }}>
      <span className="agent-orb-surface" ref={surface}>
        {reduced ? <img src={poster} alt="" className="agent-orb-art" /> : (
          <video
            ref={video}
            className="agent-orb-art"
            src="/brand/agent-orb-loop.mp4"
            poster={poster}
            autoPlay muted loop playsInline disablePictureInPicture
            onLoadedMetadata={({ currentTarget }) => {
              currentTarget.currentTime = (index * 2.37) % currentTarget.duration;
            }}
          />
        )}
      </span>
    </span>
  );
}
