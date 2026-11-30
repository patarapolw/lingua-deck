import { htmlToMarkdown, insertion, markdownForPaste, mayBePaste, pastedText } from './paste';

describe('htmlToMarkdown', () => {
  it('keeps headings, paragraphs, line breaks, emphasis, links and lists', () => {
    expect(
      htmlToMarkdown(
        '<h2>Food</h2><p>Rice is <strong>밥</strong>, and <em>배</em>를 is a pear.<br>Next line.</p>' +
          '<ul><li>one</li><li>two <a href="https://example.com/x">link</a></li></ul>',
      ),
    ).toBe(
      '## Food\n\nRice is **밥**, and *배*를 is a pear.  \nNext line.\n\n- one\n- two [link](https://example.com/x)',
    );
  });

  it('reads bold and italic from the styled spans a browser copies', () => {
    expect(
      htmlToMarkdown(
        '<p><span style="font-weight: 700;">Bold</span> and <span style="font-style: italic">it</span>' +
          ' and <span style="text-decoration: underline;">under</span></p>',
      ),
    ).toBe('**Bold** and *it* and under');
  });

  it('leaves out the parts of a page around its text', () => {
    expect(
      htmlToMarkdown(
        '<header><nav><ul><li>Menu</li></ul></nav></header><main><article><p>The lesson</p>' +
          '<form><button>Buy</button></form></article></main><aside><p>Ad</p></aside>' +
          '<footer>Foot</footer><script>run()</script><style>p {}</style>',
      ),
    ).toBe('The lesson');
  });

  it('takes only the copied part when the clipboard marks it', () => {
    expect(
      htmlToMarkdown(
        '<html><body><!--StartFragment--><p>Only this</p><!--EndFragment--></body></html>',
      ),
    ).toBe('Only this');
  });

  it('makes no lesson tags: audio, videos and frames stay links', () => {
    expect(
      htmlToMarkdown(
        '<p><a href="https://example.com/a.mp3">학교</a> = <span title="school">school</span></p>' +
          '<iframe title="A video" src="https://www.youtube.com/embed/abc"></iframe>' +
          '<p><a href="https://youtu.be/abc">Practice (1)</a></p>',
      ),
    ).toBe(
      '[학교](https://example.com/a.mp3) = school\n\n' +
        '[A video](https://www.youtube.com/embed/abc)\n\n[Practice (1)](https://youtu.be/abc)',
    );
  });

  it('escapes only what would change the Markdown', () => {
    expect(
      htmlToMarkdown(
        '<p>Title<br>===</p><p><a href="x">w</a> - meaning</p><p>1. not a list</p><p># not a heading</p>',
      ),
    ).toBe('Title  \n\\===\n\n[w](x) - meaning\n\n1\\. not a list\n\n\\# not a heading');
  });

  it('keeps tables', () => {
    expect(
      htmlToMarkdown(
        '<table><tr><th>Word</th><th>Meaning</th></tr><tr><td>밥</td><td>rice</td></tr></table>',
      ),
    ).toBe('| Word | Meaning |\n| ---- | ------- |\n| 밥    | rice    |');
  });
});

describe('pastedText', () => {
  it('converts HTML, and keeps plain text as it is', () => {
    expect(pastedText('<p>a <b>b</b></p>', 'a b')).toBe('a **b**');
    expect(pastedText('a < b', 'a < b')).toBe('a < b');
  });

  it('never reads plain text as HTML, even with lesson tags in it', () => {
    const markdown = '- 밥 = <Spoiler>rice</Spoiler>';
    expect(pastedText(markdown, markdown)).toBe(markdown);
  });
});

describe('insertion', () => {
  it('finds what a change put in, also over a selection', () => {
    expect(insertion('ab', 'aXYb')).toEqual({ start: 1, text: 'XY' });
    expect(insertion('a--b', 'aXYb')).toEqual({ start: 1, text: 'XY' });
    expect(insertion('', 'new')).toEqual({ start: 0, text: 'new' });
    // Repeated letters: the inserted text is still the right length.
    expect(insertion('aa', 'aaaa')).toEqual({ start: 2, text: 'aa' });
    expect(insertion('abc', 'ac')).toBeNull();
  });
});

describe('markdownForPaste', () => {
  const html = '<p><a href="https://example.com/a.mp3">학교</a> = <b>school</b></p>';
  const plain = '학교 = school';

  it('converts a paste of the clipboard text when the clipboard has HTML', () => {
    expect(markdownForPaste({ start: 0, text: plain }, html, plain)).toBe(
      '[학교](https://example.com/a.mp3) = **school**',
    );
    // The system may space the text a little differently.
    expect(markdownForPaste({ start: 0, text: ' 학교  =\nschool ' }, html, plain)).not.toBeNull();
  });

  it('leaves typed text, and a clipboard without HTML, alone', () => {
    expect(markdownForPaste({ start: 0, text: 'something typed' }, html, plain)).toBeNull();
    expect(markdownForPaste({ start: 0, text: plain }, plain, plain)).toBeNull();
  });

  it('reads a block of text or several lines as a possible paste, not typing', () => {
    expect(mayBePaste({ start: 0, text: 'word' })).toBe(false);
    expect(mayBePaste({ start: 0, text: 'a\nb' })).toBe(true);
    expect(mayBePaste({ start: 0, text: 'a sentence of twenty+' })).toBe(true);
  });
});
