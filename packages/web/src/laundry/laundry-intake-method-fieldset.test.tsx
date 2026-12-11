import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LaundryIntakeMethodFieldset } from './laundry-intake-method-fieldset';

const noop = () => {};

// #42 spec §4.13: "How does the laundry reach us?", drop-off (default) or
// staff collection, fixed after creation. Static markup, as the fulfillment
// fieldset's test; clicks are covered by apps/web's jsdom dialog test.
describe('LaundryIntakeMethodFieldset', () => {
  it('asks how the laundry reaches the shop, explains both options and says the choice is fixed', () => {
    const html = renderToStaticMarkup(<LaundryIntakeMethodFieldset name="intake" value="DROP_OFF" onChange={noop} />);
    expect(html).toContain('>How does the laundry reach us?</legend>');
    expect(html).toContain('This choice is fixed at intake.');
    expect(html).toContain('>Drop-off<');
    expect(html).toContain('The customer brings the laundry to the shop.');
    expect(html).toContain('>Staff collection<');
    expect(html).toContain('Shop staff collect the laundry from the customer.');
    expect(html).toMatch(/<fieldset[^>]*aria-describedby="intake-fixed"/);
  });

  it('lists Drop-off first, as two real radios each named by its title and described by its description', () => {
    const html = renderToStaticMarkup(<LaundryIntakeMethodFieldset name="intake" value="DROP_OFF" onChange={noop} />);
    expect(html.indexOf('id="intake-DROP_OFF"')).toBeLessThan(html.indexOf('id="intake-COLLECTION"'));
    for (const option of ['DROP_OFF', 'COLLECTION']) {
      const input = new RegExp(`<input[^>]*id="intake-${option}"[^>]*>`).exec(html)?.[0];
      expect(input).toBeDefined();
      expect(input).toContain('type="radio"');
      expect(input).toContain('name="intake"');
      expect(input).toContain(`value="${option}"`);
      expect(input).toContain(`aria-labelledby="intake-${option}-title"`);
      expect(input).toContain(`aria-describedby="intake-${option}-description"`);
      expect(input).not.toContain('aria-invalid');
      expect(html).toContain(`for="intake-${option}"`);
    }
  });

  it('checks the current value and borders the selected row darker', () => {
    const html = renderToStaticMarkup(<LaundryIntakeMethodFieldset name="intake" value="COLLECTION" onChange={noop} />);
    expect(/<input[^>]*id="intake-COLLECTION"[^>]*>/.exec(html)?.[0]).toContain('checked=""');
    expect(/<input[^>]*id="intake-DROP_OFF"[^>]*>/.exec(html)?.[0]).not.toContain('checked');
    expect(/<label[^>]*for="intake-COLLECTION"[^>]*>/.exec(html)?.[0]).toContain('border-slate-900');
    expect(/<label[^>]*for="intake-DROP_OFF"[^>]*>/.exec(html)?.[0]).toContain('border-slate-300');
  });

  it('shows a field error under the radios, marks both invalid and describes each with it after its description', () => {
    const message = 'intakeMethod must be one of the following values: DROP_OFF, COLLECTION';
    const html = renderToStaticMarkup(
      <LaundryIntakeMethodFieldset name="intake" value="DROP_OFF" error={message} onChange={noop} />,
    );
    expect(html).toMatch(/<fieldset[^>]*aria-describedby="intake-fixed"/);
    for (const option of ['DROP_OFF', 'COLLECTION']) {
      const input = new RegExp(`<input[^>]*id="intake-${option}"[^>]*>`).exec(html)![0];
      expect(input).toContain('aria-invalid="true"');
      expect(input).toContain(`aria-describedby="intake-${option}-description intake-error"`);
    }
    expect(html).toContain(`<p id="intake-error" class="text-sm text-red-600">${message}</p>`);
    expect(html).not.toContain('role="alert"');
  });
});
