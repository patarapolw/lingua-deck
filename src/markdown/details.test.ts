import { splitDetails } from './details';

describe('splitDetails', () => {
  it('returns null without a details block', () => {
    expect(splitDetails('plain **text**')).toBeNull();
    expect(splitDetails('Write `<details>` here.')).toBeNull();
    expect(splitDetails('```html\n<details>x</details>\n```')).toBeNull();
  });

  it('cuts the text around a block and reads its summary', () => {
    expect(
      splitDetails(
        'before\n\n<details>\n<summary>More **words**</summary>\n\n- one\n- two\n\n</details>\n\nafter',
      ),
    ).toEqual([
      { kind: 'markdown', text: 'before' },
      { kind: 'details', text: '- one\n- two', summary: 'More **words**', open: false },
      { kind: 'markdown', text: 'after' },
    ]);
  });

  it('keeps a fenced block inside a details block as it is', () => {
    const yaml = '```yaml\nexamples:\n  - ko: "**밥** 먹었어요?"\n```';
    expect(
      splitDetails(
        `Answer.\n\n<details>\n<summary>New sentences</summary>\n\n${yaml}\n\n</details>`,
      ),
    ).toEqual([
      { kind: 'markdown', text: 'Answer.' },
      { kind: 'details', text: yaml, summary: 'New sentences', open: false },
    ]);
  });

  it('reads the open attribute, in any case', () => {
    expect(splitDetails('<details open>x</details>')).toMatchObject([{ open: true }]);
    expect(splitDetails('<DETAILS class="a" OPEN="">x</DETAILS>')).toMatchObject([{ open: true }]);
    expect(splitDetails('<details class="opened">x</details>')).toMatchObject([{ open: false }]);
  });

  it('gives a block without a summary none', () => {
    expect(splitDetails('<details>hidden</details>')).toEqual([
      { kind: 'details', text: 'hidden', summary: null, open: false },
    ]);
    expect(splitDetails('<details><summary> </summary>hidden</details>')).toMatchObject([
      { summary: null, text: 'hidden' },
    ]);
  });

  it('keeps a block inside another in the outer one', () => {
    const parts = splitDetails(
      '<details><summary>Outer</summary>\n\na\n\n' +
        '<details><summary>Inner</summary>\n\nb\n\n</details>\n\nc\n\n</details>',
    );
    expect(parts).toHaveLength(1);
    expect(parts![0]).toMatchObject({ summary: 'Outer' });
    expect(splitDetails(parts![0].text)?.map((part) => part.kind)).toEqual([
      'markdown',
      'details',
      'markdown',
    ]);
  });

  it('runs a block that is never closed to the end', () => {
    expect(splitDetails('a\n\n<details><summary>S</summary>\n\nrest')).toEqual([
      { kind: 'markdown', text: 'a' },
      { kind: 'details', text: 'rest', summary: 'S', open: false },
    ]);
  });

  it('ignores a closing tag with no block open', () => {
    expect(splitDetails('</details> a <details>b</details>')).toEqual([
      { kind: 'markdown', text: '</details> a' },
      { kind: 'details', text: 'b', summary: null, open: false },
    ]);
  });
});
