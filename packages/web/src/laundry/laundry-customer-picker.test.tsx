import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LaundryCustomerPicker, type LaundryCustomerPickerProps } from './laundry-customer-picker';

const noop = () => {};
const ANA = { id: 'c1', email: 'ana@example.com', fullName: 'Ana Reyes', phone: '555-0101' };
const ANA_NO_PHONE = { id: 'c2', email: 'ana.r@example.com', fullName: 'Ana Reyes', phone: '' };

function input(html: string): string {
  return /<input[^>]*>/.exec(html)![0];
}

function render(props: Partial<LaundryCustomerPickerProps> = {}): string {
  return renderToStaticMarkup(
    <LaundryCustomerPicker
      id="customer"
      query="ana"
      options={[]}
      status="idle"
      onQueryChange={noop}
      onSelect={noop}
      {...props}
    />,
  );
}

// Static markup: the closed state, the popup's content (rendered `hidden`
// while closed) and the error wiring. Keyboard and mouse are covered by
// apps/web/lib/laundry-customer-picker.interaction.test.tsx.
describe('LaundryCustomerPicker', () => {
  it('labels a combobox that controls a listbox and starts collapsed', () => {
    const html = render();
    expect(html).toContain('<label for="customer"');
    expect(html).toContain('>Customer</label>');
    const field = input(html);
    expect(field).toContain('id="customer"');
    expect(field).toContain('role="combobox"');
    expect(field).toContain('aria-controls="customer-listbox"');
    expect(field).toContain('aria-expanded="false"');
    expect(field).toContain('aria-autocomplete="list"');
    expect(field).toContain('autoComplete="off"');
    expect(field).not.toContain('aria-activedescendant');
    expect(html).toMatch(/<ul[^>]*id="customer-listbox"[^>]*role="listbox"/);
  });

  it('renders line 2 as phone, a plain space, a hidden separator, a plain space, then the email', () => {
    const html = render({ options: [ANA], status: 'ready' });
    expect(html).toContain(
      '<span class="block text-sm text-slate-500">555-0101 <span aria-hidden="true">·</span> <span class="wrap-anywhere">ana@example.com</span></span>',
    );
  });

  it('line 2 is the email alone, with no separator, when phone is empty', () => {
    const noPhone = render({ options: [ANA_NO_PHONE], status: 'ready' });
    expect(noPhone).toContain(
      '<span class="block text-sm text-slate-500"><span class="wrap-anywhere">ana.r@example.com</span></span>',
    );
    expect(noPhone).not.toContain('·');
  });

  it('line 2 is the phone alone, with no separator, when email is empty', () => {
    const noEmail = render({ options: [{ ...ANA, email: '' }], status: 'ready' });
    expect(noEmail).toContain('<span class="block text-sm text-slate-500">555-0101</span>');
    expect(noEmail).not.toContain('·');
  });

  it('gives two namesakes with the same phone different line-2 text', () => {
    const html = render({
      options: [ANA, { ...ANA, id: 'c9', email: 'ana.other@example.com' }],
      status: 'ready',
    });
    expect(html).toContain('ana@example.com');
    expect(html).toContain('ana.other@example.com');
  });

  it('wraps a long email anywhere and never truncates or adds an ellipsis', () => {
    const html = render({ options: [ANA], status: 'ready' });
    expect(html).toContain('class="wrap-anywhere"');
    expect(html).not.toContain('truncate');
    expect(html).not.toContain('text-ellipsis');
  });

  it('shows the hint under the label', () => {
    expect(render()).toContain('Search by name, phone or email.');
  });

  it('shows the selected email under the input only when it is non-empty', () => {
    const html = render({ selectedEmail: 'ana@example.com' });
    expect(html).toContain('Selected:');
    expect(html).toContain('ana@example.com');
    expect(input(html)).toContain('customer-selection');
    expect(render({ selectedEmail: '' })).not.toContain('Selected:');
  });

  it('an absent selectedEmail renders no selection line', () => {
    const html = render();
    expect(html).not.toContain('Selected:');
    expect(html).not.toContain('customer-selection');
  });

  it('shows one line for searching, no matches, a failed search, and more matches than shown', () => {
    expect(render({ status: 'loading' })).toContain('Searching…');
    expect(render({ status: 'ready' })).toContain('No customers match.');
    const failed = render({ status: 'error' });
    expect(failed).toContain('<p class="px-3 py-2 text-sm text-red-600">Unable to search customers.</p>');
    expect(failed).not.toContain('role="alert"');
    expect(failed).toContain('<p id="customer-status" role="status" class="sr-only"></p>');
    expect(render({ options: [ANA], status: 'ready' })).not.toContain('No customers match.');
    expect(render({ options: [ANA], status: 'ready', truncated: true })).toContain(
      'More customers match. Type more of the name, phone or email to narrow the search.',
    );
    expect(render({ options: [ANA], status: 'ready' })).not.toContain('More customers match.');
  });

  it('renders no option unless the search is ready', () => {
    for (const status of ['idle', 'loading', 'error'] as const) {
      expect(render({ options: [ANA], status })).not.toContain('role="option"');
    }
  });

  it('wires a validation error to the input', () => {
    const html = render({ error: 'Select a customer.' });
    const field = input(html);
    expect(field).toContain('aria-invalid="true"');
    expect(field).toContain('aria-describedby="customer-hint customer-error"');
    expect(field).toContain('border-red-500');
    expect(html).toContain('<p id="customer-error" class="text-sm text-red-600">Select a customer.</p>');
  });
});
