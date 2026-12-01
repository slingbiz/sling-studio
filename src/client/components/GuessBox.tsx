import { useState, type FormEvent } from 'react';
import type { GuessOutcome } from '../../shared/api';

type Props = {
  busy: boolean;
  lettersTried: string[];
  onGuess: (text: string) => Promise<GuessOutcome | undefined>;
  onReveal: () => void;
};

export const GuessBox = ({ busy, lettersTried, onGuess, onReveal }: Props) => {
  const [text, setText] = useState('');
  const [shaking, setShaking] = useState(false);

  const isSingleChar = text.trim().length === 1;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const outcome = await onGuess(text);
    if (outcome !== 'correct') {
      setText('');
      if (outcome === 'wrong' || outcome === 'letter-miss') {
        setShaking(true);
      }
    }
  };

  return (
    <form className="guess" onSubmit={submit}>
      <input
        className={shaking ? 'shake' : undefined}
        onAnimationEnd={() => setShaking(false)}
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        enterKeyHint="go"
        maxLength={100}
        placeholder="Type a letter or the full title…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {lettersTried.length > 0 && (
        <p style={{ fontSize: 13, color: 'var(--muted, #888)', margin: '4px 0' }}>
          Tried: {lettersTried.map((l) => l.toUpperCase()).join(' ')}
        </p>
      )}
      <div className="row">
        <button
          type="button"
          className="btn ghost"
          onClick={onReveal}
          disabled={busy}
        >
          Reveal letter
        </button>
        <button
          type="submit"
          className="btn primary"
          disabled={busy || !text.trim()}
        >
          {isSingleChar ? 'Try letter' : 'Guess'}
        </button>
      </div>
    </form>
  );
};
