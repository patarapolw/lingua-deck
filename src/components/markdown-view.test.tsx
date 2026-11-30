import { fireEvent, render, screen } from '@testing-library/react-native';

import { MarkdownView } from '@/components/markdown-view';
import { Strings } from '@/constants/strings';

// The block the AI's system prompt asks for at the end of an answer.
const ANSWER =
  'It means **rice**.\n\n<details>\n<summary>New sentences</summary>\n\n' +
  '```yaml\nexamples:\n  - ko: "**밥** 먹었어요?"\n```\n\n</details>';

describe('MarkdownView', () => {
  it('keeps a details block closed until its summary is tapped, and shows no tags', async () => {
    await render(<MarkdownView text={ANSWER} />);

    expect(screen.getByText('rice')).toBeTruthy();
    const summary = screen.getByRole('button', { name: 'New sentences' });
    expect(summary.props.accessibilityState).toMatchObject({ expanded: false });
    expect(screen.queryByText(/examples:/)).toBeNull();
    expect(screen.queryByText(/<\/?(details|summary)/)).toBeNull();

    await fireEvent.press(summary);
    expect(screen.getByText(/examples:/)).toBeTruthy();
    expect(summary.props.accessibilityState).toMatchObject({ expanded: true });

    await fireEvent.press(summary);
    expect(screen.queryByText(/examples:/)).toBeNull();
  });

  it('renders the summary as Markdown', async () => {
    await render(
      <MarkdownView text={'<details><summary>More **words**</summary>\n\ninside\n\n</details>'} />,
    );

    expect(screen.getByText('words')).toBeTruthy();
    expect(screen.queryByText(/\*\*/)).toBeNull();
    // Screen readers hear it without the marks.
    expect(screen.getByRole('button', { name: 'More words' })).toBeTruthy();
  });

  it('starts an open block shown, and names a block without a summary', async () => {
    await render(<MarkdownView text={'<details open>\n\nshown\n\n</details>'} />);

    expect(screen.getByText('shown')).toBeTruthy();
    expect(screen.getByRole('button', { name: Strings.markdown.details })).toBeTruthy();
  });

  it('opens a block inside another on its own', async () => {
    await render(
      <MarkdownView
        text={
          '<details><summary>Outer</summary>\n\na\n\n' +
          '<details><summary>Inner</summary>\n\nb\n\n</details>\n\n</details>'
        }
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Outer' }));
    expect(screen.getByText('a')).toBeTruthy();
    expect(screen.queryByText('b')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Inner' }));
    expect(screen.getByText('b')).toBeTruthy();
  });

  it('leaves Markdown without a details block as it was', async () => {
    await render(<MarkdownView text={'Write `<details>` to fold text.'} />);

    expect(screen.getByText('<details>')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
