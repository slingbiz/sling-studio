import { useState, type MouseEvent } from 'react';
import { canRunAsUser, showToast } from '@devvit/web/client';
import { RULES, type PuzzleView, type ShareResponse } from '../../shared/api';
import { call } from '../api';

type Props = { view: PuzzleView; onNext: () => void; onShared: () => void };

export const ResultCard = ({ view, onNext, onShared }: Props) => {
  const [sharing, setSharing] = useState(false);
  const won = view.status === 'won';

  const share = async (e: MouseEvent) => {
    setSharing(true);
    try {
      const asUser = await canRunAsUser(e.nativeEvent).catch(() => false);
      await call<ShareResponse>('share', { asUser });
      onShared();
      showToast('Shared to comments!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not share');
    } finally {
      setSharing(false);
    }
  };

  return (
    <section className={`result ${won ? 'won' : 'lost'}`}>
      <p className="result-title">{won ? '🎉 Victory!' : '🎬 Game over'}</p>
      <p className="answer">{view.title}</p>
      <dl className="stats">
        <div>
          <dt>Score</dt>
          <dd>
            {view.score}
            <small>/{RULES.startScore}</small>
          </dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{Math.round(view.elapsedMs / 1000)}s</dd>
        </div>
        <div>
          <dt>Letters</dt>
          <dd>
            {view.revealed}
            <small>/{view.totalLetters}</small>
          </dd>
        </div>
      </dl>
      <button className="btn primary" onClick={onNext}>
        Next movie
      </button>
      <button
        className="btn outline"
        onClick={share}
        disabled={sharing || view.shared}
      >
        {view.shared ? 'Shared ✓' : sharing ? 'Sharing…' : 'Share score to comments'}
      </button>
    </section>
  );
};
