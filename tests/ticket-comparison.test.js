import { describe, expect, it, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const money = amount => new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' })
    .format(amount).replace(/\s/g, ' ');

describe('ticket comparison', () => {
    let context;

    beforeEach(() => {
        const html = readFileSync('partials/app.html', 'utf8');
        const dom = new JSDOM(html, { url: 'https://example.test' });
        context = vm.createContext({
            document: dom.window.document,
            userStartDate: new Date(2026, 0, 1),
            userEndDate: new Date(2026, 11, 31),
            userTicketCost: 1400,
            getLocale: () => 'de-AT',
            t: key => key,
            formatText: (key, values) => `${key} ${JSON.stringify(values)}`,
            setText: (id, value) => { dom.window.document.getElementById(id).textContent = value; }
        });
        vm.runInContext(readFileSync('js/features/stats.js', 'utf8'), context);
    });

    it('compares in-period fares, splitting cross-border trips and including both ticket prices', () => {
        const result = context.calculateTicketComparison([
            { date: '2026-03-01', cost: 10, states: ['Salzburg'] },
            { date: '2026-03-02', cost: 90, states: ['Salzburg', 'Oberösterreich', 'Wien'] },
            { date: '2026-03-03', cost: 20, states: ['Tirol'] },
            { date: '2027-01-01', cost: 1000, states: [] }
        ], 1400, 399, 73);
        expect(result.tripCount).toBe(3);
        expect(result.baseline).toBe(120);
        expect(result.outside).toBe(80);
        expect(result.austria).toBe(1400);
        expect(result.salzburg).toBe(479);
        expect(result.card).toBe(512);
        expect(result.missingStates).toBe(0);
    });

    it('does not present a Salzburg result or winner when a trip has no states', () => {
        context.updateTicketComparison([{ date: '2026-06-01', cost: 100, states: [] }]);
        const doc = context.document;
        expect(doc.getElementById('comparisonAustriaCost').textContent.replace(/\s/g, ' ')).toBe(money(1400));
        expect(doc.getElementById('comparisonSalzburgCost').textContent).toBe('–');
        expect(doc.getElementById('comparisonCardCost').textContent).toBe('–');
        expect(doc.getElementById('comparisonMissing').textContent).toContain('"count":1');
        expect(doc.getElementById('comparisonWinner').textContent).toBe('');
        expect(doc.getElementById('comparisonSalzburgSavings').textContent).toBe('');
        expect(doc.getElementById('comparisonSalzburgAustriaSavings').textContent).toBe('');
        expect(doc.getElementById('comparisonCardAustriaSavings').textContent).toBe('');
    });

    it('renders tied cheapest options and rejects a missing price', () => {
        const doc = context.document;
        context.userTicketCost = 399;
        doc.getElementById('vorteilscardCost').value = '0';
        context.updateTicketComparison([{ date: '2026-06-01', cost: 10, states: ['Salzburg'] }]);
        expect(doc.getElementById('comparisonWinner').textContent).toContain('comparisonAustria / comparisonSalzburg / comparisonCard');
        expect(doc.getElementById('comparisonSalzburgAustriaSavings').textContent.replace(/\s/g, ' ')).toBe(`comparisonSavedAustria${money(0)}`);
        expect(doc.getElementById('comparisonCardAustriaSavings').textContent.replace(/\s/g, ' ')).toBe(`comparisonSavedAustria${money(0)}`);
        doc.getElementById('salzburgTicketCost').value = '';
        context.updateTicketComparison([{ date: '2026-06-01', cost: 10, states: ['Salzburg'] }]);
        expect(doc.getElementById('comparisonWinner').textContent).toBe('comparisonInvalid');
        expect(doc.getElementById('comparisonSalzburgCost').textContent).toBe('–');
        expect(doc.getElementById('comparisonSalzburgAustriaSavings').textContent).toBe('');
        expect(doc.getElementById('comparisonCardAustriaSavings').textContent).toBe('');
    });

    it('shows total costs and savings relative to fares without a ticket', () => {
        const doc = context.document;
        const text = id => doc.getElementById(id).textContent.replace(/\s/g, ' ');
        context.userTicketCost = 1080.8;
        doc.getElementById('salzburgTicketCost').value = '299';
        context.updateTicketComparison([
            { date: '2026-03-01', cost: 931.30, states: ['Salzburg'] },
            { date: '2026-03-02', cost: 387.88, states: ['Wien'] }
        ]);
        expect(text('comparisonBaselineCost')).toBe(money(1319.18));
        expect(text('comparisonAustriaCost')).toBe(money(1080.8));
        expect(text('comparisonAustriaSavings')).toBe(`comparisonSaved${money(238.38)}`);
        expect(text('comparisonSalzburgCost')).toBe(money(686.88));
        expect(text('comparisonSalzburgSavings')).toBe(`comparisonSaved${money(632.30)}`);
        expect(text('comparisonSalzburgAustriaSavings')).toBe(`comparisonSavedAustria${money(393.92)}`);
        expect(text('comparisonCardCost')).toBe(money(565.94));
        expect(text('comparisonCardSavings')).toBe(`comparisonSaved${money(753.24)}`);
        expect(text('comparisonCardAustriaSavings')).toBe(`comparisonSavedAustria${money(514.86)}`);
    });

    it('labels extra costs rather than savings, including zero and missing data', () => {
        const doc = context.document;
        const text = id => doc.getElementById(id).textContent.replace(/\s/g, ' ');
        context.userTicketCost = 100;
        context.updateTicketComparison([{ date: '2026-06-01', cost: 100, states: ['Salzburg'] }]);
        expect(text('comparisonAustriaSavings')).toBe(`comparisonSaved${money(0)}`);
        expect(text('comparisonSalzburgSavings')).toBe(`comparisonExtra${money(299)}`);
        expect(doc.getElementById('comparisonSalzburgSavings').classList.contains('extra-cost')).toBe(true);
        expect(text('comparisonSalzburgAustriaSavings')).toBe(`comparisonExtraAustria${money(299)}`);
        expect(text('comparisonCardAustriaSavings')).toBe(`comparisonExtraAustria${money(372)}`);
        expect(doc.getElementById('comparisonCardAustriaSavings').classList.contains('extra-cost')).toBe(true);
        context.updateTicketComparison([]);
        expect(text('comparisonAustriaSavings')).toBe('');
        expect(text('comparisonSalzburgSavings')).toBe('');
        expect(text('comparisonSalzburgAustriaSavings')).toBe('');
    });

    it('keeps the Salzburg comparison when only the Vorteilscard price is invalid', () => {
        const doc = context.document;
        doc.getElementById('vorteilscardCost').value = '';
        context.updateTicketComparison([{ date: '2026-06-01', cost: 10, states: ['Salzburg'] }]);
        expect(doc.getElementById('comparisonSalzburgAustriaSavings').textContent).toContain('comparisonSavedAustria');
        expect(doc.getElementById('comparisonCardAustriaSavings').textContent).toBe('');
    });
});
