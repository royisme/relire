/** Part-of-speech tags as Anki decks write them ("n.f.", "loc.adv."), shared by import and the word card. */
const partOfSpeechTag = '(?:(?:n|m|f|v|t|i|pr|dir|adj|adv|prép|conj|interj|loc|pron|pers|dém|interr|poss|inv)\\.)+';
export const partOfSpeechList = `${partOfSpeechTag}(?: / ${partOfSpeechTag})*`;

const leadingPartOfSpeech = new RegExp(`^((?:\\[[^\\]]+\\] )?${partOfSpeechList})\\s+(\\S[\\s\\S]*)$`);

/** An imported answer stores "[note] pos meaning"; the card shows the tag on its own line, above the meaning. */
export function splitImportedBack(back: string): { gloss: string; pos?: string } {
  const match = leadingPartOfSpeech.exec(back);
  return match ? { pos: match[1], gloss: match[2] } : { gloss: back };
}
