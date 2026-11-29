import { describe, expect, it, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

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
        expect(doc.getElementById('comparisonAustriaCost').textContent).toBe('€1400.00');
        expect(doc.getElementById('comparisonSalzburgCost').textContent).toBe('–');
        expect(doc.getElementById('comparisonCardCost').textContent).toBe('–');
        expect(doc.getElementById('comparisonMissing').textContent).toContain('"count":1');
        expect(doc.getElementById('comparisonWinner').textContent).toBe('');
    });

    it('renders tied cheapest options and rejects a missing price', () => {
        const doc = context.document;
        context.userTicketCost = 399;
        doc.getElementById('vorteilscardCost').value = '0';
        context.updateTicketComparison([{ date: '2026-06-01', cost: 10, states: ['Salzburg'] }]);
        expect(doc.getElementById('comparisonWinner').textContent).toContain('comparisonAustria / comparisonSalzburg / comparisonCard');
        doc.getElementById('salzburgTicketCost').value = '';
        context.updateTicketComparison([]);
        expect(doc.getElementById('comparisonWinner').textContent).toBe('comparisonInvalid');
        expect(doc.getElementById('comparisonSalzburgCost').textContent).toBe('–');
    });
});
