/** One French example with its translation; the card's word is set in semibold wherever it appears verbatim. */
export function ExampleSentence({ word, fr, translation }: { word: string; fr: string; translation?: string }) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The capture group keeps each match, so odd entries are the word itself.
  const parts = fr.split(new RegExp(`((?<!\\p{L})${escaped}(?!\\p{L}))`, 'giu'));
  return (
    <div className="space-y-1">
      <p lang="fr" className="font-serif text-base leading-snug text-ink-900">
        {parts.map((part, index) =>
          index % 2 ? (
            <strong key={index} className="font-semibold">
              {part}
            </strong>
          ) : (
            part
          ),
        )}
      </p>
      {translation && <p className="text-sm text-ink-600">{translation}</p>}
    </div>
  );
}
