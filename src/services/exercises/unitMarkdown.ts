/**
 * The learner's answers on one unit as Markdown, for the sheet's export: the
 * unit's title, instruction and passage, then each item as the learner did it.
 * A blank or an inline choice gets the learner's words in place, in bold (an
 * empty one stays a line); any other item keeps its prompt and options with the
 * answer under them. Verdicts, reference answers and feedback are left out on
 * purpose. Labels follow the UI language.
 */
import type { TFunction } from 'i18next';
import { effectiveItemType, type ExerciseAnswer, type ExerciseUnit } from '../../types/exercises';
import { choiceGroups, countBlanks, recordedAnswerText } from './answer';

const filled = (value: string | undefined) => (value?.trim() ? `**${value.trim()}**` : '\\_\\_\\_\\_');

export function unitMarkdown(
  t: TFunction,
  unit: ExerciseUnit,
  items: Record<string, { answer: ExerciseAnswer }>,
): string {
  const lines = [`# ${unit.title}`, '', unit.instruction];
  const passage = unit.readingPassage;
  if (passage) {
    lines.push('');
    if (passage.title) lines.push(`## ${passage.title}`, '');
    lines.push(passage.content);
  }
  for (const item of unit.items) {
    const type = effectiveItemType(item, unit);
    const { answer } = items[item.id];
    const blanks = countBlanks(item.prompt);
    if (type === 'CHOICE_SELECT' && choiceGroups(item.prompt).length > 0) {
      let group = 0;
      lines.push(
        '',
        `**${item.itemNumber}.** ${item.prompt.replace(/\{[^}]+\}/g, () => filled(answer.choiceSelections[group++]))}`,
      );
      continue;
    }
    if (blanks > 0) {
      let blank = 0;
      const slots = blanks > 1 ? answer.multiAnswers : [answer.singleAnswer];
      lines.push('', `**${item.itemNumber}.** ${item.prompt.replace(/\[___\]/g, () => filled(slots[blank++]))}`);
      continue;
    }
    lines.push('', `**${item.itemNumber}.** ${item.prompt}`);
    if (item.secondaryPrompt) lines.push('', item.secondaryPrompt);
    if (item.options && type !== 'GENDER_CHECK') lines.push('', ...item.options.map((option) => `- ${option}`));
    lines.push('', `${t('practice.yourAnswer')}: ${recordedAnswerText(type, item, answer).trim() || '—'}`);
  }
  return `${lines.join('\n')}\n`;
}
