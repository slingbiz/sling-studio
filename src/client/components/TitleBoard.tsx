type Props = { mask: (string | null)[] };

/** Renders the masked title, keeping each word on one line so tiles never split mid-word. */
export const TitleBoard = ({ mask }: Props) => {
  const words: { ch: string | null; i: number }[][] = [[]];
  mask.forEach((ch, i) => {
    if (ch === ' ') words.push([]);
    else words[words.length - 1]!.push({ ch, i });
  });

  return (
    <div className="board" aria-label="Movie title">
      {words.map((word, w) => (
        <span className="word" key={w}>
          {word.map(({ ch, i }) =>
            ch === null ? (
              <span className="tile hidden" key={i} aria-label="hidden letter">
                _
              </span>
            ) : /[\p{L}\p{N}]/u.test(ch) ? (
              <span className="tile shown" key={`${i}-${ch}`}>
                {ch}
              </span>
            ) : (
              <span className="punct" key={i}>
                {ch}
              </span>
            )
          )}
        </span>
      ))}
    </div>
  );
};
