import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

describe('trip analysis and correction', () => {
    let context;
    let document;
    let storage;
    let trips;

    beforeEach(() => {
        const dom = new JSDOM(readFileSync('partials/app.html', 'utf8'), { url: 'https://example.test' });
        document = dom.window.document;
        storage = dom.window.localStorage;
        trips = [
            { id: 1, date: '2026-03-01', route: 'Salzburg – Wien', cost: 90, states: ['Salzburg', 'Wien'], distance: 300, notes: 'Arbeit' },
            { id: 2, date: '2026-04-01', route: 'Linz – Wien', cost: 20, states: ['Wien'], distance: null, notes: '' },
            { id: 3, date: '2025-01-01', route: 'Alt', cost: 5, states: [], distance: 8, notes: '' }
        ];
        context = vm.createContext({
            document,
            window: dom.window,
            localStorage: storage,
            currentUser: null,
            currentEditTrip: null,
            showOnlyNoState: false,
            showOnlyOutOfRange: false,
            showOnlyNoDistance: false,
            t: key => key,
            getLocale: () => 'de-AT',
            formatDate: date => date,
            formatText: (key, values) => `${key} ${JSON.stringify(values)}`,
            setText: (id, value) => { document.getElementById(id).textContent = value; },
            isValidTrip: trip => trip.date.startsWith('2026'),
            showToast: vi.fn(),
            loadData: vi.fn(),
            closeEditTripModal: vi.fn()
        });
        vm.runInContext(readFileSync('js/data.js', 'utf8'), context);
        vm.runInContext(readFileSync('js/app.js', 'utf8'), context);
        context.loadData = vi.fn();
    });

    it('combines search, state, dates and missing-distance filter with filtered totals', () => {
        document.getElementById('tripSearch').value = 'wIeN';
        document.getElementById('tripStateFilter').value = 'Wien';
        document.getElementById('tripDateFrom').value = '2026-03-01';
        document.getElementById('tripDateTo').value = '2026-04-01';
        context.showOnlyNoDistance = true;
        context.displayTrips(trips);
        expect(document.querySelectorAll('.trip-item')).toHaveLength(1);
        expect(document.getElementById('tripsList').textContent).toContain('Linz – Wien');
        expect(document.getElementById('tripFilterSummary').textContent).toContain('"shown":1,"total":3');
        expect(document.getElementById('tripFilterSummary').textContent).toContain('tripMissingDistanceCount {"count":1}');
        expect(document.getElementById('tripFilterSummary').textContent).toContain('"distance":"0"');
        document.getElementById('tripDateTo').value = '2026-03-01';
        context.displayTrips(trips);
        expect(document.getElementById('tripsList').textContent).toBe('tripNoMatches');
    });

    it('sorts by price and shows missing fields without interpreting route or notes as markup', () => {
        trips[2].route = '<img src=x>';
        document.getElementById('tripSort').value = 'costLow';
        context.displayTrips(trips);
        const items = document.querySelectorAll('.trip-item');
        expect(items[0].textContent).toContain('<img src=x>');
        expect(items[0].querySelector('img')).toBeNull();
        expect(items[0].textContent).toContain('tripMissingState');
        expect(items[1].textContent).toContain('tripMissingDistance');
        document.getElementById('tripSort').value = 'costHigh';
        context.displayTrips(trips);
        expect(document.querySelector('.trip-item').textContent).toContain('Salzburg – Wien');
    });

    it('updates the visible list on input and resets all filters', () => {
        [
            'openSettingsModal', 'previousHeatmapMonth', 'nextHeatmapMonth', 'changeYear',
            'exportJSON', 'exportCSV', 'exportPDF', 'importData', 'clearAllData', 'handleFileImport',
            'closeAuthModal', 'switchAuthTab', 'closeSettingsModal', 'toggleDarkMode',
            'closeEditTripModal', 'closeQuickAddModal', 'submitCustomQuickAddTrip'
        ].forEach(name => { context[name] = vi.fn(); });
        context.allTripsForHeatmap = trips;
        context.initEventListeners();
        const search = document.getElementById('tripSearch');
        search.value = 'arbeit';
        search.dispatchEvent(new context.window.Event('input'));
        expect(document.querySelectorAll('.trip-item')).toHaveLength(1);
        document.getElementById('tripStateFilter').value = 'Wien';
        context.showOnlyNoDistance = true;
        document.getElementById('tripFiltersReset').click();
        expect(search.value).toBe('');
        expect(document.getElementById('tripStateFilter').value).toBe('');
        expect(context.showOnlyNoDistance).toBe(false);
        expect(document.querySelectorAll('.trip-item')).toHaveLength(3);
    });

    it('edits local trips without losing selected states or inventing Salzburg', async () => {
        storage.setItem('trips', JSON.stringify(trips));
        await context.editTrip(1);
        const stateInputs = document.querySelectorAll('#editTripStates input');
        expect(Array.from(stateInputs).filter(input => input.checked).map(input => input.value)).toEqual(['Salzburg', 'Wien']);
        document.querySelector('#editTripStates input[value="Salzburg"]').checked = false;
        document.getElementById('editTripDistance').value = '301';
        await context.submitEditTrip({ preventDefault() {} });
        expect(context.getLocalTrips()[0].states).toEqual(['Wien']);
        expect(context.getLocalTrips()[0].distance).toBe(301);

        await context.editTrip(3);
        expect(Array.from(stateInputs).some(input => input.checked)).toBe(false);
        document.getElementById('editTripNotes').value = 'updated';
        await context.submitEditTrip({ preventDefault() {} });
        expect(context.getLocalTrips()[2].states).toEqual([]);
        expect(context.getLocalTrips()[2].notes).toBe('updated');
    });

    it('preserves empty states when saving an authenticated trip', async () => {
        const update = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) }));
        context.currentUser = { id: 'user' };
        context.supabase = { from: () => ({
            select: () => ({ eq: () => ({ single: async () => ({ data: { ...trips[2], states: undefined, bundeslaender: [] }, error: null }) }) }),
            update
        }) };
        await context.editTrip(3);
        await context.submitEditTrip({ preventDefault() {} });
        expect(update.mock.calls[0][0].bundeslaender).toEqual([]);
    });
});
