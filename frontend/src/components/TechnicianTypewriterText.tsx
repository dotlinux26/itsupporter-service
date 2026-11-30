import { useEffect, useState } from 'react';

const TYPE_INTERVAL_MS = 70;
const DELETE_INTERVAL_MS = 45;
const FULL_TEXT_HOLD_MS = 2200;
const EMPTY_TEXT_HOLD_MS = 350;

interface TechnicianTypewriterTextProps {
  text: string;
}

export function TechnicianTypewriterText({ text }: TechnicianTypewriterTextProps) {
  const [visibleCharacters, setVisibleCharacters] = useState(0);

  useEffect(() => {
    const characters = Array.from(text);
    if (!characters.length) {
      setVisibleCharacters(0);
      return;
    }

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let index = 0;
    let deleting = false;
    let timeoutId = 0;

    const tick = () => {
      if (!deleting && index < characters.length) {
        index += 1;
        setVisibleCharacters(index);
        timeoutId = window.setTimeout(tick, TYPE_INTERVAL_MS);
      } else if (!deleting) {
        timeoutId = window.setTimeout(() => {
          deleting = true;
          tick();
        }, FULL_TEXT_HOLD_MS);
      } else if (index > 0) {
        index -= 1;
        setVisibleCharacters(index);
        timeoutId = window.setTimeout(tick, DELETE_INTERVAL_MS);
      } else {
        timeoutId = window.setTimeout(() => {
          deleting = false;
          tick();
        }, EMPTY_TEXT_HOLD_MS);
      }
    };

    const handleMotionPreferenceChange = (event: MediaQueryListEvent) => {
      window.clearTimeout(timeoutId);
      if (event.matches) {
        setVisibleCharacters(characters.length);
        return;
      }
      index = 0;
      deleting = false;
      setVisibleCharacters(0);
      timeoutId = window.setTimeout(tick, TYPE_INTERVAL_MS);
    };

    motionPreference.addEventListener('change', handleMotionPreferenceChange);
    if (motionPreference.matches) {
      setVisibleCharacters(characters.length);
    } else {
      setVisibleCharacters(0);
      timeoutId = window.setTimeout(tick, TYPE_INTERVAL_MS);
    }

    return () => {
      window.clearTimeout(timeoutId);
      motionPreference.removeEventListener('change', handleMotionPreferenceChange);
    };
  }, [text]);

  if (!text) return null;

  return (
    <span className="technician-typewriter">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{Array.from(text).slice(0, visibleCharacters).join('')}</span>
      <span className="technician-typewriter-caret" aria-hidden="true">|</span>
    </span>
  );
}
