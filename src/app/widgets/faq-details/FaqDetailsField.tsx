import { ControlBlock } from '@ui/control/ControlBlock';
import { FormattedTextInput } from '@ui/control/FormattedTextInput';

/** Past this a question reads as a paragraph rather than a title. */
const LONG_QUESTION = 100;

/** The question is the post's title: a long one is nudged to move its context into Details. */
export function longQuestionWarning(question: string): string | undefined {
  return question.trim().length > LONG_QUESTION
    ? 'Keep it short: rule quotes and page numbers go in Details.'
    : undefined;
}

/** Callers own the description's value and where it is saved; this owns the Details field's label, size and coaching placeholder. */
export function FaqDetailsField({
  name,
  value,
  onChange,
}: {
  name?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <ControlBlock
      title="Details"
      input={(fieldProps) => (
        <FormattedTextInput
          {...fieldProps}
          name={name}
          rows={5}
          placeholder="Keep the question short. Put rule quotes and page numbers here."
          value={value}
          onChange={onChange}
        />
      )}
    />
  );
}
