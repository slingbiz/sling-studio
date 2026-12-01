import { RULES } from '../shared/api';
import { GuessBox } from './components/GuessBox';
import { ResultCard } from './components/ResultCard';
import { TitleBoard } from './components/TitleBoard';
import { useGame } from './hooks/useGame';

export const App = () => {
  const { view, busy, elapsedMs, liveScore, next, reveal, guess, markShared } =
    useGame();

  if (!view) return <main className="app center">Loading…</main>;

  const over = view.status === 'won' || view.status === 'lost';

  return (
    <main className="app">
      <header className="top">
        <span className="badge">🎬 Guess the Movie</span>
        {view.status === 'playing' ? (
          <span className="live">
            ⏱ {Math.floor(elapsedMs / 1000)}s · <b>{liveScore}</b> pts
          </span>
        ) : (
          <span className="live">
            Total: {view.stats.totalScore} pts · {view.stats.solved} solved
          </span>
        )}
      </header>

      {view.status !== 'new' && (
        <>
          <div className="chips">
            <span className="chip">📅 {view.year}</span>
            <span className="chip">🎭 {view.genre}</span>
            <span className="chip">
              🔤 {view.revealed}/{view.totalLetters}
            </span>
          </div>

          <TitleBoard mask={view.mask} />

          <p className="clue">💡 {view.clue}</p>
        </>
      )}

      {view.status === 'new' && (
        <section className="intro">
          <p>
            A letter unlocks every {RULES.revealEveryMs / 1000}s. Type one
            letter to check it, or the full title to win.
            <br />−{RULES.perSecond}/sec · −{RULES.perLetter}/letter · −
            {RULES.perWrongGuess}/wrong guess
          </p>
          <button
            className="btn primary big"
            onClick={next}
            disabled={busy || !view.username}
          >
            {view.username ? 'Start' : 'Log in to play'}
          </button>
        </section>
      )}

      {view.status === 'playing' && (
        <GuessBox
          busy={busy}
          lettersTried={view.lettersTried}
          onGuess={guess}
          onReveal={reveal}
        />
      )}

      {over && (
        <ResultCard view={view} onNext={next} onShared={markShared} />
      )}
    </main>
  );
};
