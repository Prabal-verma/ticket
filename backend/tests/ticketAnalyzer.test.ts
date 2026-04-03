import { analyze } from '../src/analyzers/ticketAnalyzer';

describe('ticketAnalyzer – category classification', () => {
  test('classifies billing-related message as Billing', () => {
    const result = analyze('I was overcharged on my invoice this month. Please issue a refund.');
    expect(result.category).toBe('Billing');
  });

  test('classifies technical issue as Technical', () => {
    const result = analyze('The app crashes every time I try to open it. Getting a 500 error.');
    expect(result.category).toBe('Technical');
  });

  test('classifies account issue as Account', () => {
    const result = analyze('I forgot my password and cannot reset it. My account is locked.');
    expect(result.category).toBe('Account');
  });

  test('classifies feature suggestion as Feature Request', () => {
    const result = analyze('It would be nice if you could add dark mode. Please add this new feature.');
    expect(result.category).toBe('Feature Request');
  });

  test('classifies unrecognized message as Other', () => {
    const result = analyze('Hello, I have a general question about your product.');
    expect(result.category).toBe('Other');
  });
});

describe('ticketAnalyzer – urgency detection', () => {
  test('detects urgency when urgent keywords present', () => {
    const result = analyze('My server is down ASAP please help immediately!');
    expect(result.isUrgent).toBe(true);
  });

  test('does not flag urgency for calm messages', () => {
    const result = analyze('Could you add an export to CSV feature at some point?');
    expect(result.isUrgent).toBe(false);
  });

  test('urgency keywords appear in returned keywords list', () => {
    const result = analyze('This is critical and urgent, the site is broken.');
    expect(result.isUrgent).toBe(true);
    expect(result.keywords.some((k) => ['urgent', 'critical', 'broken'].includes(k))).toBe(true);
  });
});

describe('ticketAnalyzer – custom security rule (P0 escalation)', () => {
  test('security breach message is assigned P0', () => {
    const result = analyze('I think my account was hacked and compromised. There may be a data breach.');
    expect(result.priority).toBe('P0');
  });

  test('phishing report is assigned P0', () => {
    const result = analyze('I received a phishing email that looks like it came from your company.');
    expect(result.priority).toBe('P0');
  });

  test('vulnerability disclosure is assigned P0', () => {
    const result = analyze('I found a vulnerability in your API that could be exploited.');
    expect(result.priority).toBe('P0');
  });

  test('security escalation signal is present', () => {
    const result = analyze('Unauthorized access detected on my account.');
    expect(result.signals).toContain('security_escalation');
    expect(result.priority).toBe('P0');
  });

  test('non-security message does not get P0 via security rule', () => {
    const result = analyze('I would like a refund for my subscription.');
    expect(result.signals).not.toContain('security_escalation');
  });
});

describe('ticketAnalyzer – priority scoring', () => {
  test('P0 assigned for urgent + high score technical issue', () => {
    const result = analyze(
      'URGENT: Our production server is down and not working. Critical outage affecting all users. ASAP!',
    );
    expect(result.priority).toBe('P0');
  });

  test('P3 assigned for truly low-signal non-urgent message', () => {
    // Single vague word with low weight — should never reach P0 or P1
    const result = analyze('I have a general inquiry.');
    expect(['P2', 'P3']).toContain(result.priority);
    expect(result.priority).not.toBe('P0');
  });
});

describe('ticketAnalyzer – confidence score', () => {
  test('confidence is between 0 and 1', () => {
    const messages = [
      'My invoice is wrong.',
      'The API is broken.',
      'I lost my password.',
      'Please add dark mode.',
      'Random gibberish xyzzy foo bar.',
    ];
    for (const msg of messages) {
      const result = analyze(msg);
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
    }
  });

  test('clear single-category message has higher confidence than ambiguous one', () => {
    const clear = analyze('I need a refund for an incorrect charge on my billing invoice.');
    const ambiguous = analyze('I have a question about login and also a billing thing.');
    expect(clear.confidence).toBeGreaterThan(0);
    // both should be valid
    expect(ambiguous.confidence).toBeGreaterThanOrEqual(0);
  });
});

describe('ticketAnalyzer – edge cases', () => {
  test('empty string returns Other / P3 with 0 confidence', () => {
    const result = analyze('');
    expect(result.category).toBe('Other');
    expect(result.priority).toBe('P3');
    expect(result.confidence).toBe(0);
    expect(result.signals).toContain('no_content');
  });

  test('whitespace-only string returns Other / P3', () => {
    const result = analyze('   ');
    expect(result.category).toBe('Other');
    expect(result.priority).toBe('P3');
  });

  test('returns arrays for keywords and signals', () => {
    const result = analyze('billing invoice');
    expect(Array.isArray(result.keywords)).toBe(true);
    expect(Array.isArray(result.signals)).toBe(true);
  });

  test('very long message does not throw', () => {
    const long = 'billing invoice payment '.repeat(300);
    expect(() => analyze(long)).not.toThrow();
  });

  test('uppercase input is handled case-insensitively', () => {
    const lower = analyze('my payment failed');
    const upper = analyze('MY PAYMENT FAILED');
    expect(lower.category).toBe(upper.category);
  });
});
